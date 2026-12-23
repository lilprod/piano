import type { ContentCatalog, ProgressStore, Recording } from '../contracts';
import { addMisses, buildDaily, buildReview, missesOf } from './charts';
import { applyRun, isLessonUnlocked, localDay, visibleStreak } from './rules';
import { NewerSchemaError, defaultState, isObject, isRecording, readState, type SavedState } from './schema';
import { allRecordings, openDatabase, putRecording, removeRecording, replaceAll, updateDocument } from './storage';

export interface ProgressStoreOptions {
  /** `null` : pas de stockage. Par défaut, celui du navigateur. */
  indexedDB?: IDBFactory | null;
  databaseName?: string;
  now?: () => Date;
}

export interface LocalProgressStore extends ProgressStore {
  /** Faux si rien ne survivra au rechargement. À lire après `load`. */
  isPersistent(): boolean;
}

function browserIndexedDB(): IDBFactory | null {
  try {
    return globalThis.indexedDB ?? null;
  } catch {
    return null;
  }
}

export function createProgressStore(
  content: ContentCatalog,
  options: ProgressStoreOptions = {},
): LocalProgressStore {
  const factory = options.indexedDB === undefined ? browserIndexedDB() : options.indexedDB;
  const name = options.databaseName ?? 'musiquest';
  const now = options.now ?? (() => new Date());

  /** Dernier état connu ; la seule copie quand le stockage est indisponible. */
  let state = defaultState();
  const memoryRecordings = new Map<string, Recording>();
  let db: IDBDatabase | null = null;
  let opening: Promise<void> | undefined;

  /** Lit le document conservé, en gardant une copie de ce qui devrait être réparé. */
  const stored = (raw: unknown) => {
    if (raw === undefined) return { state: defaultState(), backup: undefined };
    const read = readState(raw);
    return { state: read.state, backup: read.repaired ? raw : undefined };
  };

  async function update(change: (current: SavedState) => SavedState): Promise<void> {
    if (!db) {
      state = change(state);
      return;
    }
    // La mémoire ne change que si l'écriture réussit.
    state = await updateDocument(db, (raw) => {
      const current = stored(raw);
      return { next: change(current.state), backup: current.backup };
    });
  }

  function ready(): Promise<void> {
    opening ??= (async () => {
      if (!factory) return;
      try {
        db = await openDatabase(factory, name);
        await update((current) => current);
      } catch (error) {
        // Stockage refusé, plein ou plus récent que l'application : on joue en mémoire,
        // sans toucher à ce qui est conservé.
        if (!(error instanceof NewerSchemaError)) console.warn('Progression non conservée', error);
        db?.close();
        db = null;
      }
    })();
    return opening;
  }

  async function recordings(): Promise<Recording[]> {
    const list = db ? (await allRecordings(db)).filter(isRecording) : [...memoryRecordings.values()];
    return structuredClone(list).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  return {
    async load() {
      await ready();
      await update((current) => current);
      const { profile, settings } = structuredClone(state);
      profile.streak = visibleStreak(profile.streak, localDay(now()));
      return { profile, settings };
    },
    async setInstrument(instrument) {
      await ready();
      await update((s) => ({ ...s, profile: { ...s.profile, instrument } }));
    },
    async saveSettings(settings) {
      const copy = structuredClone(settings);
      await ready();
      await update((s) => ({ ...s, settings: copy }));
    },
    async recordRun(result, chart, lessonId) {
      const at = now();
      const misses = missesOf(result, chart);
      await ready();
      let reward = { xpGained: 0, newBadges: [] as string[], unlockedLessonIds: [] as string[] };
      await update((s) => {
        const applied = applyRun(content, s.profile, result, lessonId, at);
        reward = applied.reward;
        return { ...s, profile: applied.profile, misses: addMisses(s.misses, misses) };
      });
      return reward;
    },
    isPersistent: () => db !== null,
    isUnlocked: (lessonId) => isLessonUnlocked(content, state.profile.lessons, lessonId),
    reviewChart: (instrument) => buildReview(state.misses, instrument),
    dailyChallenge: (instrument, day) => buildDaily(content, instrument, day),
    async saveRecording(recording) {
      const copy = structuredClone(recording);
      await ready();
      if (db) await putRecording(db, copy);
      else memoryRecordings.set(copy.id, copy);
    },
    async listRecordings() {
      await ready();
      return recordings();
    },
    async deleteRecording(id) {
      await ready();
      if (db) await removeRecording(db, id);
      else memoryRecordings.delete(id);
    },
    async exportData() {
      await ready();
      await update((current) => current);
      return JSON.stringify({ ...state, recordings: await recordings() });
    },
    async importData(json) {
      // Tout est validé avant la première écriture.
      const raw: unknown = JSON.parse(json);
      const { state: next, repaired } = readState(raw);
      const list = isObject(raw) ? raw.recordings : undefined;
      if (repaired || (list !== undefined && !(Array.isArray(list) && list.every(isRecording)))) {
        throw new Error('Données de progression invalides');
      }
      await ready();
      if (db) {
        await replaceAll(db, next, list as Recording[] | undefined);
      } else if (list) {
        memoryRecordings.clear();
        for (const recording of list as Recording[]) memoryRecordings.set(recording.id, recording);
      }
      state = next;
    },
  };
}
