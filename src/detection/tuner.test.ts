import { describe, expect, it, vi } from 'vitest';
import type { TunerReading } from '../contracts';
import { BLOCK } from './testing/run';
import { addNoise, mix, noise, rms, synthNote, type Timbre } from './testing/signals';
import { TunerAnalyzer } from './tuner-analyzer';

// Calculs lourds : 5 s ne suffisent pas toujours sur une machine chargée. Les seuils ne changent pas.
vi.setConfig({ testTimeout: 30_000 });

const STRINGS = [40, 45, 50, 55, 59, 64];

function read(signal: Float32Array, sampleRate: number): (TunerReading | null)[] {
  const analyzer = new TunerAnalyzer(sampleRate);
  const readings: (TunerReading | null)[] = [];
  for (let i = 0; i + BLOCK <= signal.length; i += BLOCK) {
    readings.push(...analyzer.process(signal.subarray(i, i + BLOCK)));
  }
  return readings;
}

function detuned(sampleRate: number, midi: number, cents: number, timbre: Timbre, seed: number) {
  const signal = synthNote({ sampleRate, midi, cents, timbre, duration: 1, seed });
  const placed = mix(sampleRate, 1.2, [{ at: 0.15, signal }]);
  return addNoise(placed, rms(signal, 0, 0.3 * sampleRate), 20, 'white', seed);
}

/** Pire écart, en cents, sur toutes les lectures de la note. */
function worstError(readings: (TunerReading | null)[], midi: number, cents: number): number {
  const errors = readings
    .filter((reading) => reading !== null)
    .map((reading) => Math.abs(100 * (reading.midi - midi) + reading.cents - cents));
  return errors.length < 5 ? Infinity : Math.max(...errors);
}

describe('accordeur', () => {
  for (const sampleRate of [44100, 48000]) {
    it(`reste à ±3 cents sur les six cordes à ${sampleRate} Hz, à 20 dB de bruit`, () => {
      const tooFar: string[] = [];
      STRINGS.forEach((midi, string) => {
        for (const timbre of ['guitar', 'guitar-phone'] as const) {
          for (const cents of [-48, -20, -5, 0, 2, 13, 35, 48]) {
            const signal = detuned(sampleRate, midi, cents, timbre, string + 1);
            const error = worstError(read(signal, sampleRate), midi, cents);
            if (error > 3) tooFar.push(`${timbre} ${midi} ${cents} : ${error.toFixed(1)}`);
          }
        }
      });
      expect(tooFar).toEqual([]);
    });
  }

  it('lit aussi une note aiguë sans changer d’octave', () => {
    for (const seed of [1, 2, 41, 42]) {
      const signal = detuned(44100, 83, -45, 'guitar', seed);
      expect(worstError(read(signal, 44100), 83, -45)).toBeLessThan(3);
    }
  });

  it('mesure la première harmonique malgré une corde très raide', () => {
    const signal = synthNote({
      sampleRate: 48000,
      midi: 40,
      timbre: 'guitar',
      duration: 1,
      inharmonicity: 4e-4,
    });
    expect(worstError(read(signal, 48000), 40, 0)).toBeLessThan(3);
  });

  it('passe d’une corde à l’autre pendant que la première résonne encore un peu', () => {
    const sampleRate = 48000;
    const signal = mix(sampleRate, 2.4, [
      {
        at: 0.1,
        signal: synthNote({ sampleRate, midi: 40, timbre: 'guitar', duration: 2, releaseAt: 1 }),
      },
      { at: 1.2, signal: synthNote({ sampleRate, midi: 45, timbre: 'guitar', duration: 1.2 }) },
    ]);
    const midis = read(signal, sampleRate).flatMap((reading) => (reading ? [reading.midi] : []));
    expect([...new Set(midis)]).toEqual([40, 45]);
  });

  it('donne null une seule fois quand le son s’arrête, et rien pour du bruit', () => {
    const sampleRate = 48000;
    const note = synthNote({
      sampleRate,
      midi: 55,
      timbre: 'guitar',
      duration: 2.5,
      releaseAt: 0.8,
    });
    const readings = read(note, sampleRate);
    expect(readings.filter((reading) => reading === null)).toHaveLength(1);
    expect(readings.at(-1)).toBeNull();
    expect(read(noise(2 * sampleRate, 0.05), sampleRate).filter(Boolean)).toEqual([]);
  });
});
