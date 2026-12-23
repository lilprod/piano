/**
 * Garde-fou : coût JavaScript du dessin avec 500 notes, canvas factice. La rastérisation se mesure
 * dans un navigateur et n'est pas couverte ici.
 */
import { describe, expect, it } from 'vitest';
import type { Chart, EngineState, Instrument } from '../contracts';
import { createRenderer } from './index';
import { createTestCanvas } from './testCanvas';

function chartOf(instrument: Instrument, spacing: number): Chart {
  return {
    id: 'perf',
    title: 'Perf',
    origin: 'Exercice original',
    instrument,
    kind: 'song',
    bpm: 120,
    beatsPerBar: 4,
    difficulty: 1,
    notes: Array.from({ length: 500 }, (_, i) => ({
      id: `n${i}`,
      midi: instrument === 'piano' ? 48 + ((i * 7) % 25) : 64 + (i % 5),
      startBeat: i * spacing,
      durationBeats: 0.5,
      finger: 1 as const,
    })),
  };
}

describe.each(['piano', 'guitar'] as const)('500 notes au %s', (instrument) => {
  it.each([
    ['réparties', 0.5],
    ['toutes à l’écran', 0.007],
  ])('%s : moins de 8 ms par image (médiane)', (_, spacing) => {
    const chart = chartOf(instrument, spacing);
    const target = createTestCanvas();
    const renderer = createRenderer(instrument);
    renderer.mount(target.canvas, chart);
    renderer.resize(1280, 720, 2);
    const state: EngineState = {
      status: 'running',
      beat: 0,
      combo: 0,
      accuracy: 0,
      results: new Map(chart.notes.map((n) => [n.id, { noteId: n.id, judgement: 'good', offsetMs: 0 }])),
    };
    // Avec un passage répété : atténuation, barres de reprise et tour suivant.
    for (const [aid, loop] of [
      ['full', null],
      ['score', null],
      ['full', { fromBeat: 0, toBeat: 4 }],
    ] as const) {
      renderer.setView({ loop });
      const times: number[] = [];
      for (let frame = 0; frame < 41; frame += 1) {
        target.reset();
        const start = performance.now();
        renderer.draw({ ...state, beat: frame / 100 }, aid, new Set([64]));
        times.push(performance.now() - start);
      }
      times.sort((a, b) => a - b);
      expect(times[20]).toBeLessThan(8);
    }
  });
});
