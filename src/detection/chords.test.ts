import { describe, expect, it, vi } from 'vitest';
import type { ChordName } from '../contracts';
import { CHORD_TONES } from './chord-detector';
import { track, trackNotes, TRUSTED, trustedOns, type TimedChord } from './testing/run';
import {
  addNoise,
  GUITAR_CHORDS,
  mix,
  rms,
  synthNote,
  synthStrums,
  type Strum,
  type Timbre,
} from './testing/signals';

vi.setConfig({ testTimeout: 30_000 });

const AT = 0.3;
const GUITAR_NAMES = Object.keys(GUITAR_CHORDS) as (keyof typeof GUITAR_CHORDS)[];
const NAMES = Object.keys(CHORD_TONES) as ChordName[];

/** Accords plaqués à la main gauche, du petit doigt au pouce (docs/PROGRAMME.md, mondes 4 et 6). */
const LEFT_HAND: Record<ChordName, number[]> = {
  C: [48, 52, 55],
  F: [48, 53, 57],
  G: [47, 50, 55],
  D: [50, 54, 57],
  Em: [47, 52, 55],
  Am: [48, 52, 57],
  Dm: [50, 53, 57],
};

/** Joue des accords, avec un bruit 20 dB plus bas par défaut. */
function play(timbre: Timbre, strums: Strum[], duration: number, seed: number, snr = 20) {
  const sampleRate = seed % 2 ? 44100 : 48000;
  const clean = synthStrums(sampleRate, duration, timbre, strums, seed);
  const reference = rms(clean, AT * sampleRate, (AT + 0.3) * sampleRate);
  return track(addNoise(clean, reference, snr, seed % 3 ? 'white' : 'pink', seed), sampleRate);
}

const trustedChords = (events: ReturnType<typeof track>) =>
  events.filter(
    (event): event is TimedChord => event.type === 'chord' && event.confidence >= TRUSTED,
  );

/** Trois notes serrées à partir de `lowest`, dans l'un des trois renversements. */
function triad(name: ChordName, lowest: number, inversion: number): number[] {
  const midis: number[] = [];
  let midi = lowest;
  for (let i = 0; i < 3; i++) {
    while (midi % 12 !== CHORD_TONES[name][(i + inversion) % 3]) midi++;
    midis.push(midi++);
  }
  return midis;
}

/** Part des accords reconnus : un seul accord sûr, juste, et daté à 40 ms près. */
function successRate(cases: { name: ChordName; timbre: Timbre; strum: Omit<Strum, 'at'> }[]) {
  const failures: string[] = [];
  cases.forEach(({ name, timbre, strum }, i) => {
    const events = play(timbre, [{ at: AT, ...strum }], 0.9, i + 1);
    const chords = trustedChords(events);
    const right =
      chords.length === 1 && chords[0]!.name === name && Math.abs(chords[0]!.time - AT) < 0.04;
    // Un accord sûr mais faux est pire qu'un accord manqué ; à la guitare, ré mineur compris.
    expect(chords.filter((chord) => chord.name !== name)).toEqual([]);
    if (!right) failures.push(`${timbre} ${name} -> ${chords.map((chord) => chord.name)}`);
    // Aucune fausse note sûre : elle casserait le combo de l'élève.
    const notes = trustedOns(events.filter((event) => event.type !== 'chord'));
    expect(notes.filter((note) => !strum.midis.includes(note.midi))).toEqual([]);
  });
  return { rate: 1 - failures.length / cases.length, failures: failures.join(' ; ') };
}

describe('accords du catalogue, à 20 dB de bruit', () => {
  it('reconnaît au moins 85 % des accords de guitare grattés', () => {
    const cases = GUITAR_NAMES.flatMap((name) =>
      (['guitar', 'guitar-phone'] as const).flatMap((timbre) =>
        [0.02, 0.06, 0.12].map((spread, i) => ({
          name,
          timbre,
          strum: { midis: GUITAR_CHORDS[name], spread, upward: i === 1 },
        })),
      ),
    );
    const { rate, failures } = successRate(cases);
    expect(rate, failures).toBeGreaterThanOrEqual(0.85);
  });

  it('reconnaît au moins 85 % des accords de piano, fa et ré mineur compris, dans tous les renversements', () => {
    const cases = NAMES.flatMap((name) =>
      [48, 60].flatMap((lowest) =>
        [0, 1, 2].map((inversion) => ({
          name,
          timbre: 'piano' as const,
          strum: { midis: triad(name, lowest, inversion), spread: 0.015 },
        })),
      ),
    );
    const { rate, failures } = successRate(cases);
    expect(rate, failures).toBeGreaterThanOrEqual(0.85);
  });

  it('reconnaît les accords de la main gauche tels que le programme les place', () => {
    const cases = Object.entries(LEFT_HAND).flatMap(([name, midis]) =>
      [0.005, 0.02, 0.04].map((spread) => ({
        name: name as ChordName,
        timbre: 'piano' as const,
        strum: { midis, spread },
      })),
    );
    const { rate, failures } = successRate(cases);
    expect(rate, failures).toBeGreaterThanOrEqual(0.85);
  });

  it('ne confond pas deux accords voisins qui se suivent', () => {
    const pairs: [ChordName, ChordName][] = [
      ['Dm', 'F'],
      ['Dm', 'Am'],
      ['Am', 'C'],
      ['Em', 'G'],
      ['Em', 'C'],
    ];
    const results = pairs
      .flatMap(([a, b]) => [
        [a, b],
        [b, a],
      ])
      .map((names, i) => {
        const strums = names.map((name, k) => ({
          at: AT + 0.8 * k,
          midis: LEFT_HAND[name as ChordName],
          spread: 0.015,
          releaseAt: 0.77,
        }));
        const chords = trustedChords(play('piano', strums, 1.7, i + 1));
        return { expected: names.join(' '), read: chords.map((chord) => chord.name) };
      });
    const wrong = results.filter(({ expected, read }) =>
      read.some((name) => !expected.split(' ').includes(name)),
    );
    expect(wrong).toEqual([]);
    const right = results.filter(({ expected, read }) => read.join(' ') === expected);
    expect(right.length / results.length).toBeGreaterThanOrEqual(0.85);
  });

  it('suit un changement d’accord et un accord répété', () => {
    const names = ['Em', 'Am', 'Am', 'C'] as const;
    const strums = names.map((name, i) => ({
      at: AT + 0.8 * i,
      midis: GUITAR_CHORDS[name],
      spread: 0.04,
    }));
    const chords = trustedChords(play('guitar', strums, 3.4, 4));
    expect(chords.map((chord) => chord.name)).toEqual(names);
    // Assez tôt pour un jeu en mode attente.
    chords.forEach((chord) => expect(chord.emittedAt - chord.time).toBeLessThan(0.35));
  });
});

describe('accords incertains ou absents', () => {
  it('n’est jamais sûr d’un accord étranger ou incomplet', () => {
    const others: Record<string, number[]> = {
      E: [40, 47, 52, 56, 59, 64],
      A: [45, 52, 57, 61, 64],
      Gm: [43, 50, 55, 58, 62, 67],
      'cordes à vide': [40, 45, 50, 55, 59, 64],
      'do mineur': [60, 63, 67],
      'do-mi': [60, 64],
      'do-sol': [60, 67],
      'do-do♯-ré': [60, 61, 62],
    };
    const wrong = Object.entries(others).flatMap(([label, midis]) =>
      [1, 2, 3].flatMap((seed) => {
        const timbre = midis.length > 3 ? 'guitar' : 'piano';
        const chords = trustedChords(play(timbre, [{ at: AT, midis, spread: 0.03 }], 0.9, seed));
        return chords.map((chord) => `${label} -> ${chord.name}`);
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('ne prend pas une note seule pour un accord, même sur un micro sans graves', () => {
    const wrong: string[] = [];
    for (const timbre of ['piano', 'guitar', 'guitar-phone'] as const) {
      for (let midi = 40; midi <= 84; midi += 3) {
        const events = play(timbre, [{ at: AT, midis: [midi], spread: 0 }], 0.9, midi);
        if (events.some((event) => event.type === 'chord')) wrong.push(`${timbre} ${midi}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('ne complète pas un accord avec le bruit de la pièce (10 dB)', () => {
    const wrong = [48, 50, 59, 60, 71].flatMap((midi) =>
      [3, 6, 9].flatMap((seed) => {
        const events = play('piano', [{ at: AT, midis: [midi], spread: 0 }], 0.9, seed, 10);
        return trustedChords(events).map((chord) => `${midi} -> ${chord.name}`);
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('n’annonce pas d’accord quand les cordes à vide résonnent l’une après l’autre', () => {
    const sampleRate = 48000;
    const strings = [64, 59, 55, 50, 45, 40];
    const signal = mix(
      sampleRate,
      4,
      strings.map((midi, i) => ({
        at: 0.2 + 0.6 * i,
        signal: synthNote({ sampleRate, midi, timbre: 'guitar', duration: 3, seed: i + 1 }),
      })),
    );
    expect(trustedChords(track(signal, sampleRate))).toEqual([]);
    expect(trustedOns(trackNotes(signal, sampleRate)).map((on) => on.midi)).toEqual(strings);
  });
});
