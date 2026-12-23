import type { GuitarString } from '../contracts';

/** Accordage standard, de la corde 1 (mi aigu) à la corde 6 (mi grave). */
const OPEN_MIDI: Record<GuitarString, number> = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };

export function openMidi(string: GuitarString): number {
  return OPEN_MIDI[string];
}

/** Sans corde imposée : la position à la case la plus basse (première position). */
export function toPosition(midi: number, wanted?: number): { string: GuitarString; fret: number } {
  const strings: GuitarString[] = [1, 2, 3, 4, 5, 6];
  const positions = strings
    .filter((string) => wanted === undefined || string === wanted)
    .map((string) => ({ string, fret: midi - OPEN_MIDI[string] }))
    .filter((position) => position.fret >= 0 && position.fret <= 12)
    .sort((a, b) => a.fret - b.fret);
  const position = positions[0];
  if (!position) throw new Error(`Note injouable à la guitare : ${midi}`);
  return position;
}
