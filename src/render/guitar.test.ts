import { describe, expect, it } from 'vitest';
import type { Chart, EngineState, NoteResult, RendererOptions } from '../contracts';
import { OPEN_STRINGS, lowestPosition } from './fretboard';
import { createRenderer } from './index';
import { createTestCanvas } from './testCanvas';

const em = [
  [6, 0],
  [5, 2],
  [4, 2],
  [3, 0],
  [2, 0],
  [1, 0],
] as const;

const chart: Chart = {
  id: 'g',
  title: 'Test',
  origin: 'Exercice original',
  instrument: 'guitar',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
  notes: [
    ...em.map(([string, fret]) => ({
      id: `em${string}`,
      midi: OPEN_STRINGS[string - 1] + fret,
      startBeat: 0,
      durationBeats: 2,
      string,
      fret,
      finger: (fret ? 2 : 0) as 0 | 2,
      chord: 'Em' as const,
    })),
    { id: 'n', midi: 67, startBeat: 2, durationBeats: 1, string: 1, fret: 3, finger: 3 },
  ],
};

const stateAt = (beat: number, results: NoteResult[] = []): EngineState => ({
  status: 'running',
  beat,
  combo: 0,
  accuracy: 0,
  results: new Map(results.map((result) => [result.noteId, result])),
});

// 336 × 600 : 5 cases et les cordes à vide, colonnes de 56 px, manche de 288 px à partir de y = 294.
const WIDTH = 336;
const HEIGHT = 600;

function setup(options: RendererOptions = {}, forChart: Chart | null = chart) {
  const target = createTestCanvas();
  const renderer = createRenderer('guitar', options);
  renderer.mount(target.canvas, forChart);
  renderer.resize(WIDTH, HEIGHT, 1);
  return { ...target, renderer };
}

const rowY = (string: number) => 294 + (string - 0.5) * 48;

describe('manche', () => {
  it('donne la hauteur de la corde et de la case touchées', () => {
    const { renderer } = setup();
    expect(renderer.hitTest(10, rowY(6))).toBe(40);
    expect(renderer.hitTest(10, rowY(1))).toBe(64);
    expect(renderer.hitTest(56 * 3 + 10, rowY(1))).toBe(67);
    expect(renderer.hitTest(56 * 2 + 10, rowY(5))).toBe(47);
    expect(renderer.hitTest(10, 100)).toBeNull();
    expect(renderer.hitTest(10, 590)).toBeNull();
  });

  it('est en miroir pour un gaucher', () => {
    const { renderer } = setup({ leftHanded: true });
    expect(renderer.hitTest(WIDTH - 10, rowY(6))).toBe(40);
    expect(renderer.hitTest(WIDTH - 56 * 3 - 10, rowY(1))).toBe(67);
    expect(renderer.hitTest(10, rowY(1))).toBe(69);
  });

  it('place en miroir les numéros de case', () => {
    const numberX = (options: RendererOptions) => {
      const target = setup(options, null);
      target.reset();
      target.renderer.draw(null, 'full', new Set());
      return target.texts.find((entry) => entry.text === '1')!.x;
    };
    expect(numberX({})).toBeLessThan(WIDTH / 2);
    expect(numberX({ leftHanded: true })).toBeGreaterThan(WIDTH / 2);
  });

  it('trouve la position la plus proche du sillet', () => {
    expect(lowestPosition(64)).toEqual({ string: 1, fret: 0 });
    expect(lowestPosition(47)).toEqual({ string: 5, fret: 2 });
    expect(lowestPosition(39)).toBeNull();
  });

  it('s’élargit jusqu’à la plus haute case du morceau', () => {
    const high = { ...chart, notes: [{ id: 'h', midi: 73, startBeat: 0, durationBeats: 1, string: 1 as const, fret: 9 }] };
    const { renderer } = setup({}, high);
    expect(renderer.hitTest(WIDTH - 1, rowY(1))).toBe(73);
  });

  it('montre la note enfoncée là où elle vient d’être touchée', () => {
    const { renderer, texts, reset } = setup({}, null);
    const place = () => {
      reset();
      renderer.draw(null, 'full', new Set([64]));
      // Le dernier texte écrit est le nom de la note enfoncée.
      return texts[texts.length - 1];
    };
    expect(place().x).toBeLessThan(56);
    const fretFiveOfStringTwo = [56 * 5 + 10, HEIGHT - 18 - 384 + 1.5 * 64] as const;
    expect(renderer.hitTest(...fretFiveOfStringTwo)).toBe(64);
    expect(place().x).toBeGreaterThan(56 * 5);
  });
});

describe('rendu guitare', () => {
  const draw = (beat: number, aid: Parameters<ReturnType<typeof setup>['renderer']['draw']>[1]) => {
    const target = setup();
    target.reset();
    target.renderer.draw(stateAt(beat), aid, new Set());
    return target;
  };

  it('avec toutes les aides : cases, nom d’accord et doigtés', () => {
    const words = draw(0, 'full').words();
    expect(words).toContain('Mim');
    // La case 3 et le doigt 3 de la dernière note, en plus du numéro de case du manche.
    expect(words.filter((word) => word === '3')).toHaveLength(3);
  });

  it('aide partielle : pas de doigtés', () => {
    const words = draw(0, 'partial').words();
    expect(words).toContain('Mim');
    expect(words.filter((word) => word === '3')).toHaveLength(2);
  });

  it('nom d’accord en lettres au choix', () => {
    const target = setup({ noteNames: 'letters' });
    target.reset();
    target.renderer.draw(stateAt(0), 'full', new Set());
    expect(target.words()).toContain('Em');
  });

  it('de mémoire : seul le manche et ses numéros de case', () => {
    expect(draw(0, 'memory').words()).toEqual(['1', '2', '3', '4', '5']);
  });

  it('garde une tablature lisible sur une scène de 240 px', () => {
    const target = setup();
    target.renderer.resize(360, 240, 1);
    target.reset();
    target.renderer.draw(stateAt(0), 'full', new Set());
    // Les six premiers textes « cordes » sont les noms à gauche de la tablature.
    const names = target.texts.filter((entry) => entry.x === 17);
    expect(names).toHaveLength(6);
    expect(names[1].y - names[0].y).toBeGreaterThanOrEqual(14);
  });

  it('jeu libre : manche seul', () => {
    const target = setup({}, null);
    target.reset();
    target.renderer.draw(null, 'full', new Set());
    expect(target.words()).not.toContain('Mim');
    expect(target.words()).toContain('Mi');
  });
});
