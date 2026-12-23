/** Forme des données conservées : valeurs de départ, migrations et validation. */
import type { InputSource, Instrument, LessonProgress, Profile, Recording, Settings } from '../contracts';
import { levelFor, type Stars } from './rules';
import type { RunMisses } from './charts';

export const SCHEMA_VERSION = 2;

/** La version des données est `profile.schemaVersion`. */
export interface SavedState {
  profile: Profile;
  settings: Settings;
  /** Notes ratées des dernières parties, de la plus ancienne à la plus récente. */
  misses: RunMisses[];
}

type Raw = Record<string, unknown>;

/** `MIGRATIONS[n]` fait passer un document de la version n à la version n + 1. */
export const MIGRATIONS: Record<number, (doc: Raw) => Raw> = {
  // 1 → 2 : ajout de l'historique des notes ratées pour la révision.
  1: (doc) => ({ ...doc, misses: [] }),
};

/** Données écrites par une version plus récente de l'application : ne pas y toucher. */
export class NewerSchemaError extends Error {}

export function defaultState(): SavedState {
  return {
    profile: {
      schemaVersion: SCHEMA_VERSION,
      instrument: 'piano',
      xp: 0,
      level: 1,
      streak: { days: 0, lastDay: null, jokerUsedWeek: null },
      badges: [],
      lessons: {},
    },
    settings: {
      noteNames: 'solfege',
      volume: 0.8,
      reducedMotion: false,
      leftHanded: false,
      preferredSource: null,
      latencyMs: {},
    },
    misses: [],
  };
}

const SOURCES: InputSource[] = ['midi', 'mic', 'keyboard', 'touch'];
const INSTRUMENTS: Instrument[] = ['piano', 'guitar'];

export function isObject(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const isStars = (v: unknown): v is Stars => isCount(v) && v <= 3;
const isDay = (v: unknown): v is string | null =>
  v === null || (isString(v) && /^\d{4}-\d{2}-\d{2}$/.test(v));
const oneOf =
  <T>(values: readonly T[]) =>
  (v: unknown): v is T =>
    (values as readonly unknown[]).includes(v);

function isMisses(v: unknown): v is RunMisses {
  return (
    isObject(v) &&
    oneOf(INSTRUMENTS)(v.instrument) &&
    Array.isArray(v.items) &&
    v.items.every(
      (item) =>
        isObject(item) &&
        isString(item.key) &&
        isCount(item.count) &&
        Array.isArray(item.notes) &&
        item.notes.length > 0 &&
        item.notes.every((n) => isObject(n) && isNumber(n.midi) && isNumber(n.durationBeats)),
    )
  );
}

export function isRecording(v: unknown): v is Recording {
  return (
    isObject(v) &&
    isString(v.id) &&
    oneOf(INSTRUMENTS)(v.instrument) &&
    isString(v.createdAt) &&
    isNumber(v.durationSeconds) &&
    Array.isArray(v.events) &&
    v.events.every((e) => isObject(e) && isNumber(e.time) && (e.type === 'chord' || isNumber(e.midi)))
  );
}

/**
 * Migre puis valide un document. Chaque champ illisible prend sa valeur de départ et les autres
 * sont gardés ; `repaired` signale qu'au moins un champ a été perdu.
 */
export function readState(input: unknown): { state: SavedState; repaired: boolean } {
  let repaired = false;
  const take = <T>(value: unknown, valid: (v: unknown) => v is T, fallback: T): T => {
    if (valid(value)) return value;
    repaired = true;
    return fallback;
  };
  const object = (value: unknown) => take(value, isObject, {});
  const list = (value: unknown) => take<unknown[]>(value, Array.isArray, []);

  let doc = object(input);
  const rawProfile = isObject(doc.profile) ? doc.profile : {};
  const version = rawProfile.schemaVersion;
  if (isCount(version) && version > SCHEMA_VERSION) throw new NewerSchemaError();
  if (isCount(version) && version >= 1) {
    for (let v = version; v < SCHEMA_VERSION; v++) doc = MIGRATIONS[v](doc);
  } else {
    repaired = true;
  }

  const base = defaultState();
  const p = object(doc.profile);
  const s = object(doc.settings);
  const streak = object(p.streak);

  const lessons: [string, LessonProgress][] = [];
  for (const [id, value] of Object.entries(object(p.lessons))) {
    const lesson = object(value);
    const stars = object(lesson.stars);
    const entry: LessonProgress = {
      lessonId: id,
      stars: { virtual: take(stars.virtual, isStars, 0), real: take(stars.real, isStars, 0) },
    };
    if (lesson.completedAt !== undefined) {
      const completedAt = take<string | undefined>(lesson.completedAt, isString, undefined);
      if (completedAt !== undefined) entry.completedAt = completedAt;
    }
    lessons.push([id, entry]);
  }

  const latencyMs: Settings['latencyMs'] = {};
  for (const [source, value] of Object.entries(object(s.latencyMs))) {
    if (oneOf(SOURCES)(source) && isNumber(value)) latencyMs[source] = value;
    else repaired = true;
  }

  const xp = take(p.xp, isCount, 0);
  const state: SavedState = {
    profile: {
      schemaVersion: SCHEMA_VERSION,
      instrument: take(p.instrument, oneOf(INSTRUMENTS), base.profile.instrument),
      xp,
      level: levelFor(xp),
      streak: {
        days: take(streak.days, isCount, 0),
        lastDay: take(streak.lastDay, isDay, null),
        jokerUsedWeek: take<string | null>(
          streak.jokerUsedWeek,
          (v): v is string | null => v === null || isString(v),
          null,
        ),
      },
      badges: [...new Set(list(p.badges).filter((b) => take(b, isString, '') !== '') as string[])],
      lessons: Object.fromEntries(lessons),
    },
    settings: {
      noteNames: take(s.noteNames, oneOf(['solfege', 'letters'] as const), base.settings.noteNames),
      volume: take(s.volume, (v): v is number => isNumber(v) && v >= 0 && v <= 1, base.settings.volume),
      reducedMotion: take(s.reducedMotion, isBoolean, false),
      leftHanded: take(s.leftHanded, isBoolean, false),
      preferredSource: take<InputSource | null>(
        s.preferredSource,
        (v): v is InputSource | null => v === null || oneOf(SOURCES)(v),
        null,
      ),
      latencyMs,
    },
    misses: list(doc.misses).filter((m): m is RunMisses => {
      if (isMisses(m)) return true;
      repaired = true;
      return false;
    }),
  };
  return { state, repaired };
}
