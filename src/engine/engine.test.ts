import { describe, expect, it } from 'vitest';
import type {
  Chart,
  ChartNote,
  ChordName,
  EngineState,
  GameEngine,
  InputSource,
  PlayerEvent,
  RunOptions,
} from '../contracts';
import { createGameEngine, judge, starsFor } from './index';

// À 60 bpm, un temps dure 1 s. Départ à 10 s et décompte de 4 temps : le temps 0 tombe à 14 s.
const START = 10;
const ZERO = 14;

type Spec = [startBeat: number, midi: number, chord?: ChordName];

function chartOf(specs: Spec[], extra: Partial<Chart> = {}): Chart {
  const notes: ChartNote[] = specs.map(([startBeat, midi, chord], index) => ({
    id: `n${index}`,
    midi,
    startBeat,
    durationBeats: 1,
    ...(chord ? { chord } : {}),
  }));
  return {
    id: 'test',
    title: 'Test',
    origin: 'Exercice original',
    instrument: 'piano',
    kind: 'exercise',
    bpm: 60,
    beatsPerBar: 4,
    difficulty: 1,
    notes,
    ...extra,
  };
}

const flow: RunOptions = { mode: 'flow', speed: 1, aid: 'full', source: 'midi' };
const wait: RunOptions = { ...flow, mode: 'wait' };

function engineFor(chart: Chart, options: RunOptions = flow): GameEngine {
  const engine = createGameEngine();
  engine.start(chart, options, START);
  return engine;
}

const on = (midi: number, time: number, source: InputSource = 'midi', confidence = 1): PlayerEvent => ({
  type: 'on',
  midi,
  time,
  velocity: 0.8,
  source,
  confidence,
});
const chordEvent = (name: ChordName, time: number, source: InputSource = 'mic', confidence = 0.9): PlayerEvent => ({
  type: 'chord',
  name,
  time,
  source,
  confidence,
});

const judgements = (state: EngineState) =>
  Object.fromEntries([...state.results].map(([id, result]) => [id, result.judgement]));

describe('fenêtres de jugement', () => {
  const single = chartOf([[0, 60]]);

  it.each([
    ['midi', 0, 'perfect'],
    ['midi', 0.05, 'perfect'],
    ['midi', 0.0501, 'good'],
    ['midi', 0.1, 'good'],
    ['midi', 0.1001, 'ok'],
    ['midi', 0.16, 'ok'],
    ['mic', 0.09, 'perfect'],
    ['mic', 0.0901, 'good'],
    ['mic', 0.14, 'good'],
    ['mic', 0.1401, 'ok'],
    ['mic', 0.2, 'ok'],
  ] as const)('%s à %s s de la note : %s, en avance comme en retard', (source, gap, expected) => {
    for (const offset of [gap, -gap]) {
      const engine = engineFor(single, { ...flow, source });
      engine.handle(on(60, ZERO + offset, source));
      const result = engine.tick(ZERO + 1).results.get('n0');
      expect(result?.judgement).toBe(expected);
      expect(result?.offsetMs).toBeCloseTo(offset * 1000, 3);
    }
  });

  it.each([
    ['midi', 0.1601],
    ['mic', 0.2001],
  ] as const)('%s au-delà de %s s : note manquée et note en trop', (source, gap) => {
    for (const offset of [gap, -gap]) {
      const engine = engineFor(single, { ...flow, source });
      engine.handle(on(60, ZERO + offset, source));
      const state = engine.tick(ZERO + 1);
      expect(state.results.get('n0')).toEqual({ noteId: 'n0', judgement: 'miss', offsetMs: null });
      expect(state.combo).toBe(0);
    }
  });

  it('ne déclare la note manquée qu’une fois la borne dépassée', () => {
    const engine = engineFor(single);
    expect(engine.tick(ZERO + 0.16).results.size).toBe(0);
    expect(engine.tick(ZERO + 0.1601).results.get('n0')?.judgement).toBe('miss');
  });

  it('judge et starsFor incluent leurs bornes, arrondis compris', () => {
    expect(judge(-0.05, 'keyboard')).toBe('perfect');
    expect(judge(0.3, 'mic')).toBe('miss');
    expect([0.59, 0.6, 0.8, 0.95].map(starsFor)).toEqual([0, 1, 2, 3]);
    expect(starsFor((0.9 + 0.9 + 0.6) / 3)).toBe(2);
  });
});

describe('déroulement', () => {
  const chart = chartOf([[0, 60], [1, 62]]);

  it('passe par le décompte puis finit avec un résultat', () => {
    const engine = engineFor(chart);
    expect(engine.tick(START)).toMatchObject({ status: 'countdown', beat: -4 });
    expect(engine.tick(ZERO - 0.5)).toMatchObject({ status: 'countdown', beat: -0.5 });
    expect(engine.tick(ZERO)).toMatchObject({ status: 'running', beat: 0 });
    engine.handle(on(60, ZERO));
    engine.handle(on(62, ZERO + 1.07));
    expect(engine.result()).toBeNull();
    expect(engine.tick(ZERO + 3).status).toBe('finished');
    expect(engine.result()).toEqual({
      chartId: 'test',
      instrument: 'piano',
      context: 'real',
      mode: 'flow',
      aid: 'full',
      speed: 1,
      accuracy: 0.95,
      stars: 3,
      maxCombo: 2,
      perNote: [
        { noteId: 'n0', judgement: 'perfect', offsetMs: 0 },
        { noteId: 'n1', judgement: 'good', offsetMs: 70 },
      ],
    });
  });

  it('est inactif avant start et repart de zéro à chaque start', () => {
    const engine = createGameEngine();
    expect(engine.tick(3)).toMatchObject({ status: 'idle', beat: 0 });
    expect(engine.result()).toBeNull();
    engine.start(chart, flow, START);
    engine.handle(on(60, ZERO));
    engine.start(chart, flow, START);
    expect(engine.tick(ZERO).results.size).toBe(0);
  });

  it('ignore l’essai de touches pendant le décompte et le relâchement', () => {
    const engine = engineFor(chart);
    engine.handle(on(71, START + 1));
    engine.handle(on(60, START + 2));
    engine.handle(on(60, ZERO));
    engine.handle({ ...on(60, ZERO + 0.5), type: 'off' } as PlayerEvent);
    expect(engine.tick(ZERO + 0.5)).toMatchObject({ combo: 1 });
  });

  it('une note en trop isolée casse le combo sans baisser la précision', () => {
    const engine = engineFor(chart);
    engine.handle(on(60, ZERO));
    engine.handle(on(71, ZERO + 0.5));
    expect(engine.tick(ZERO + 0.6).combo).toBe(0);
    engine.handle(on(62, ZERO + 1));
    const state = engine.tick(ZERO + 3);
    expect(state).toMatchObject({ combo: 1, accuracy: 1 });
    expect(engine.result()?.maxCombo).toBe(1);
  });

  it('étire le morceau avec la vitesse, pas les fenêtres', () => {
    const engine = engineFor(chart, { ...flow, speed: 0.5 });
    // Décompte de 8 s, puis 2 s par temps.
    engine.handle(on(60, START + 8 + 0.16));
    engine.handle(on(62, START + 10 + 0.17));
    expect(judgements(engine.tick(START + 20))).toEqual({ n0: 'ok', n1: 'miss' });
    expect(engine.result()?.speed).toBe(0.5);
  });

  it('borne la vitesse entre 0,5 et 1', () => {
    const engine = engineFor(chart, { ...flow, speed: 3 });
    engine.tick(START + 30);
    expect(engine.result()?.speed).toBe(1);
  });

  it('ignore un micro peu sûr et accepte la confiance 0,6', () => {
    const engine = engineFor(chart, { ...flow, source: 'mic' });
    engine.handle(on(71, ZERO, 'mic', 0.59));
    engine.handle(on(60, ZERO, 'mic', 0.59));
    expect(engine.tick(ZERO).results.size).toBe(0);
    engine.handle(on(60, ZERO, 'mic', 0.6));
    expect(engine.tick(ZERO)).toMatchObject({ combo: 1 });
  });

  it('une partie réelle n’accepte pas le jeu à l’écran, et inversement', () => {
    const real = engineFor(chart);
    real.handle(on(60, ZERO, 'touch'));
    expect(real.tick(ZERO).results.size).toBe(0);
    real.handle(on(60, ZERO, 'mic'));
    expect(real.tick(ZERO).results.size).toBe(1);

    const virtual = engineFor(chart, { ...flow, source: 'touch' });
    virtual.handle(on(60, ZERO, 'midi'));
    virtual.handle(on(60, ZERO, 'keyboard'));
    virtual.tick(ZERO + 5);
    expect(virtual.result()?.context).toBe('virtual');
    expect(virtual.result()?.perNote[0].judgement).toBe('perfect');
  });
});

describe('notes répétées rapides', () => {
  // Doubles croches à 120 bpm : une note toutes les 125 ms, fenêtres qui se chevauchent.
  const chart = chartOf([[0, 60], [0.25, 60], [0.5, 60], [0.75, 60]], { bpm: 120 });
  const at = (beat: number, offset = 0) => START + 2 + beat / 2 + offset;

  it('chaque frappe valide une seule note, la plus proche', () => {
    const engine = engineFor(chart);
    for (const [i, offset] of [0.02, -0.03, 0.06, 0].entries()) engine.handle(on(60, at(i / 4, offset)));
    engine.tick(at(4));
    expect(engine.result()?.perNote.map((n) => n.judgement)).toEqual(['perfect', 'perfect', 'good', 'perfect']);
    expect(engine.result()?.maxCombo).toBe(4);
  });

  it('une frappe entre deux notes prend la plus proche, pas la plus ancienne', () => {
    const engine = engineFor(chart);
    engine.handle(on(60, at(0.25, -0.04)));
    expect([...engine.tick(at(0.25)).results.keys()]).toEqual(['n1']);
  });

  it('à égale distance, prend la plus ancienne ; la frappe suivante prend l’autre', () => {
    const engine = engineFor(chart);
    engine.handle(on(60, at(0.125)));
    engine.handle(on(60, at(0.125, 0.001)));
    expect([...engine.tick(at(0.125, 0.01)).results.keys()]).toEqual(['n0', 'n1']);
  });

  it('un double déclenchement valide la note voisine, le troisième est en trop', () => {
    const engine = engineFor(chartOf([[0, 60], [1, 60]]));
    for (let i = 0; i < 3; i += 1) engine.handle(on(60, ZERO + i * 0.01));
    expect(engine.tick(ZERO + 0.1)).toMatchObject({ combo: 0 });
    expect(engine.tick(ZERO + 0.1).results.size).toBe(1);
  });
});

describe('accords', () => {
  const em: Spec[] = [40, 47, 52, 55, 59, 64].map((midi) => [0, midi, 'Em'] as Spec);
  const chart = chartOf(
    [...em, ...[45, 52, 57, 60, 64].map((midi) => [2, midi, 'Am'] as Spec)],
    { instrument: 'guitar' },
  );
  const mic: RunOptions = { ...flow, source: 'mic' };

  it('se joue note par note', () => {
    const engine = engineFor(chart);
    [40, 47, 52, 55, 59, 64].forEach((midi, i) => engine.handle(on(midi, ZERO + i * 0.02)));
    const state = engine.tick(ZERO + 0.5);
    expect(state.combo).toBe(6);
    // Trois parfaites (0 à 40 ms) puis trois bonnes (60 à 100 ms), sur 11 notes attendues.
    expect(state.accuracy).toBeCloseTo((3 + 3 * 0.9) / 11, 9);
  });

  it('un ChordEvent valide tout le groupe et compte pour chaque note', () => {
    const engine = engineFor(chart, mic);
    engine.handle(chordEvent('Em', ZERO + 0.12));
    const state = engine.tick(ZERO + 0.5);
    expect(state.combo).toBe(6);
    expect([...state.results.values()].map((r) => r.judgement)).toEqual(Array(6).fill('good'));
    expect(state.accuracy).toBeCloseTo((6 * 0.9) / 11, 9);
  });

  it('les répétitions du détecteur autour d’un accord ne sont pas pénalisées', () => {
    const engine = engineFor(chart, mic);
    engine.handle(on(40, ZERO, 'mic'));
    engine.handle(chordEvent('Em', ZERO + 0.02));
    engine.handle(on(52, ZERO + 0.03, 'mic'));
    engine.handle(chordEvent('Em', ZERO + 0.04));
    expect(engine.tick(ZERO + 0.5).combo).toBe(6);
  });

  it('un accord final reconnu 0,45 s après l’attaque compte, sans « raté » entre-temps', () => {
    const engine = engineFor({ ...chart, notes: chart.notes.filter((note) => note.chord === 'Em') }, mic);
    const early = engine.tick(ZERO + 0.44);
    expect(early.status).not.toBe('finished');
    expect(early.results.size).toBe(0);
    engine.handle(chordEvent('Em', ZERO));
    engine.tick(ZERO + 10);
    expect(engine.result()).toMatchObject({ accuracy: 1, stars: 3 });
  });

  it('un mauvais accord est en trop', () => {
    const engine = engineFor(chart, mic);
    engine.handle(chordEvent('Em', ZERO));
    engine.handle(chordEvent('C', ZERO + 1));
    expect(engine.tick(ZERO + 1.1).combo).toBe(0);
  });

  it('un accord est ignoré si le morceau n’en a pas', () => {
    const engine = engineFor(chartOf([[0, 60]]), mic);
    engine.handle(on(60, ZERO, 'mic'));
    engine.handle(chordEvent('C', ZERO + 0.01));
    expect(engine.tick(ZERO + 0.1).combo).toBe(1);
  });

  it('un accord peu sûr est ignoré', () => {
    const engine = engineFor(chart, mic);
    engine.handle(chordEvent('Em', ZERO, 'mic', 0.5));
    expect(engine.tick(ZERO).results.size).toBe(0);
  });
});

/** Bouton d'accord à l'écran : une note par corde, à quelques millisecondes d'écart. */
describe('accord reçu en notes séparées', () => {
  const EM = [40, 47, 52, 55, 59, 64];
  const AM = [45, 52, 57, 60, 64];
  const chart = chartOf(
    [...EM.map((midi): Spec => [0, midi, 'Em']), ...AM.map((midi): Spec => [2, midi, 'Am'])],
    { instrument: 'guitar' },
  );
  const strum = (engine: GameEngine, midis: number[], time: number, gap = 0.004) =>
    midis.forEach((midi, i) => {
      engine.handle(on(midi, time + i * gap, 'touch'));
      // Une image peut tomber au milieu du coup de main.
      engine.tick(time + i * gap);
    });
  const touch: RunOptions = { ...flow, source: 'touch' };
  const touchWait: RunOptions = { ...wait, source: 'touch' };

  it.each([
    ['des graves vers les aiguës', EM, AM],
    ['des aiguës vers les graves', [...EM].reverse(), [...AM].reverse()],
  ])('en flux, %s : toutes les cordes sont parfaites', (_, first, second) => {
    const engine = engineFor(chart, touch);
    strum(engine, first, ZERO - 0.012);
    strum(engine, second, ZERO + 2);
    const state = engine.tick(ZERO + 5);
    expect(state).toMatchObject({ status: 'finished', combo: 11, accuracy: 1 });
    expect(engine.result()?.maxCombo).toBe(11);
  });

  it('en flux, au même instant ou étalé sur 30 ms, puis un accord manqué', () => {
    const engine = engineFor(chart, touch);
    strum(engine, EM, ZERO, 0);
    expect(engine.tick(ZERO + 0.1)).toMatchObject({ combo: 6 });
    const late = engineFor(chart, touch);
    strum(late, EM, ZERO + 0.01, 0.006);
    expect([...late.tick(ZERO + 0.1).results.values()].map((r) => r.judgement)).toEqual(Array(6).fill('perfect'));
    expect(late.tick(ZERO + 3).accuracy).toBeCloseTo(6 / 11, 9);
  });

  it('en flux, des accords rapprochés ne se volent pas leurs cordes', () => {
    // Croches à 120 bpm : 250 ms entre deux accords identiques.
    const eighths = chartOf(
      [0, 0.5, 1].flatMap((beat) => EM.map((midi): Spec => [beat, midi, 'Em'])),
      { instrument: 'guitar', bpm: 120 },
    );
    const engine = engineFor(eighths, touch);
    for (const beat of [0, 0.5, 1]) strum(engine, EM, START + 2 + beat / 2 + 0.03);
    expect(engine.tick(START + 6)).toMatchObject({ combo: 18, accuracy: 1 });
  });

  it.each([
    ['en attendant', ZERO + 7],
    ['un peu en avance', ZERO - 0.5],
  ])('en attente, joué %s : parfait, et le morceau avance', (_, time) => {
    const engine = engineFor(chart, touchWait);
    strum(engine, EM, time);
    expect([...engine.tick(time + 0.05).results.values()].map((r) => r.judgement)).toEqual(Array(6).fill('perfect'));
    // Arrivé sur le deuxième accord, il attend à nouveau.
    expect(engine.tick(time + 10)).toMatchObject({ status: 'waiting', beat: 2, combo: 6 });
    strum(engine, AM, time + 10);
    expect(engine.tick(time + 14)).toMatchObject({ status: 'finished', combo: 11, accuracy: 1 });
  });

  it('en attente, le mauvais accord ne fait pas avancer, le bon passe ensuite', () => {
    const engine = engineFor(chart, touchWait);
    strum(engine, [48, 57, 62], ZERO + 1);
    expect(engine.tick(ZERO + 2)).toMatchObject({ status: 'waiting', beat: 0, combo: 0 });
    strum(engine, EM, ZERO + 3);
    expect([...engine.tick(ZERO + 3.1).results.values()].map((r) => r.judgement)).toEqual(Array(6).fill('ok'));
  });
});

describe('notes en trop', () => {
  /** Une note par temps, toutes sur le do central. */
  const dos = (count: number) => chartOf(Array.from({ length: count }, (_, i): Spec => [i, 60]));
  const keyboard = Array.from({ length: 25 }, (_, i) => 48 + i);

  /** Joue chaque note à l'heure, avec en plus les touches données. */
  function play(
    count: number,
    extras: (i: number) => number[],
    options: RunOptions = flow,
  ) {
    const engine = engineFor(dos(count), options);
    for (let i = 0; i < count; i += 1) {
      for (const midi of [60, ...extras(i)]) engine.handle(on(midi, ZERO + i, options.source));
    }
    engine.tick(ZERO + count + 2);
    return engine.result()!;
  }
  const faults = (n: number) => (i: number) => (i < n ? [71] : []);

  it.each([
    ['flux', flow],
    ['attente', wait],
  ])('en %s, un jeu propre ne change pas', (_, options) => {
    expect(play(20, () => [], options)).toMatchObject({ accuracy: 1, stars: 3, maxCombo: 20 });
  });

  it.each([
    ['flux', flow],
    ['attente', wait],
  ])('en %s, tolère 10 %% arrondis au-dessus, puis compte chaque note en trop', (_, options) => {
    const accuracy = (count: number, extras: number) => play(count, faults(extras), options).accuracy;
    // En attente, une faute rétrograde aussi la note attendue : de « perfect » à « ok » (0,6).
    const weight = (count: number, extras: number) => (options.mode === 'wait' ? count - 0.4 * extras : count);
    expect(accuracy(10, 1)).toBeCloseTo(weight(10, 1) / 10, 9);
    expect(accuracy(10, 2)).toBeCloseTo(weight(10, 2) / 11, 9);
    expect(accuracy(15, 2)).toBeCloseTo(weight(15, 2) / 15, 9);
    expect(accuracy(20, 2)).toBeCloseTo(weight(20, 2) / 20, 9);
    expect(accuracy(30, 3)).toBeCloseTo(weight(30, 3) / 30, 9);
    expect(accuracy(30, 5)).toBeCloseTo(weight(30, 5) / 32, 9);
    expect(play(20, faults(2), options).stars).toBeGreaterThanOrEqual(2);
  });

  it.each([
    ['flux', flow],
    ['attente', wait],
  ])('en %s, taper les touches en rythme ne rapporte aucune étoile', (_, options) => {
    for (const count of [4, 10, 32]) {
      // Tout le clavier à chaque temps, puis seulement la bonne touche et sa voisine.
      const all = play(count, () => keyboard.filter((midi) => midi !== 60), options);
      expect(all.stars).toBe(0);
      expect(all.accuracy).toBeLessThan(0.1);
      expect(play(count, () => [62], options).stars).toBe(0);
    }
  });

  it.each([
    ['flux', flow],
    ['attente', wait],
  ])('en %s, le micro est exempté', (_, options) => {
    const result = play(10, () => keyboard.filter((midi) => midi !== 60), { ...options, source: 'mic' });
    expect(result.accuracy).toBeGreaterThanOrEqual(options.mode === 'wait' ? 0.6 : 1);
    expect(result.maxCombo).toBeLessThan(10);
  });

  it('les essais du décompte et les événements ignorés ne comptent pas', () => {
    const engine = engineFor(chartOf([[0, 40, 'Em'], [0, 47, 'Em']]), { ...flow, source: 'touch' });
    for (let i = 0; i < 10; i += 1) engine.handle(on(71, START + 1 + i * 0.1, 'touch'));
    engine.handle(chordEvent('Em', ZERO, 'touch'));
    // Reprises d'un accord déjà validé.
    for (let i = 0; i < 5; i += 1) {
      engine.handle(chordEvent('Em', ZERO + 0.01 * i, 'touch'));
      engine.handle(on(40, ZERO + 0.01 * i, 'touch'));
    }
    engine.tick(ZERO + 5);
    expect(engine.result()).toMatchObject({ accuracy: 1, maxCombo: 2 });

    // Mode attente, bien trop en avance sur la note suivante : ignorées, sans pénalité.
    const slow = engineFor(chartOf([[0, 60], [8, 62]]), wait);
    slow.handle(on(60, ZERO));
    for (let i = 0; i < 5; i += 1) slow.handle(on(62, ZERO + 1 + i * 0.1));
    slow.handle(on(62, ZERO + 8));
    slow.tick(ZERO + 20);
    expect(slow.result()).toMatchObject({ accuracy: 1, maxCombo: 2 });
  });

  it.each([
    ['flux', flow],
    ['attente', wait],
  ])('en boucle (%s), compte et tolère par tour', (_, options) => {
    const engine = engineFor(dos(8), { ...options, loop: { fromBeat: 0, toBeat: 4 } });
    const lap = (number: number, extras: number) => {
      for (let i = 0; i < 4; i += 1) {
        const time = ZERO + number * 4 + i;
        engine.handle(on(60, time));
        if (i < extras) engine.handle(on(71, time + 0.01));
      }
      return engine.tick(ZERO + number * 4 + 3.5).accuracy;
    };
    const clean = (extras: number) => (options.mode === 'wait' ? 4 - 0.4 * Math.min(extras, 3) : 4);
    // Passage de 4 notes : une note en trop tolérée par tour.
    expect(lap(0, 1)).toBeCloseTo(clean(1) / 4, 9);
    const second = lap(1, 3);
    expect(second).toBeLessThan(options.mode === 'wait' ? 0.65 : 0.67);
    expect(lap(2, 0)).toBe(1);
    expect(lap(3, 1)).toBeCloseTo(clean(1) / 4, 9);
  });
});

describe('pause', () => {
  const chart = chartOf([[0, 60], [1, 62], [2, 64]]);

  it('fige le temps et décale la suite', () => {
    const engine = engineFor(chart);
    engine.handle(on(60, ZERO));
    engine.pause(ZERO + 0.5);
    expect(engine.tick(ZERO + 30)).toMatchObject({ status: 'paused', beat: 0.5, combo: 1 });
    expect(engine.tick(ZERO + 30).results.size).toBe(1);
    engine.resume(ZERO + 100.5);
    expect(engine.tick(ZERO + 100.5)).toMatchObject({ status: 'running', beat: 0.5 });
    engine.handle(on(62, ZERO + 101));
    engine.handle(on(64, ZERO + 102.1));
    expect(judgements(engine.tick(ZERO + 110))).toEqual({ n0: 'perfect', n1: 'perfect', n2: 'good' });
  });

  it('ignore ce qui est joué pendant la pause', () => {
    const engine = engineFor(chart);
    engine.pause(ZERO + 0.9);
    engine.handle(on(62, ZERO + 1));
    engine.handle(on(71, ZERO + 2));
    engine.resume(ZERO + 5);
    expect(engine.tick(ZERO + 5).results.get('n1')).toBeUndefined();
    engine.handle(on(62, ZERO + 5.1));
    expect(engine.tick(ZERO + 5.1).results.get('n1')?.judgement).toBe('perfect');
  });

  it('juge une note d’avant la pause signalée après la reprise', () => {
    const engine = engineFor(chart);
    engine.pause(ZERO + 0.3);
    engine.resume(ZERO + 10);
    engine.handle(on(60, ZERO + 0.02));
    expect(engine.tick(ZERO + 10).results.get('n0')?.judgement).toBe('perfect');
  });

  it('cumule plusieurs pauses et tolère les appels en double', () => {
    const engine = engineFor(chart);
    engine.resume(START + 1);
    engine.pause(START + 1);
    engine.pause(START + 2);
    engine.resume(START + 3);
    engine.resume(START + 4);
    engine.pause(START + 5);
    engine.resume(START + 8);
    expect(engine.tick(START + 9).beat).toBeCloseTo(0, 9);
  });
});

describe('boucle', () => {
  const chart = chartOf([[0, 60], [4, 62], [5, 64], [8, 65]]);
  const looped: RunOptions = { ...flow, loop: { fromBeat: 4, toBeat: 6 } };
  // Décompte de 4 temps : le temps 4 du morceau tombe à 14 s, puis un tour toutes les 2 s.
  const lapStart = (lap: number) => ZERO + lap * 2;

  it('ne demande que les notes de la boucle et repart à zéro à chaque tour', () => {
    const engine = engineFor(chart, looped);
    expect(engine.tick(START)).toMatchObject({ status: 'countdown', beat: 0 });
    engine.handle(on(62, lapStart(0)));
    engine.handle(on(64, lapStart(0) + 1));
    expect(engine.tick(lapStart(0) + 1.5)).toMatchObject({ beat: 5.5, combo: 2, accuracy: 1 });

    const second = engine.tick(lapStart(1) + 0.5);
    expect(second).toMatchObject({ beat: 4.5, combo: 0, accuracy: 0 });
    expect(judgements(second)).toEqual({ n1: 'miss' });
    engine.handle(on(64, lapStart(1) + 1));
    expect(engine.tick(lapStart(1) + 1.1)).toMatchObject({ accuracy: 0.5, combo: 1 });
    expect(engine.tick(lapStart(50) + 0.5).status).toBe('running');
    expect(engine.result()).toBeNull();
  });

  it('rattache au bon tour une note jouée juste avant ou après le raccord', () => {
    const tight = engineFor(chartOf([[0, 60], [1.95, 62]]), { ...flow, loop: { fromBeat: 0, toBeat: 2 } });
    tight.handle(on(60, ZERO - 0.04));
    tight.handle(on(62, ZERO + 2.05));
    tight.handle(on(60, ZERO + 1.96));
    const next = tight.tick(ZERO + 2.1);
    expect(judgements(next)).toEqual({ n0: 'perfect' });
    expect(next.combo).toBe(1);
  });
});

describe('mode attente', () => {
  const chart = chartOf([[0, 60], [1, 62], [2, 64]]);

  it('arrête le temps sur la note attendue', () => {
    const engine = engineFor(chart, wait);
    expect(engine.tick(ZERO - 1).status).toBe('countdown');
    expect(engine.tick(ZERO + 30)).toMatchObject({ status: 'waiting', beat: 0 });
    expect(engine.tick(ZERO + 30).results.size).toBe(0);
    engine.handle(on(60, ZERO + 30));
    expect(engine.tick(ZERO + 30.5)).toMatchObject({ status: 'running', beat: 0.5 });
    expect(engine.tick(ZERO + 60)).toMatchObject({ status: 'waiting', beat: 1 });
  });

  it('donne perfect du premier coup, ok après une erreur', () => {
    const engine = engineFor(chart, wait);
    engine.handle(on(60, ZERO + 2));
    engine.handle(on(71, ZERO + 3));
    engine.handle(on(62, ZERO + 4));
    engine.handle(on(64, ZERO + 6));
    expect(engine.tick(ZERO + 7).status).toBe('finished');
    expect(engine.result()?.perNote.map((n) => [n.judgement, n.offsetMs])).toEqual([
      ['perfect', 0],
      ['ok', 0],
      ['perfect', 0],
    ]);
    expect(engine.result()).toMatchObject({ maxCombo: 2, stars: 2 });
  });

  it('une frappe valide une seule des notes répétées', () => {
    const engine = engineFor(chartOf([[0, 60], [0.25, 60]]), wait);
    engine.handle(on(60, ZERO + 1));
    expect(engine.tick(ZERO + 1).results.size).toBe(1);
    engine.handle(on(60, ZERO + 1.02));
    expect(engine.tick(ZERO + 1.02).results.size).toBe(2);
  });

  it('accepte une note en avance sans avancer le temps, ignore la très en avance', () => {
    const engine = engineFor(chart, wait);
    engine.handle(on(60, ZERO - 2));
    expect(engine.tick(ZERO - 2).results.size).toBe(0);
    engine.handle(on(60, ZERO - 0.5));
    expect(engine.tick(ZERO - 0.5)).toMatchObject({ beat: -0.5, combo: 1 });
    expect(engine.tick(ZERO + 0.5)).toMatchObject({ status: 'running', beat: 0.5 });
  });

  it('attend toutes les notes d’un groupe, ou un accord détecté', () => {
    const chords = chartOf([[0, 40, 'Em'], [0, 47, 'Em'], [1, 45, 'Am'], [1, 52, 'Am']]);
    const engine = engineFor(chords, { ...wait, source: 'mic' });
    engine.handle(on(40, ZERO + 1, 'mic'));
    expect(engine.tick(ZERO + 5)).toMatchObject({ status: 'waiting', beat: 0 });
    engine.handle(on(47, ZERO + 5, 'mic'));
    expect(engine.tick(ZERO + 5)).toMatchObject({ status: 'running', combo: 2 });
    engine.handle(chordEvent('Am', ZERO + 6));
    engine.handle(on(45, ZERO + 6.05, 'mic'));
    expect(engine.tick(ZERO + 8)).toMatchObject({ status: 'finished', combo: 4, accuracy: 1 });
  });

  it('se met en pause pendant l’attente', () => {
    const engine = engineFor(chart, wait);
    engine.pause(ZERO + 2);
    engine.handle(on(60, ZERO + 3));
    expect(engine.tick(ZERO + 3)).toMatchObject({ status: 'paused', beat: 0 });
    engine.resume(ZERO + 4);
    engine.handle(on(60, ZERO + 4.5));
    expect(engine.tick(ZERO + 5)).toMatchObject({ status: 'running', beat: 0.5 });
  });

  it('boucle et attend au début de chaque tour', () => {
    const engine = engineFor(chart, { ...wait, loop: { fromBeat: 0, toBeat: 2 } });
    engine.handle(on(60, ZERO));
    engine.handle(on(62, ZERO + 1));
    expect(engine.tick(ZERO + 1.5)).toMatchObject({ combo: 2, accuracy: 1 });
    expect(engine.tick(ZERO + 9)).toMatchObject({ status: 'waiting', beat: 0, accuracy: 0 });
    engine.handle(on(60, ZERO + 9));
    expect(engine.tick(ZERO + 9)).toMatchObject({ accuracy: 0.5 });
    expect(engine.result()).toBeNull();
  });
});

describe('mode attente : reprise d’un accord après une fausse note', () => {
  const EM = [40, 47, 52, 55, 59, 64];
  const AM = [45, 52, 57, 60, 64];
  const triad = [60, 64, 67];
  const piano = chartOf([0, 4].flatMap((beat) => triad.map((midi): Spec => [beat, midi])));
  const guitar = chartOf(
    [...EM.map((midi): Spec => [0, midi, 'Em']), ...AM.map((midi): Spec => [2, midi, 'Am'])],
    { instrument: 'guitar' },
  );
  const screen: RunOptions = { ...wait, source: 'touch' };
  const press = (engine: GameEngine, midis: number[], time: number, source: InputSource = 'midi') =>
    midis.forEach((midi, i) => engine.handle(on(midi, time + i * 0.004, source)));
  /** Bouton d'accord : une note par corde. */
  const strum = (engine: GameEngine, midis: number[], time: number) => press(engine, midis, time, 'touch');

  it('les notes déjà validées ne cassent pas le combo et ne comptent pas en trop', () => {
    const engine = engineFor(piano, wait);
    press(engine, [60, 64, 65], ZERO);
    // Cinq reprises : comptées, elles dépasseraient de loin la tolérance d'une note.
    for (let i = 1; i <= 5; i += 1) press(engine, [60, 64], ZERO + i * 0.3);
    expect(engine.tick(ZERO + 1.8)).toMatchObject({ status: 'waiting', combo: 0 });
    press(engine, triad, ZERO + 2);
    expect(engine.tick(ZERO + 2.1)).toMatchObject({ combo: 1 });
    press(engine, triad, ZERO + 5.5);
    engine.tick(ZERO + 10);
    const result = engine.result()!;
    expect(result.perNote.map((n) => n.judgement)).toEqual(['perfect', 'perfect', 'ok', 'perfect', 'perfect', 'perfect']);
    expect(result.accuracy).toBeCloseTo(5.6 / 6, 9);
    expect(result.maxCombo).toBe(4);
  });

  it('une note étrangère au groupe reste une note en trop', () => {
    const engine = engineFor(piano, wait);
    press(engine, [60, 65], ZERO);
    press(engine, [60, 71], ZERO + 1);
    press(engine, triad, ZERO + 2);
    press(engine, triad, ZERO + 5.5);
    engine.tick(ZERO + 10);
    // Deux notes en trop, une tolérée.
    expect(engine.result()?.accuracy).toBeCloseTo((4 + 2 * 0.6) / 7, 9);
  });

  it.each([
    ['des graves vers les aiguës', EM],
    ['des aiguës vers les graves', [...EM].reverse()],
  ])('accord de guitare rejoué en entier au bouton, %s', (_, order) => {
    // Trois cordes déjà validées : selon le sens, elles arrivent avant ou après celle qui complète.
    for (const done of [[55, 59, 64], [40, 47, 52]]) {
      const engine = engineFor(guitar, screen);
      strum(engine, done, ZERO);
      strum(engine, [71], ZERO + 0.5);
      strum(engine, order, ZERO + 1);
      expect(engine.tick(ZERO + 1.1)).toMatchObject({ combo: 3 });
      strum(engine, AM, ZERO + 3);
      expect(engine.tick(ZERO + 6)).toMatchObject({ status: 'finished', combo: 8 });
      expect(engine.result()?.maxCombo).toBe(8);
    }
  });

  it('après un mauvais accord au bouton, le bon passe sans nouvelle faute', () => {
    const engine = engineFor(guitar, screen);
    // Do partage trois cordes avec mi mineur ; ses deux autres notes sont en trop.
    strum(engine, [48, 52, 55, 60, 64], ZERO);
    strum(engine, EM, ZERO + 1);
    // Mi, sol, mi aigu du do, puis les trois cordes qui manquaient.
    expect(engine.tick(ZERO + 1.1)).toMatchObject({ combo: 4 });
    strum(engine, AM, ZERO + 3);
    engine.tick(ZERO + 6);
    expect(engine.result()?.maxCombo).toBe(9);
  });

  it('la fin de la reprise ne valide pas l’accord suivant, même identique', () => {
    const twice = chartOf(
      [0, 1].flatMap((beat) => EM.map((midi): Spec => [beat, midi, 'Em'])),
      { instrument: 'guitar' },
    );
    const engine = engineFor(twice, screen);
    strum(engine, [55, 59, 64], ZERO);
    strum(engine, [71], ZERO + 0.5);
    strum(engine, EM, ZERO + 1);
    expect(engine.tick(ZERO + 1.1).results.size).toBe(6);
    // Le coup suivant joue le second accord, et lui seul.
    strum(engine, EM, ZERO + 1.5);
    expect(engine.tick(ZERO + 4)).toMatchObject({ status: 'finished', combo: 9 });
  });

  it('une note rejouée bien après que le groupe est complet redevient une note en trop', () => {
    const chart = chartOf([...triad.map((midi): Spec => [0, midi]), [4, 62], [4, 65], [4, 69]]);
    const engine = engineFor(chart, wait);
    press(engine, [60, 64, 65], ZERO);
    press(engine, [67], ZERO + 1);
    press(engine, [60], ZERO + 2);
    press(engine, [62, 65, 69], ZERO + 5.5);
    engine.tick(ZERO + 10);
    // Deux notes en trop (65 puis 60), une tolérée ; les deux groupes suivant une faute valent 0,6.
    expect(engine.result()?.accuracy).toBeCloseTo((2 + 0.6 + 3 * 0.6) / 7, 9);
  });
});

describe('rejouer les mêmes événements', () => {
  /** Générateur déterministe (mulberry32). */
  function random(seed: number): () => number {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const specs: Spec[] = [];
  for (let i = 0; i < 40; i += 1) specs.push([i * 0.5, 60 + (i % 3)]);
  const chart = chartOf(specs, { bpm: 100 });

  function performance(seed: number): PlayerEvent[] {
    const rand = random(seed);
    const events: PlayerEvent[] = [];
    for (const note of chart.notes) {
      const time = START + ((4 + note.startBeat) * 60) / 100;
      if (rand() < 0.85) events.push(on(note.midi, time + (rand() - 0.5) * 0.4, 'mic'));
      if (rand() < 0.15) events.push(on(60 + Math.floor(rand() * 6), time + rand() * 0.2, 'mic'));
    }
    return events.sort((a, b) => a.time - b.time);
  }

  /** `step` : intervalle des tick ; `delay` : retard d'arrivée des événements. */
  function replay(events: PlayerEvent[], options: RunOptions, step: number, delay: number) {
    const engine = engineFor(chart, options);
    const end = START + 40;
    let clock = START;
    const advance = (until: number) => {
      while (clock + step < until) engine.tick((clock += step));
    };
    for (const event of events) {
      advance(event.time + delay);
      engine.handle(event);
    }
    advance(end);
    engine.tick(end);
    return { state: engine.tick(end), result: engine.result() };
  }

  const variants: [step: number, delay: number][] = [
    [0.001, 0],
    [1 / 60, 0],
    [0.37, 0],
    [1000, 0],
    [0.001, 0.2],
    [1 / 60, 0.2],
  ];

  it.each([
    ['flux', { ...flow, source: 'mic' }],
    ['attente', { ...wait, source: 'mic' }],
    ['boucle', { ...flow, source: 'mic', loop: { fromBeat: 2, toBeat: 8 } }],
    ['flux avec pénalité', flow],
    ['boucle avec pénalité', { ...flow, loop: { fromBeat: 2, toBeat: 8 } }],
  ] as const)('même résultat en mode %s, quels que soient les tick et le retard', (_, options) => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const events = performance(seed);
      const reference = replay(events, options, 1000, 0);
      for (const [step, delay] of variants) {
        const other = replay(events, options, step, delay);
        expect(other.result).toEqual(reference.result);
        expect(judgements(other.state)).toEqual(judgements(reference.state));
        expect([other.state.combo, other.state.accuracy, other.state.status]).toEqual([
          reference.state.combo,
          reference.state.accuracy,
          reference.state.status,
        ]);
      }
    }
  });
});
