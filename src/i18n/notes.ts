import type { Settings } from '../contracts';

const SOLFEGE = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const LETTERS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

/** Nom affiché d'une note MIDI, sans octave. */
export function noteName(midi: number, style: Settings['noteNames'] = 'solfege'): string {
  const names = style === 'letters' ? LETTERS : SOLFEGE;
  return names[((Math.round(midi) % 12) + 12) % 12] ?? '';
}
