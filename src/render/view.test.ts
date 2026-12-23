/** setView : note la plus grave au piano, passage répété, et scène guitare basse. */
import { describe, expect, it } from 'vitest';
import type { AidLevel, Chart, EngineState, Instrument, NoteResult } from '../contracts';
import { createRenderer } from './index';
import { keyRange } from './keyboard';
import { DIMMED, forEachBound, forEachShown } from './passage';
import { createTestCanvas } from './testCanvas';
import { Timeline } from './timeline';

const base = {
  id: 'v',
  title: 'Test',
  origin: 'Exercice original',
  kind: 'exercise',
  bpm: 60,
  beatsPerBar: 4,
  difficulty: 1,
} as const;

/** Une note par temps sur 16 temps, chacune sur une case différente (0 à 3). */
const guitar: Chart = {
  ...base,
  instrument: 'guitar',
  notes: Array.from({ length: 16 }, (_, i) => ({
    id: `n${i}`,
    midi: 64 + (i % 4),
    startBeat: i,
    durationBeats: 1,
    string: 1 as const,
    fret: i % 4,
  })),
};

const piano: Chart = {
  ...base,
  instrument: 'piano',
  notes: Array.from({ length: 16 }, (_, i) => ({ id: `n${i}`, midi: 60 + (i % 2) * 4, startBeat: i, durationBeats: 1 })),
};

const em: Chart = {
  ...base,
  instrument: 'guitar',
  notes: [0, 2, 2, 0, 0, 0].map((fret, i) => ({
    id: `e${i}`,
    midi: [40, 45, 50, 55, 59, 64][i] + fret,
    startBeat: 0,
    durationBeats: 4,
    string: (6 - i) as 1 | 2 | 3 | 4 | 5 | 6,
    fret,
    finger: (fret ? 2 : 0) as 0 | 2,
    chord: 'Em' as const,
  })),
};

const stateAt = (beat: number, results: NoteResult[] = [], status: EngineState['status'] = 'running'): EngineState => ({
  status,
  beat,
  combo: 0,
  accuracy: 0,
  results: new Map(results.map((result) => [result.noteId, result])),
});

function setup(instrument: Instrument, chart: Chart | null, width = 708, height = 600) {
  const target = createTestCanvas();
  const renderer = createRenderer(instrument);
  renderer.mount(target.canvas, chart);
  renderer.resize(width, height, 1);
  const paint = (state: EngineState | null, aid: AidLevel = 'full', pressed: number[] = []) => {
    target.reset();
    renderer.draw(state, aid, new Set(pressed));
    return target;
  };
  return { ...target, renderer, paint };
}

describe('note la plus grave au piano', () => {
  it('garde le nombre de touches et reste dans les limites du piano', () => {
    expect(keyRange([], 360)).toEqual([35, 42]);
    // Do5 : même largeur, une octave plus haut. Une touche noire part de la blanche à sa gauche.
    expect(keyRange([], 360, 72)).toEqual([42, 49]);
    expect(keyRange([], 360, 73)).toEqual([42, 49]);
    expect(keyRange([60, 67], 360, 48)).toEqual([28, 35]);
    expect(keyRange([], 360, 0)).toEqual([12, 19]);
    expect(keyRange([], 360, 127)).toEqual([56, 63]);
  });

  it('déplace le clavier en jeu libre, et le toucher le suit', () => {
    const { renderer } = setup('piano', null, 360, 300);
    expect(renderer.hitTest(5, 299)).toBe(60);
    renderer.setView({ lowMidi: 48 });
    expect(renderer.hitTest(5, 299)).toBe(48);
    expect(renderer.hitTest(359, 299)).toBe(60);
    // Un champ absent ne change rien ; null revient à l'automatique.
    renderer.setView({});
    expect(renderer.hitTest(5, 299)).toBe(48);
    renderer.setView({ lowMidi: null });
    expect(renderer.hitTest(5, 299)).toBe(60);
  });

  it('s’applique même réglée avant le montage', () => {
    const target = createTestCanvas(360, 300);
    const renderer = createRenderer('piano');
    renderer.setView({ lowMidi: 72 });
    renderer.mount(target.canvas, null);
    expect(renderer.hitTest(5, 299)).toBe(72);
  });
});

describe('passage répété', () => {
  const timeline = new Timeline(guitar);
  const shown = (playing: boolean, from: number, to: number) => {
    const list: string[] = [];
    forEachShown(timeline, from, to, { fromBeat: 4, toBeat: 6 }, playing, (note, at, dimmed, repeat) => {
      list.push(`${note.id}@${at}${dimmed ? ' hors' : ''}${repeat ? ' tour suivant' : ''}`);
    });
    return list;
  };

  it('avant de jouer, atténue les notes autour du passage', () => {
    expect(shown(false, 3, 7)).toEqual(['n3@3 hors', 'n4@4', 'n5@5', 'n6@6 hors']);
  });

  it('en jeu, fait revenir le passage après sa fin', () => {
    expect(shown(true, 3, 8)).toEqual([
      'n3@3 hors',
      'n4@4',
      'n5@5',
      'n4@6 tour suivant',
      'n5@7 tour suivant',
    ]);
  });

  it('place les barres de reprise à chaque tour', () => {
    const bounds = (playing: boolean) => {
      const list: string[] = [];
      forEachBound(3, 8, { fromBeat: 4, toBeat: 6 }, playing, (at, side) => list.push(`${side}@${at}`));
      return list;
    };
    expect(bounds(false)).toEqual(['start@4', 'end@6']);
    expect(bounds(true)).toEqual(['start@4', 'end@6', 'start@6', 'end@8', 'start@8']);
  });

  it('atténue les pastilles hors passage et dessine les reprises à la guitare', () => {
    const { renderer, paint } = setup('guitar', guitar);
    const without = paint(stateAt(4)).log.filter((call) => call.name === 'arc' && call.args[2] === 2.5);
    expect(without).toHaveLength(0);
    renderer.setView({ loop: { fromBeat: 4, toBeat: 6 } });
    const { log, texts } = paint(stateAt(4, [], 'idle'));
    expect(log.filter((call) => call.name === 'arc' && call.args[2] === 2.5).length).toBeGreaterThan(0);
    // Les chiffres des cases 0 à 3 sur la tablature : atténués hors des temps 4 et 5.
    const lineY = texts.find((entry) => entry.text === 'Mi')!.y;
    const digits = texts.filter((entry) => entry.y === lineY && /^\d$/.test(entry.text));
    expect(digits.filter((entry) => entry.alpha === 1).map((entry) => entry.text).sort()).toEqual(['0', '1']);
    expect(digits.some((entry) => entry.alpha === DIMMED)).toBe(true);
  });

  it('avant de commencer, montre le début du passage', () => {
    const { renderer, paint } = setup('guitar', guitar);
    renderer.setView({ loop: { fromBeat: 8, toBeat: 12 } });
    const idle = paint(null).texts.map((entry) => `${entry.text}:${entry.x}`);
    expect(idle).toEqual(paint(stateAt(8, [], 'idle')).texts.map((entry) => `${entry.text}:${entry.x}`));
  });

  it.each(['full', 'score'] as const)('atténue hors passage au piano, aide %s', (aid) => {
    const { renderer, paint } = setup('piano', piano, 708, 600);
    renderer.setView({ loop: { fromBeat: 1, toBeat: 3 } });
    const { log } = paint(stateAt(1, [], 'idle'), aid);
    const shapes = log.filter((call) => call.name === 'fill' && call.alpha === DIMMED);
    expect(shapes.length).toBeGreaterThan(0);
    renderer.setView({ loop: null });
    expect(paint(stateAt(1), aid).log.filter((call) => call.alpha === DIMMED)).toHaveLength(0);
  });

  it('atténue la tablature fixe sans effacer la coupure de la ligne', () => {
    const { renderer, paint } = setup('guitar', guitar);
    renderer.setView({ loop: { fromBeat: 4, toBeat: 8 } });
    const { texts, log } = paint(stateAt(4), 'score');
    expect(texts.some((entry) => entry.alpha === DIMMED)).toBe(true);
    expect(log.filter((call) => call.name === 'fillRect').every((call) => call.alpha === 1)).toBe(true);
  });

  it('ne désigne pas sur le manche une note hors du passage', () => {
    const targets = (loop: { fromBeat: number; toBeat: number } | null) => {
      const { renderer, paint } = setup('guitar', guitar);
      renderer.setView({ loop });
      // Temps 6 : la note n6 arrive, dans le second passage mais pas dans le premier.
      return paint(stateAt(5.9)).fills.filter((color) => color === '#63c3d1').length;
    };
    expect(targets({ fromBeat: 4, toBeat: 6 })).toBe(0);
    expect(targets({ fromBeat: 4, toBeat: 8 })).toBe(1);
  });

  it('ignore un passage vide', () => {
    const { renderer, paint } = setup('guitar', guitar);
    renderer.setView({ loop: { fromBeat: 4, toBeat: 4 } });
    expect(paint(stateAt(0)).log.filter((call) => call.alpha === DIMMED)).toHaveLength(0);
  });

  it('décompte jusqu’au début du passage, même au milieu d’une mesure', () => {
    const { renderer, paint } = setup('piano', piano);
    renderer.setView({ loop: { fromBeat: 2, toBeat: 6 } });
    for (const [beat, expected] of [[-2, '4'], [-0.5, '3'], [1.5, '1']] as const) {
      expect(paint(stateAt(beat, [], 'countdown'), 'memory').words()).toEqual([expected]);
    }
  });
});

describe('guitare sur un téléphone à l’horizontale', () => {
  const size = (font: string) => Number(/(\d+)px/.exec(font)![1]);

  it.each([256, 224, 190])('708 × %i : tout tient dans la scène et reste lisible', (height) => {
    const { renderer, paint } = setup('guitar', em, 708, height);
    const { texts, log } = paint(stateAt(0), 'full', [40]);
    for (const entry of texts) {
      expect(entry.y - size(entry.font) / 2).toBeGreaterThanOrEqual(0);
      expect(entry.y + size(entry.font) / 2).toBeLessThanOrEqual(height);
      expect(size(entry.font)).toBeGreaterThanOrEqual(10);
    }
    // Aucune pastille ni aucun repère ne sort du canvas.
    for (const { name, args } of log) {
      if (name !== 'arc') continue;
      expect(args[1] - args[2]).toBeGreaterThanOrEqual(0);
      expect(args[1] + args[2]).toBeLessThanOrEqual(height);
    }
    // Les six cordes se touchent, des rangées d'au moins 13 px.
    const rows = new Map<number, number>();
    for (let y = 0; y < height; y += 1) {
      const midi = renderer.hitTest(10, y);
      if (midi !== null) rows.set(midi, (rows.get(midi) ?? 0) + 1);
    }
    expect([...rows.keys()]).toEqual([64, 59, 55, 50, 45, 40]);
    expect(Math.min(...rows.values())).toBeGreaterThanOrEqual(13);
    // Six lignes de tablature espacées d'au moins 11 px.
    const names = texts.filter((entry) => entry.x === 17);
    expect(names).toHaveLength(6);
    expect(names[1].y - names[0].y).toBeGreaterThanOrEqual(11);
    expect(names[5].y).toBeLessThan(height / 2);
  });

  it('une note relâchée ne garde pas l’endroit où elle avait été touchée', () => {
    const { renderer, paint } = setup('guitar', null, 336, 600);
    const x = () => paint(null, 'full', [64]).texts.at(-1)!.x;
    // Mi4 touché à la case 5 de la corde 2.
    expect(renderer.hitTest(56 * 5 + 10, 600 - 18 - 384 + 1.5 * 64)).toBe(64);
    expect(x()).toBeGreaterThan(56 * 5);
    paint(null, 'full', []);
    expect(x()).toBeLessThan(56);
  });
});

describe('tablature défilante', () => {
  it.each([300, 420, 600])('708 × %i : la dernière ligne n’est pas rognée par le manche', (height) => {
    const { renderer, paint } = setup('guitar', em, 708, height);
    const { log } = paint(stateAt(0));
    let neckTop = 0;
    while (renderer.hitTest(10, neckTop) === null) neckTop += 1;
    const dots = log.filter((call) => call.name === 'arc' && call.args[1] < neckTop);
    expect(dots).toHaveLength(6);
    for (const { args } of dots) expect(args[1] + args[2]).toBeLessThanOrEqual(neckTop);
  });
});

describe('note jouée hors du clavier affiché', () => {
  // 1920 px : 22 touches blanches, de do3 (48) à do6 (84).
  const free = (pressed: number[], lowMidi: number | null = null) => {
    const { renderer, paint } = setup('piano', null, 1920, 400);
    renderer.setView({ lowMidi });
    const { texts, log } = paint(null, 'full', pressed);
    return { texts: texts.filter((entry) => entry.y < 120), log };
  };

  it('signale le bord et le nom en jeu libre', () => {
    expect(free([24]).texts).toMatchObject([{ text: 'Do' }]);
    expect(free([24]).texts[0].x).toBeLessThan(100);
    expect(free([100]).texts).toMatchObject([{ text: 'Mi' }]);
    expect(free([100]).texts[0].x).toBeGreaterThan(1820);
    expect(free([]).texts).toEqual([]);
    expect(free([48, 60, 84]).texts).toEqual([]);
  });

  it('dessine une flèche tournée vers le bord', () => {
    const arrowTip = (midi: number) => {
      const xs = free([midi]).log.filter((call) => call.name === 'lineTo').map((call) => call.args[0]);
      return [Math.min(...xs), Math.max(...xs)];
    };
    expect(arrowTip(24)[0]).toBe(12);
    expect(arrowTip(100)[1]).toBe(1920 - 12);
  });

  it('réunit les noms par côté, sans répétition', () => {
    const { texts } = free([24, 36, 38, 97, 99]);
    expect(texts.map((entry) => entry.text).sort()).toEqual(['Do Ré', 'Do♯ Ré♯']);
  });

  it('signale aussi la touche noire juste au-delà du clavier, et suit la vue', () => {
    expect(free([85]).texts).toMatchObject([{ text: 'Do♯' }]);
    expect(free([46]).texts).toMatchObject([{ text: 'La♯' }]);
    expect(free([60], 72).texts).toMatchObject([{ text: 'Do' }]);
  });

  it.each(['full', 'partial', 'score', 'memory'] as const)('s’affiche aussi en partie, aide %s', (aid) => {
    const { paint } = setup('piano', piano, 360, 600);
    const state = stateAt(0.5);
    const before = paint(state, aid).words().filter((word) => word === 'Si').length;
    const after = paint(state, aid, [23]).texts.filter((entry) => entry.text === 'Si');
    expect(after).toHaveLength(before + 1);
  });
});
