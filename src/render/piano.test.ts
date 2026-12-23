import { describe, expect, it } from 'vitest';
import type { Chart, EngineState, NoteResult } from '../contracts';
import { isBlack, keyRange } from './keyboard';
import { PianoRenderer } from './piano';
import { createTestCanvas } from './testCanvas';
import { TOKEN_NAMES, readTheme } from './theme';

const chart: Chart = {
  id: 'c',
  title: 'Test',
  origin: 'Exercice original',
  instrument: 'piano',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
  notes: [
    { id: 'a', midi: 60, startBeat: 0, durationBeats: 1, hand: 'right', finger: 1 },
    { id: 'b', midi: 61, startBeat: 1, durationBeats: 1, hand: 'right', finger: 2 },
    { id: 'c', midi: 67, startBeat: 2, durationBeats: 1, hand: 'left', finger: 5 },
  ],
};

const stateAt = (beat: number, results: NoteResult[] = [], status: EngineState['status'] = 'running'): EngineState => ({
  status,
  beat,
  combo: 0,
  accuracy: 0,
  results: new Map(results.map((result) => [result.noteId, result])),
});

function setup(forChart: Chart | null = chart, width = 360, height = 600) {
  const target = createTestCanvas();
  const renderer = new PianoRenderer();
  renderer.mount(target.canvas, forChart);
  renderer.resize(width, height, 2);
  return { ...target, renderer };
}

describe('clavier', () => {
  it('montre une octave de do à do sur petit écran', () => {
    // Do4 à sol4 à 360 px : 8 touches blanches de 45 px.
    expect(keyRange([60, 67], 360)).toEqual([35, 42]);
  });

  it('élargit sur grand écran et couvre toutes les notes', () => {
    const [low, high] = keyRange([60, 67], 1200);
    expect(high - low + 1).toBe(22);
    const [a, b] = keyRange([36, 84], 360);
    expect(b - a + 1).toBe(29);
  });

  it('en jeu libre, part du do central sur petit écran', () => {
    expect(keyRange([], 360)).toEqual([35, 42]);
  });

  it('hitTest distingue touches noires et blanches', () => {
    const { renderer } = setup();
    const white = 360 / 8;
    const height = Math.min(600 * 0.3, white * 4.5);
    const top = 600 - height;
    // Jonction do / ré : noire en haut, blanches en bas.
    expect(renderer.hitTest(white - 1, top + 5)).toBe(61);
    expect(renderer.hitTest(white + 1, top + 5)).toBe(61);
    expect(renderer.hitTest(white - 1, top + height - 5)).toBe(60);
    expect(renderer.hitTest(white + 1, top + height - 5)).toBe(62);
    // Milieu d'une blanche.
    expect(renderer.hitTest(white * 0.3, top + 5)).toBe(60);
    // Pas de noire entre mi et fa.
    expect(isBlack(renderer.hitTest(white * 3 - 1, top + 5)!)).toBe(false);
    expect(renderer.hitTest(white * 3 - 1, top + 5)).toBe(64);
    expect(renderer.hitTest(white * 3 + 1, top + 5)).toBe(65);
    expect(renderer.hitTest(359, 599)).toBe(72);
  });

  it('ne répond rien hors du clavier, hors du canvas ou après destroy', () => {
    const { renderer } = setup();
    expect(renderer.hitTest(10, 100)).toBeNull();
    expect(renderer.hitTest(-1, 590)).toBeNull();
    expect(renderer.hitTest(360, 590)).toBeNull();
    renderer.destroy();
    expect(renderer.hitTest(10, 590)).toBeNull();
  });
});

describe('rendu piano', () => {
  it('adapte le canvas à la densité de pixels', () => {
    const { canvas } = setup();
    expect([canvas.width, canvas.height]).toEqual([720, 1200]);
  });

  it('avec toutes les aides : noms des notes et doigtés', () => {
    const { renderer, words, reset } = setup();
    reset();
    renderer.draw(stateAt(-1), 'full', new Set());
    expect(words()).toContain('5');
    expect(words().filter((word) => word === 'Do♯')).toHaveLength(1);
  });

  it('aide partielle : pas de doigtés', () => {
    const { renderer, words, reset } = setup();
    reset();
    renderer.draw(stateAt(0), 'partial', new Set());
    expect(words().filter((word) => /^\d$/.test(word))).toEqual([]);
    expect(words()).toContain('Do♯');
  });

  it('de mémoire : seul l’instrument est dessiné', () => {
    const { renderer, words, calls, reset } = setup();
    reset();
    renderer.draw(stateAt(0), 'memory', new Set());
    expect(words()).toEqual([]);
    const notes = calls.length;
    reset();
    renderer.draw(null, 'memory', new Set());
    expect(calls.length).toBe(notes);
  });

  it('de mémoire, un raté ne révèle pas la note attendue', () => {
    const { renderer, calls, reset } = setup();
    reset();
    renderer.draw(stateAt(0.3), 'memory', new Set());
    const without = calls.length;
    reset();
    renderer.draw(stateAt(0.3, [{ noteId: 'a', judgement: 'miss', offsetMs: null }]), 'memory', new Set());
    expect(calls.length).toBe(without);
  });

  it('jeu libre : clavier seul, noms en C-D-E au choix', () => {
    const target = createTestCanvas(360, 300);
    const renderer = new PianoRenderer({ noteNames: 'letters' });
    renderer.mount(target.canvas, null);
    renderer.draw(null, 'full', new Set([60]));
    expect(target.words()).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C']);
    expect(renderer.hitTest(5, 299)).toBe(60);
  });

  it('affiche le décompte', () => {
    const { renderer, words, reset } = setup();
    for (const [beat, expected] of [[-4, '4'], [-2.5, '3'], [-0.1, '1']] as const) {
      reset();
      renderer.draw(stateAt(beat, [], 'countdown'), 'memory', new Set());
      expect(words()).toEqual([expected]);
    }
  });
});

describe('thème', () => {
  it('donne une valeur de repli à chaque variable sans feuille de style', () => {
    expect(TOKEN_NAMES).toContain('--color-stage-bg');
    expect(Object.values(readTheme()).every((value) => value.length > 0)).toBe(true);
  });
});
