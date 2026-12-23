/** Géométrie du manche : positions, miroir pour gaucher, toucher. */
import type { ChartNote, GuitarString } from '../contracts';

/** Accordage standard, de la corde 1 (mi aigu) à la corde 6 (mi grave). */
export const OPEN_STRINGS = [64, 59, 55, 50, 45, 40] as const;

export interface Position {
  string: GuitarString;
  fret: number;
}

export interface Neck {
  top: number;
  width: number;
  rowHeight: number;
  columnWidth: number;
  /** Cases affichées, en plus de la colonne des cordes à vide. */
  frets: number;
  leftHanded: boolean;
}

/** Position la plus proche du sillet. */
export function lowestPosition(midi: number): Position | null {
  for (let index = 0; index < OPEN_STRINGS.length; index += 1) {
    const fret = midi - OPEN_STRINGS[index];
    if (fret >= 0) return { string: (index + 1) as GuitarString, fret };
  }
  return null;
}

export function positionOf(note: ChartNote): Position | null {
  if (note.string !== undefined && note.fret !== undefined) return { string: note.string, fret: note.fret };
  return lowestPosition(note.midi);
}

/** Bord gauche d'une colonne ; la colonne 0 porte les cordes à vide, avant le sillet. */
export function columnX(neck: Neck, fret: number): number {
  return (neck.leftHanded ? neck.frets - fret : fret) * neck.columnWidth;
}

export const centerX = (neck: Neck, fret: number) => columnX(neck, fret) + neck.columnWidth / 2;
export const stringY = (neck: Neck, string: number) => neck.top + (string - 0.5) * neck.rowHeight;

export function positionAt(neck: Neck, x: number, y: number): Position | null {
  const row = Math.floor((y - neck.top) / neck.rowHeight);
  const column = Math.floor(x / neck.columnWidth);
  if (row < 0 || row > 5 || column < 0 || column > neck.frets) return null;
  return { string: (row + 1) as GuitarString, fret: neck.leftHanded ? neck.frets - column : column };
}
