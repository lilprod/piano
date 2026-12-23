import type { Chart, EngineState, RunOptions } from '../../contracts';
import { WEIGHTS } from '../../engine';

/** Notes attendues à chaque passage : toutes, ou celles de la boucle. */
export function passageNotes(chart: Chart, loop: RunOptions['loop']): number {
  if (!loop || loop.toBeat <= loop.fromBeat) return chart.notes.length;
  return chart.notes.filter((note) => note.startBeat >= loop.fromBeat && note.startBeat < loop.toBeat).length;
}

/**
 * Précision à montrer pendant le jeu : sur les notes déjà jugées seulement, alors que
 * `state.accuracy` compte aussi celles à venir. Les notes en trop pénalisées par le moteur
 * se retrouvent dans son dénominateur (poids ÷ précision − notes du passage).
 * De 0 à 1 ; null tant qu'aucune note n'est jugée.
 */
export function accuracySoFar(state: Pick<EngineState, 'accuracy' | 'results'>, expected: number): number | null {
  if (state.results.size === 0) return null;
  let weight = 0;
  for (const result of state.results.values()) weight += WEIGHTS[result.judgement];
  if (weight === 0 || state.accuracy <= 0) return 0;
  const extras = Math.max(0, weight / state.accuracy - expected);
  return Math.min(1, weight / (state.results.size + extras));
}
