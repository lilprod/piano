import type { ChordName, Settings } from '../contracts';
import { noteName } from '../i18n/notes';

const ROOTS: Record<ChordName, number> = { C: 60, F: 65, G: 67, D: 62, Em: 64, Am: 69, Dm: 62 };

/** « Mim » ou « Em » selon le réglage ; seul l'affichage change. */
export function chordLabel(name: ChordName, style: Settings['noteNames']): string {
  return noteName(ROOTS[name], style) + (name.endsWith('m') ? 'm' : '');
}

export { noteName };
