import type { Chart, ChordName } from '../../contracts';

export interface PlayableChord {
  name: ChordName;
  midis: number[];
}

/** Une mélodie jouée en même temps que des accords : le micro la démêle mal. */
export const mixesChordsAndMelody = (chart: Chart): boolean =>
  chart.notes.some((note) => note.chord) && chart.notes.some((note) => !note.chord && note.hand === 'right');

/** Les accords d'un morceau, dans l'ordre d'apparition, avec les cordes de leur premier emploi. */
export function chartChords(chart: Chart): PlayableChord[] {
  const chords = new Map<ChordName, { beat: number; midis: number[] }>();
  for (const note of chart.notes) {
    if (!note.chord) continue;
    const found = chords.get(note.chord);
    if (!found) chords.set(note.chord, { beat: note.startBeat, midis: [note.midi] });
    else if (found.beat === note.startBeat) found.midis.push(note.midi);
  }
  return [...chords].map(([name, { midis }]) => ({ name, midis }));
}
