/** Passage répété (StageView.loop) : quelles notes en font partie et ce qui se voit à l'écran. */
import type { ChartNote, StageView } from '../contracts';
import type { Timeline } from './timeline';

export type Passage = NonNullable<StageView['loop']>;

/** Opacité d'une note hors du passage. */
export const DIMMED = 0.25;

/** Même découpage que le moteur : début inclus, fin exclue. */
export const isOutside = (passage: Passage | null, beat: number) =>
  passage !== null && (beat < passage.fromBeat || beat >= passage.toBeat);

/**
 * Notes visibles entre deux positions d'une vue qui défile. Pendant le jeu, le passage recommence
 * après sa fin, pour voir venir la première note ; `repeat` signale ces notes du tour suivant.
 */
export function forEachShown(
  timeline: Timeline,
  from: number,
  to: number,
  passage: Passage | null,
  playing: boolean,
  visit: (note: ChartNote, at: number, dimmed: boolean, repeat: boolean) => void,
): void {
  if (!passage || !playing) {
    timeline.forEachIn(from, to, (note) => visit(note, note.startBeat, isOutside(passage, note.startBeat), false));
    return;
  }
  const { fromBeat, toBeat } = passage;
  timeline.forEachIn(from, Math.min(to, toBeat), (note) => {
    visit(note, note.startBeat, note.startBeat < fromBeat, false);
  });
  const length = toBeat - fromBeat;
  for (let shift = length; fromBeat + shift < to; shift += length) {
    timeline.forEachIn(fromBeat, Math.min(toBeat, to - shift), (note) => {
      if (note.startBeat >= fromBeat) visit(note, note.startBeat + shift, false, true);
    });
  }
}

/** Positions des barres de reprise entre deux positions. `side` : début ou fin du passage. */
export function forEachBound(
  from: number,
  to: number,
  passage: Passage | null,
  playing: boolean,
  visit: (at: number, side: 'start' | 'end') => void,
): void {
  if (!passage) return;
  const length = passage.toBeat - passage.fromBeat;
  for (let shift = 0; passage.fromBeat + shift <= to; shift += length) {
    for (const side of ['start', 'end'] as const) {
      const at = (side === 'start' ? passage.fromBeat : passage.toBeat) + shift;
      if (at >= from && at <= to) visit(at, side);
    }
    if (!playing) return;
  }
}
