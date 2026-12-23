import { describe, expect, it, vi } from 'vitest';
import { trackNotes, trustedOns } from './testing/run';
import {
  addNoise,
  createRandom,
  mix,
  noise,
  rms,
  synthNote,
  type NoiseColor,
  type Timbre,
} from './testing/signals';

// Calculs lourds : 5 s ne suffisent pas toujours sur une machine chargée. Les seuils ne changent pas.
vi.setConfig({ testTimeout: 30_000 });

const RATES = [44100, 48000];
const TIMBRES: Timbre[] = ['piano', 'guitar', 'guitar-phone'];
const MI2 = 40;
const LA2 = 45;
const DO6 = 84;

/** Une note seule, bruitée à `snrDb` sous le niveau de ses 300 premières millisecondes. */
function noisyNote(
  sampleRate: number,
  midi: number,
  timbre: Timbre,
  seed: number,
  color: NoiseColor = 'white',
  snrDb = 20,
) {
  // Attaque à un instant quelconque, pour ne pas toujours tomber au même endroit d'un bloc.
  const at = 0.25 + 0.02 * createRandom(seed * 977 + midi)();
  const signal = synthNote({ sampleRate, midi, timbre, duration: 0.9, seed });
  const reference = rms(signal, 0, 0.3 * sampleRate);
  const placed = mix(sampleRate, 1.2, [{ at, signal }]);
  return { at, signal: addNoise(placed, reference, snrDb, color, seed * 100 + midi) };
}

describe('notes seules, rapport signal/bruit de 20 dB', () => {
  for (const sampleRate of RATES) {
    it(`reconnaît au moins 95 % des notes de mi2 à do6 à ${sampleRate} Hz`, () => {
      const offsets: number[] = [];
      const failures: string[] = [];
      let total = 0;
      TIMBRES.forEach((timbre, t) => {
        for (let midi = MI2; midi <= DO6; midi++) {
          total++;
          const color = (midi + t) % 2 ? 'pink' : 'white';
          const { at, signal } = noisyNote(sampleRate, midi, timbre, 500 + t, color);
          // Exactement une note, juste, assez sûre pour le moteur et datée à 20 ms près.
          const ons = trustedOns(trackNotes(signal, sampleRate));
          const offset = (ons[0]?.time ?? Infinity) - at;
          if (ons.length === 1 && ons[0]!.midi === midi && Math.abs(offset) < 0.02) {
            offsets.push(offset);
          } else {
            failures.push(`${timbre} ${midi} -> ${ons.map((on) => on.midi).join(',')}`);
          }
        }
      });
      expect(offsets.length / total, failures.join(' ; ')).toBeGreaterThanOrEqual(0.95);
      const mean = offsets.reduce((sum, x) => sum + x, 0) / offsets.length;
      const jitter = Math.sqrt(offsets.reduce((sum, x) => sum + (x - mean) ** 2, 0) / offsets.length);
      expect(Math.abs(mean)).toBeLessThan(0.005);
      expect(jitter).toBeLessThan(0.005);
    });
  }

  it('ne se trompe pas d’octave sur mi2 et la2, et ne donne qu’un « on »', () => {
    const wrong: string[] = [];
    for (const midi of [MI2, LA2]) {
      for (const timbre of TIMBRES) {
        for (let seed = 1; seed <= 12; seed++) {
          const sampleRate = RATES[seed % 2]!;
          const { signal } = noisyNote(sampleRate, midi, timbre, 700 + seed, 'pink');
          const ons = trackNotes(signal, sampleRate).filter((event) => event.type === 'on');
          if (ons.length !== 1 || ons[0]!.midi !== midi) {
            wrong.push(`${timbre} ${midi} -> ${ons.map((on) => on.midi).join(',')}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('déroulement', () => {
  const sampleRate = 48000;

  interface Played {
    at: number;
    midi: number;
    releaseAt?: number;
    amplitude?: number;
  }

  function play(timbre: Timbre, duration: number, notes: Played[], seed = 1) {
    const parts = notes.map(({ at, ...note }, i) => ({
      at,
      signal: synthNote({ sampleRate, timbre, duration: duration - at, seed: seed + i, ...note }),
    }));
    const reference = rms(parts[0]!.signal, 0, 0.3 * sampleRate);
    return trackNotes(addNoise(mix(sampleRate, duration, parts), reference, 25), sampleRate);
  }

  it('suit une gamme aux notes étouffées', () => {
    const notes = [60, 62, 64, 65, 67, 65, 64, 62, 60];
    for (const timbre of ['piano', 'guitar'] as const) {
      const events = play(
        timbre,
        3,
        notes.map((midi, i) => ({ at: 0.2 + 0.3 * i, midi, releaseAt: 0.27 })),
      );
      expect(trustedOns(events).map((on) => on.midi)).toEqual(notes);
    }
  });

  it('entend chaque corde à vide de guitare quand les précédentes résonnent', () => {
    const strings = [64, 59, 55, 50, 45, 40];
    const events = play(
      'guitar',
      4,
      strings.map((midi, i) => ({ at: 0.2 + 0.6 * i, midi })),
    );
    expect(trustedOns(events).map((on) => on.midi)).toEqual(strings);
  });

  it('entend une note rejouée et l’octave du dessus sur une résonance', () => {
    const events = play('guitar', 2.5, [
      { at: 0.2, midi: 45 },
      { at: 0.9, midi: 45 },
      { at: 1.6, midi: 57 },
    ]);
    expect(trustedOns(events).map((on) => on.midi)).toEqual([45, 45, 57]);
  });

  it('alterne « on » et « off », et termine la note quand elle est étouffée', () => {
    const events = play('piano', 2, [
      { at: 0.2, midi: 60 },
      { at: 0.8, midi: 64, releaseAt: 0.5 },
    ]);
    expect(events.map(({ type, midi }) => `${type} ${midi}`)).toEqual([
      'on 60',
      'off 60',
      'on 64',
      'off 64',
    ]);
    const end = events[3]!.time;
    expect(end).toBeGreaterThan(1.3);
    expect(end).toBeLessThan(1.6);
  });

  it('date la note sur l’horloge fournie et l’émet moins de 100 ms après l’attaque', () => {
    const signal = mix(sampleRate, 1, [
      { at: 0.3, signal: synthNote({ sampleRate, midi: 60, timbre: 'guitar', duration: 0.7 }) },
    ]);
    const [on] = trackNotes(signal, sampleRate, 1000);
    expect(on!.time).toBeCloseTo(1000.3, 2);
    expect(on!.emittedAt - on!.time).toBeLessThan(0.1);
  });

  it('donne une vélocité plus forte à une note plus forte, et entend une note faible', () => {
    const velocity = (amplitude: number) =>
      play('guitar', 1, [{ at: 0.2, midi: 55, amplitude }])[0]!.velocity;
    expect(velocity(0.5)).toBeGreaterThan(velocity(0.05));
    expect(velocity(0.01)).toBeGreaterThan(0);
  });
});

describe('sons à ignorer', () => {
  const sampleRate = 48000;

  it('n’émet rien pour du silence ou du bruit', () => {
    expect(trackNotes(new Float32Array(sampleRate), sampleRate)).toEqual([]);
    for (const color of ['white', 'pink'] as const) {
      expect(trackNotes(noise(5 * sampleRate, 0.05, color, 3), sampleRate)).toEqual([]);
    }
  });

  it('n’émet rien pour des coups sans hauteur', () => {
    const knocks = noise(3 * sampleRate, 1, 'pink', 4).map(
      (x, i) => x * (0.2 * Math.exp(-((i / sampleRate) % 0.5) / 0.02) + 0.0005),
    );
    expect(trustedOns(trackNotes(knocks, sampleRate))).toEqual([]);
  });

  it('n’annonce pas de note sûre pour un accord plaqué', () => {
    for (const chord of [
      [48, 52, 55, 60, 64],
      [45, 52, 57, 60, 64],
      [40, 47, 52, 55, 59, 64],
    ]) {
      const parts = chord.map((midi, i) => ({
        at: 0.2 + 0.004 * i,
        signal: synthNote({ sampleRate, midi, timbre: 'guitar', duration: 1.2, seed: i + 1 }),
      }));
      expect(trustedOns(trackNotes(mix(sampleRate, 1.4, parts), sampleRate))).toEqual([]);
    }
  });

  it('ne replie pas une note trop aiguë dans la zone écoutée', () => {
    const signal = synthNote({ sampleRate, midi: 96, timbre: 'piano', duration: 1 });
    expect(trustedOns(trackNotes(mix(sampleRate, 1.2, [{ at: 0.2, signal }]), sampleRate))).toEqual([]);
  });
});
