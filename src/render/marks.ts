/** Choix de ce qui est signalé à l'instant affiché. */
import type { ChartNote, EngineState, NoteResult } from '../contracts';
import { isOutside, type Passage } from './passage';
import type { Timeline } from './timeline';

/** Durée d'affichage d'un jugement, en temps du morceau. */
const MARK_BEFORE = 1;
const MARK_AFTER = 1;

/** Notes à jouer maintenant et pas encore jugées. */
export function dueNotes(timeline: Timeline, state: EngineState | null, passage: Passage | null): ChartNote[] {
  if (!state || state.status === 'idle' || state.status === 'countdown' || state.status === 'finished') return [];
  const due: ChartNote[] = [];
  timeline.forEachIn(state.beat - 0.5, state.beat + 0.15, (note) => {
    if (isOutside(passage, note.startBeat)) return;
    const late = state.beat - note.startBeat;
    if (late >= -0.15 && late < Math.min(0.5, note.durationBeats) && !state.results.has(note.id)) due.push(note);
  });
  return due;
}

/** Jugements récents. `age` va de 0 (à l'instant de la note) à 1 (le signe disparaît). */
export function recentResults(
  timeline: Timeline,
  state: EngineState | null,
  visit: (note: ChartNote, result: NoteResult, age: number) => void,
): void {
  if (!state || state.results.size === 0) return;
  timeline.forEachIn(state.beat - MARK_AFTER - 0.5, state.beat + MARK_BEFORE, (note) => {
    const age = state.beat - note.startBeat;
    const result = state.results.get(note.id);
    if (result && age >= -MARK_BEFORE && age <= MARK_AFTER) visit(note, result, Math.max(0, age) / MARK_AFTER);
  });
}
