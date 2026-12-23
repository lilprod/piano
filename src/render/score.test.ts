import { describe, expect, it } from 'vitest';
import type { Chart, EngineState, NoteResult } from '../contracts';
import { createRenderer } from './index';
import { figureFor, restsIn, staffStep } from './notation';
import { layoutPage } from './page';
import { createTestCanvas } from './testCanvas';

const base = {
  id: 's',
  title: 'Test',
  origin: 'Exercice original',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
} as const;

const piano: Chart = {
  ...base,
  instrument: 'piano',
  notes: Array.from({ length: 32 }, (_, i) => ({
    id: `n${i}`,
    midi: i % 2 ? 61 : 48,
    startBeat: i,
    durationBeats: 1,
    finger: 1 as const,
  })),
};

const guitar: Chart = {
  ...base,
  instrument: 'guitar',
  notes: Array.from({ length: 32 }, (_, i) => ({
    id: `n${i}`,
    midi: 71,
    startBeat: i,
    durationBeats: 1,
    string: 1 as const,
    fret: 7,
    finger: 3 as const,
  })),
};

const stateAt = (beat: number, results: NoteResult[] = []): EngineState => ({
  status: 'running',
  beat,
  combo: 0,
  accuracy: 0,
  results: new Map(results.map((result) => [result.noteId, result])),
});

describe('lecture musicale', () => {
  it('place les notes sur la portée', () => {
    expect(staffStep(60)).toEqual({ step: 28, sharp: false });
    expect(staffStep(61)).toEqual({ step: 28, sharp: true });
    expect(staffStep(64).step).toBe(30);
    expect(staffStep(43).step).toBe(18);
  });

  it('choisit la figure selon la durée', () => {
    expect([4, 3, 2, 1.5, 1, 0.5, 0.25].map((d) => [figureFor(d).value, figureFor(d).dotted])).toEqual([
      [4, false],
      [2, true],
      [2, false],
      [1, true],
      [1, false],
      [0.5, false],
      [0.25, false],
    ]);
  });

  it('complète les mesures avec des silences', () => {
    expect(restsIn(0, 4, [])).toEqual([{ beat: 0, value: 4 }]);
    expect(restsIn(4, 4, [{ startBeat: 5, durationBeats: 1 }])).toEqual([
      { beat: 4, value: 1 },
      { beat: 6, value: 2 },
    ]);
    expect(restsIn(0, 4, [{ startBeat: 0, durationBeats: 4 }])).toEqual([]);
  });

  it('tourne la page avec le morceau et reste sur la dernière', () => {
    const at = (beat: number) =>
      layoutPage({ beat, endBeat: 32, barBeats: 4, width: 360, height: 250, header: 40, rowHeight: 120 });
    expect(at(-2).rows.map((row) => row.fromBeat)).toEqual([0, 8]);
    expect(at(15.9).rows[0].fromBeat).toBe(0);
    expect(at(16).rows[0].fromBeat).toBe(16);
    expect(at(99).rows.map((row) => row.toBeat)).toEqual([24, 32]);
  });
});

describe.each([
  ['piano', piano],
  ['guitar', guitar],
] as const)('notation fixe : %s', (instrument, chart) => {
  function drawn(beat: number, aid: 'score' | 'memory', results: NoteResult[] = []) {
    const target = createTestCanvas(360, 640);
    const renderer = createRenderer(instrument);
    renderer.mount(target.canvas, chart);
    target.reset();
    renderer.draw(stateAt(beat, results), aid, new Set());
    return target;
  }

  it('ne défile pas dans la page : seul le repère avance', () => {
    expect(drawn(0.5, 'score').texts).toEqual(drawn(3.5, 'score').texts);
  });

  it('dessine davantage que l’instrument seul, sans doigtés', () => {
    expect(drawn(0, 'score').calls.length).toBeGreaterThan(drawn(0, 'memory').calls.length);
    // Le doigté (1 au piano, 3 à la guitare) n'ajoute aucun texte ; à la guitare, « 3 » reste le numéro de case du manche.
    const finger = instrument === 'piano' ? '1' : '3';
    const count = (words: string[]) => words.filter((word) => word === finger).length;
    expect(count(drawn(0, 'score').words())).toBe(count(drawn(0, 'memory').words()));
  });

  it('écrit les jugements sur la page', () => {
    const results: NoteResult[] = [{ noteId: 'n0', judgement: 'perfect', offsetMs: 0 }];
    expect(drawn(0.5, 'score', results).calls.length).toBeGreaterThan(drawn(0.5, 'score').calls.length);
  });
});
