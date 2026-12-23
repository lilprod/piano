import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { Chart, ContentCatalog, Instrument, Lesson, PlayContext, Recording, RunResult, World } from '../contracts';
import { createProgressStore, SCHEMA_VERSION } from './index';
import { openDatabase, updateDocument } from './storage';

// Catalogue factice : un monde de deux leçons, dont un Concert, puis un monde d'une leçon.
const chart: Chart = {
  id: 'c', title: 'c', origin: 'Exercice original', instrument: 'piano', kind: 'exercise',
  bpm: 60, beatsPerBar: 4, difficulty: 1,
  notes: [
    ...[60, 62, 64, 65, 67, 69, 71].map((midi, i) => ({ id: `n${i}`, midi, startBeat: i, durationBeats: 1 })),
    ...[60, 64, 67].map((midi, i) => ({ id: `ch${i}`, midi, startBeat: 8, durationBeats: 2, chord: 'C' as const })),
  ],
};
const lesson = (id: string, worldId: string, requires: string[], isConcert = false): Lesson => ({
  id, worldId, requires, isConcert, instrument: 'piano', title: id, goal: id, newSkill: id,
  steps: [{ kind: 'challenge', chartId: 'c', aid: 'full' }],
});
const lessons = [lesson('a', 'w1', []), lesson('b', 'w1', ['a'], true), lesson('d', 'w2', ['b'])];
const worlds: World[] = [
  { id: 'w1', instrument: 'piano', order: 1, title: 'w1', lessonIds: ['a', 'b'] },
  { id: 'w2', instrument: 'piano', order: 2, title: 'w2', lessonIds: ['d'] },
];
const content: ContentCatalog = {
  worlds: (i: Instrument) => worlds.filter((w) => w.instrument === i),
  lesson: (id) => lessons.find((l) => l.id === id),
  chart: (id) => (id === 'c' ? chart : id === 'song' ? { ...chart, id, kind: 'song' } : undefined),
  songs: () => [],
  chordShape: () => undefined,
};

const run = (stars: 0 | 1 | 2 | 3, context: PlayContext = 'virtual', missed: string[] = []): RunResult => ({
  chartId: 'c', instrument: 'piano', context, mode: 'flow', aid: 'full', speed: 1, maxCombo: 0, stars,
  accuracy: [0.3, 0.6, 0.8, 0.95][stars],
  perNote: chart.notes.map((n) => ({ noteId: n.id, judgement: missed.includes(n.id) ? 'miss' : 'good', offsetMs: 0 })),
});

const recording: Recording = { id: 'r1', instrument: 'piano', createdAt: '2026-01-01T00:00:00Z', durationSeconds: 1, events: [] };

/** Une base neuve ; `open` simule un rechargement de la page. */
function setup(date = new Date(2026, 11, 23, 12)) {
  const factory = new IDBFactory();
  const clock = { now: date };
  const open = () => createProgressStore(content, { indexedDB: factory, now: () => clock.now });
  return { factory, clock, open };
}
async function write(factory: IDBFactory, doc: unknown) {
  const db = await openDatabase(factory, 'musiquest');
  await updateDocument(db, () => ({ next: doc }));
  db.close();
}
async function read(factory: IDBFactory, key: string): Promise<unknown> {
  const db = await openDatabase(factory, 'musiquest');
  const request = db.transaction('state').objectStore('state').get(key);
  await new Promise((resolve) => (request.onsuccess = resolve));
  db.close();
  return request.result;
}

describe('conservation', () => {
  it('garde instrument, réglages, partie et enregistrement après rechargement', async () => {
    const { open } = setup();
    const store = open();
    const { settings } = await store.load();
    await store.setInstrument('guitar');
    await store.saveSettings({ ...settings, volume: 0.2, latencyMs: { midi: 12 } });
    await store.recordRun(run(1), chart, 'a');
    await store.saveRecording(recording);
    const again = open();
    const loaded = await again.load();
    expect(loaded.profile).toMatchObject({ instrument: 'guitar', xp: 110, level: 1 });
    expect(loaded.settings).toMatchObject({ volume: 0.2, latencyMs: { midi: 12 } });
    expect(again.isUnlocked('b')).toBe(true);
    expect(await again.listRecordings()).toEqual([recording]);
    await again.deleteRecording('r1');
    expect(await open().listRecordings()).toEqual([]);
  });

  it('ne perd rien quand deux écritures partent en même temps', async () => {
    const { open } = setup();
    const store = open();
    await Promise.all([store.recordRun(run(1), chart, 'a'), store.setInstrument('guitar')]);
    expect((await open().load()).profile).toMatchObject({ instrument: 'guitar', xp: 110 });
  });
});

describe('étoiles, XP et déblocage', () => {
  it('ne baisse jamais les étoiles et ne donne le bonus qu’une fois', async () => {
    const { open } = setup();
    const store = open();
    await store.load();
    expect(store.isUnlocked('b')).toBe(false);
    expect(store.isUnlocked('inconnue')).toBe(false);
    expect(await store.recordRun(run(0), chart, 'a')).toMatchObject({ xpGained: 30, unlockedLessonIds: [] });
    expect(await store.recordRun(run(3), chart, 'a')).toMatchObject({ xpGained: 145, unlockedLessonIds: ['b'] });
    expect(await store.recordRun(run(1), chart, 'a')).toMatchObject({ xpGained: 60 });
    const { profile } = await store.load();
    expect(profile.lessons.a.stars).toEqual({ virtual: 3, real: 0 });
    expect(profile).toMatchObject({ xp: 235, level: 2 });
  });

  it('compte séparément écran et vrai instrument', async () => {
    const store = setup().open();
    await store.recordRun(run(3, 'virtual'), chart, 'a');
    await store.recordRun(run(1, 'real'), chart, 'a');
    await store.recordRun(run(2, 'virtual'), chart, 'a');
    expect((await store.load()).profile.lessons.a.stars).toEqual({ virtual: 3, real: 1 });
  });
});

describe('chansons', () => {
  const song = { ...chart, id: 'song', kind: 'song' as const };
  const songRun = (stars: 0 | 1 | 2 | 3, extra: Partial<RunResult> = {}) => ({ ...run(stars), chartId: 'song', ...extra });

  it('garde les meilleures étoiles après rechargement, sans compter de leçon réussie', async () => {
    const { open } = setup();
    const store = open();
    await store.recordRun(songRun(2), song);
    await store.recordRun(songRun(1), song);
    await store.recordRun(songRun(1, { context: 'real' }), song);
    const { profile } = await open().load();
    expect(profile.lessons.song.stars).toEqual({ virtual: 2, real: 1 });
    expect(profile.lessons.song.completedAt).toBeUndefined();
  });

  it('ne garde pas d’étoiles en attente ni au ralenti, mais compte la partie', async () => {
    const store = setup().open();
    await store.recordRun(songRun(3, { mode: 'wait' }), song);
    await store.recordRun(songRun(3, { speed: 0.7 }), song);
    const { profile } = await store.load();
    expect(profile.lessons).toEqual({});
    expect(profile.xp).toBe(190);
  });
});

describe('badges', () => {
  it('pas de « première mélodie » en mode attente', async () => {
    const store = setup().open();
    expect((await store.recordRun({ ...run(3), mode: 'wait' }, chart)).newBadges).toEqual([]);
  });

  it('première mélodie, Concert au vrai instrument seulement, 3 étoiles sur un monde', async () => {
    const store = setup().open();
    expect((await store.recordRun(run(0), chart)).newBadges).toEqual([]);
    expect((await store.recordRun(run(3), chart, 'a')).newBadges).toEqual(['first-melody']);
    expect((await store.recordRun(run(3, 'virtual'), chart, 'b')).newBadges).toEqual(['three-stars-w1']);
    expect((await store.recordRun(run(1, 'real'), chart, 'b')).newBadges).toEqual(['concert-w1']);
    expect((await store.recordRun(run(1, 'real'), chart, 'b')).newBadges).toEqual([]);
  });

  it('série de 7 jours', async () => {
    const { clock, open } = setup();
    const store = open();
    for (let day = 1; day <= 7; day++) {
      clock.now = new Date(2027, 2, day, 18);
      const { newBadges } = await store.recordRun(run(0), chart);
      expect(newBadges).toEqual(day === 7 ? ['streak-7'] : []);
    }
  });
});

describe('révision et défi du jour', () => {
  it('reprend les 5 notes ou accords les plus ratés récemment', async () => {
    const { open } = setup();
    const store = open();
    await store.load();
    expect(store.reviewChart('piano')).toBeNull();
    await store.recordRun(run(1, 'virtual', ['n0', 'n1', 'n2', 'n3', 'n4', 'n5']), chart);
    await store.recordRun(run(1, 'virtual', ['ch0', 'ch1', 'ch2', 'n0']), chart);
    const review = store.reviewChart('piano')!;
    // do (2 fois), puis les plus récents à égalité : l'accord, avant les notes de la 1re partie.
    expect(review.notes.slice(0, 4).map((n) => [n.midi, n.chord, n.startBeat])).toEqual([
      [60, undefined, 0], [60, 'C', 1], [64, 'C', 1], [67, 'C', 1],
    ]);
    expect(new Set(review.notes.map((n) => n.startBeat)).size).toBe(10);
    expect(new Set(review.notes.map((n) => n.id)).size).toBe(review.notes.length);
    expect(store.reviewChart('guitar')).toBeNull();
    for (let i = 0; i < 10; i++) await store.recordRun(run(3), chart);
    expect(store.reviewChart('piano')).toBeNull();
  });

  it('donne le même défi toute la journée, et un autre le lendemain', async () => {
    const store = setup().open();
    const today = store.dailyChallenge('piano', '2026-12-23');
    await store.recordRun(run(3), chart, 'a');
    expect(store.dailyChallenge('piano', '2026-12-23')).toEqual(today);
    expect(store.dailyChallenge('piano', '2026-12-24').notes.map((n) => n.midi)).not.toEqual(today.notes.map((n) => n.midi));
    expect(today.notes).toHaveLength(8);
    expect(store.dailyChallenge('guitar', '2026-12-23').notes[0].midi).toBe(64);
  });
});

describe('migration et données abîmées', () => {
  const v1 = () => ({
    profile: {
      schemaVersion: 1, instrument: 'guitar', xp: 250, level: 2, badges: ['first-melody'],
      streak: { days: 0, lastDay: null, jokerUsedWeek: null },
      lessons: { a: { lessonId: 'a', stars: { virtual: 2, real: 0 }, completedAt: '2026-01-01' } },
    },
    settings: { noteNames: 'letters', volume: 0.5, reducedMotion: true, leftHanded: false, preferredSource: 'midi', latencyMs: {} },
  });

  it('migre la version 1 sans rien perdre', async () => {
    const { factory, open } = setup();
    await write(factory, v1());
    const { profile, settings } = await open().load();
    expect(profile).toEqual({ ...v1().profile, schemaVersion: SCHEMA_VERSION });
    expect(settings).toEqual(v1().settings);
    expect(await read(factory, 'doc')).toMatchObject({ misses: [] });
    expect(await read(factory, 'backup')).toBeUndefined();
  });

  it('garde les champs lisibles et une copie des données abîmées', async () => {
    const { factory, open } = setup();
    const broken = v1() as { profile: Record<string, unknown>; settings: unknown };
    broken.profile.xp = 'beaucoup';
    broken.settings = null;
    await write(factory, broken);
    const { profile, settings } = await open().load();
    expect(profile).toMatchObject({ instrument: 'guitar', xp: 0, level: 1, badges: ['first-melody'] });
    expect(profile.lessons.a.stars.virtual).toBe(2);
    expect(settings.volume).toBe(0.8);
    expect(await read(factory, 'backup')).toEqual(broken);
  });

  it.each([42, 'abc', null, []])('repart de zéro sur %j', async (junk) => {
    const { factory, open } = setup();
    await write(factory, junk);
    expect((await open().load()).profile.xp).toBe(0);
  });

  it('n’écrase pas des données d’une version plus récente', async () => {
    const { factory, open } = setup();
    const future = { profile: { schemaVersion: SCHEMA_VERSION + 1 } };
    await write(factory, future);
    const store = open();
    await store.load();
    await store.setInstrument('guitar');
    expect(store.isPersistent()).toBe(false);
    expect(await read(factory, 'doc')).toEqual(future);
  });
});

describe('export et import', () => {
  it('transfère tout vers un autre appareil', async () => {
    const source = setup().open();
    await source.recordRun(run(2, 'real', ['n0']), chart, 'a');
    await source.saveRecording(recording);
    const target = setup().open();
    await target.importData(await source.exportData());
    expect(await target.load()).toEqual(await source.load());
    expect(await target.listRecordings()).toEqual([recording]);
    expect(target.reviewChart('piano')).toEqual(source.reviewChart('piano'));
  });

  it('rejette un import invalide sans rien modifier', async () => {
    const { open } = setup();
    const store = open();
    await store.recordRun(run(2), chart, 'a');
    await store.saveRecording(recording);
    const good = await store.exportData();
    const edit = (change: (doc: ReturnType<typeof JSON.parse>) => void) => {
      const doc = JSON.parse(good);
      change(doc);
      return JSON.stringify(doc);
    };
    const bad = [
      'pas du JSON', '{}', 'null',
      edit((d) => (d.profile.xp = -1)),
      edit((d) => (d.profile.lessons.a.stars.real = 4)),
      edit((d) => delete d.settings),
      edit((d) => (d.profile.schemaVersion = 99)),
      edit((d) => (d.recordings = [{ id: 1 }])),
    ];
    for (const json of bad) await expect(store.importData(json)).rejects.toThrow();
    expect(await open().exportData()).toBe(good);
  });
});

describe('stockage indisponible ou en échec', () => {
  const refusing = { open: () => { throw new Error('refusé'); } } as unknown as IDBFactory;

  it.each([['absent', null], ['refusé', refusing]])('reste utilisable en mémoire (%s)', async (_, indexedDB) => {
    const store = createProgressStore(content, { indexedDB });
    await store.load();
    await store.setInstrument('guitar');
    await store.recordRun(run(1), chart, 'a');
    await store.saveRecording(recording);
    expect((await store.load()).profile).toMatchObject({ instrument: 'guitar', xp: 110 });
    expect(store.isUnlocked('b')).toBe(true);
    expect(await store.listRecordings()).toEqual([recording]);
    expect(store.isPersistent()).toBe(false);
  });

  it('signale une écriture qui échoue sans compter la partie', async () => {
    const { open, factory } = setup();
    const store = open();
    await store.recordRun(run(1), chart, 'a');
    const bad = { ...run(1), perNote: null } as unknown as RunResult;
    await expect(store.recordRun(bad, chart, 'a')).rejects.toThrow();
    const unstorable = { ...recording, events: [() => 0] } as unknown as Recording;
    await expect(store.saveRecording(unstorable)).rejects.toThrow();
    expect(await read(factory, 'doc')).toMatchObject({ profile: { xp: 110 } });
  });
});
