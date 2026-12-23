import { describe, expect, it } from 'vitest';
import type { Chart, InputSource, RunOptions } from '../../contracts';
import { createGameEngine } from '../../engine';
import { accuracySoFar, passageNotes } from './accuracy';

/** Huit notes, une par seconde, précédées d'une mesure de décompte. */
const chart: Chart = {
  id: 'c',
  title: 'c',
  origin: 'Exercice original',
  instrument: 'piano',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
  notes: Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, midi: 60, startBeat: i, durationBeats: 1 })),
};

function play(options: Partial<RunOptions>, hits: number[], extras: number[] = []) {
  const source: InputSource = options.source ?? 'touch';
  const engine = createGameEngine();
  engine.start(chart, { mode: 'flow', speed: 1, aid: 'full', source, ...options }, 0);
  const events = [...hits.map((t) => [t, 60]), ...extras.map((t) => [t, 61])].sort((a, b) => a[0]! - b[0]!);
  for (const [time, midi] of events) {
    engine.handle({ type: 'on', midi: midi!, time: time!, velocity: 1, source, confidence: 1 });
  }
  return engine;
}

describe('précision affichée en jeu', () => {
  const loop = { fromBeat: 0, toBeat: 2 };

  it('en boucle, compte les notes du passage et non du morceau', () => {
    expect(passageNotes(chart, loop)).toBe(2);
    // Une note jouée, l'autre manquée.
    const state = play({ loop }, [4]).tick(5.5);
    expect(accuracySoFar(state, passageNotes(chart, loop))).toBeCloseTo(0.5);
  });

  it('ne juge pas les notes à venir', () => {
    const state = play({}, [4, 5]).tick(5.05);
    expect(accuracySoFar(state, 8)).toBeCloseTo(1);
    expect(accuracySoFar(play({}, []).tick(1), 8)).toBeNull();
  });

  it('baisse avec les notes en trop, au-delà de la tolérance', () => {
    const clean = accuracySoFar(play({}, [4, 5]).tick(5.05), 8)!;
    // Tolérance de 10 % de 8 notes, soit 1 : deux notes en trop sur trois sont comptées.
    const noisy = accuracySoFar(play({}, [4, 5], [4.3, 4.5, 4.7]).tick(5.05), 8)!;
    expect(noisy).toBeLessThan(clean);
    expect(noisy).toBeCloseTo(2 / 4);
  });

  it('reste entre 0 et 100 %', () => {
    const state = play({ loop }, [4, 5]).tick(5.05);
    const shown = accuracySoFar(state, passageNotes(chart, loop))!;
    expect(shown).toBeGreaterThanOrEqual(0);
    expect(shown).toBeLessThanOrEqual(1);
  });
});
