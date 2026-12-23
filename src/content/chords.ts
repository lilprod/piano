import type { ChordName, ChordShape } from '../contracts';

/** Frettes et doigts de la corde 6 à la corde 1 (docs/JEU_AUDIO.md). Pas de fa ni de ré mineur : absents du programme guitare. */
export const CHORD_SHAPES: Partial<Record<ChordName, ChordShape>> = {
  C: { name: 'C', frets: [null, 3, 2, 0, 1, 0], fingers: [null, 3, 2, 0, 1, 0] },
  G: { name: 'G', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3] },
  D: { name: 'D', frets: [null, null, 0, 2, 3, 2], fingers: [null, null, 0, 1, 3, 2] },
  Em: { name: 'Em', frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0] },
  Am: { name: 'Am', frets: [null, 0, 2, 2, 1, 0], fingers: [null, 0, 2, 3, 1, 0] },
};

/** Classes de hauteur (0 = do) de chaque accord. */
export const CHORD_PITCHES: Record<ChordName, readonly number[]> = {
  C: [0, 4, 7],
  F: [5, 9, 0],
  G: [7, 11, 2],
  D: [2, 6, 9],
  Em: [4, 7, 11],
  Am: [9, 0, 4],
  Dm: [2, 5, 9],
};

export function isChordName(value: string): value is ChordName {
  return Object.hasOwn(CHORD_PITCHES, value);
}
