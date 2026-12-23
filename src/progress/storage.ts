/** Accès à IndexedDB. */
const STATE = 'state';
const RECORDINGS = 'recordings';
/** Version des magasins IndexedDB ; celle des données est `SCHEMA_VERSION`. */
const DB_VERSION = 1;
const OPEN_TIMEOUT_MS = 4000;

export function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, DB_VERSION);
    let abandoned = false;
    // Certains navigateurs ne répondent jamais : on n'attend pas indéfiniment.
    const timer = setTimeout(() => {
      abandoned = true;
      reject(new Error('IndexedDB ne répond pas'));
    }, OPEN_TIMEOUT_MS);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STATE);
      request.result.createObjectStore(RECORDINGS, { keyPath: 'id' });
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      const db = request.result;
      if (abandoned) return db.close();
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => {
      clearTimeout(timer);
      reject(request.error);
    };
  });
}

/** Résout quand la transaction est validée ; `work` renvoie de quoi lire le résultat. */
function transaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  work: (state: IDBObjectStore, recordings: IDBObjectStore, fail: (e: unknown) => void) => () => T,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction([STATE, RECORDINGS], mode);
    let failure: unknown;
    const fail = (error: unknown) => {
      failure = error;
      t.abort();
    };
    const read = work(t.objectStore(STATE), t.objectStore(RECORDINGS), fail);
    t.oncomplete = () => resolve(read());
    t.onabort = () => reject(failure ?? t.error ?? new Error('Écriture annulée'));
  });
}

/**
 * Lit puis réécrit le document dans une seule transaction (sûr avec deux onglets). `change`
 * reçoit la valeur conservée et renvoie la suivante, plus une copie de secours éventuelle.
 */
export function updateDocument<T>(
  db: IDBDatabase,
  change: (stored: unknown) => { next: T; backup?: unknown },
): Promise<T> {
  return transaction(db, 'readwrite', (state, _recordings, fail) => {
    let result: T;
    const request = state.get('doc');
    request.onsuccess = () => {
      try {
        const { next, backup } = change(request.result);
        if (backup !== undefined) state.put(backup, 'backup');
        state.put(next, 'doc');
        result = next;
      } catch (error) {
        fail(error);
      }
    };
    return () => result;
  });
}

/** Remplace le document et, s'ils sont fournis, les enregistrements : tout ou rien. */
export function replaceAll(db: IDBDatabase, doc: unknown, list?: unknown[]): Promise<void> {
  return transaction(db, 'readwrite', (state, recordings) => {
    state.put(doc, 'doc');
    if (list) {
      recordings.clear();
      for (const recording of list) recordings.put(recording);
    }
    return () => undefined;
  });
}

export function putRecording(db: IDBDatabase, recording: unknown): Promise<void> {
  return transaction(db, 'readwrite', (_state, recordings) => {
    recordings.put(recording);
    return () => undefined;
  });
}

export function removeRecording(db: IDBDatabase, id: string): Promise<void> {
  return transaction(db, 'readwrite', (_state, recordings) => {
    recordings.delete(id);
    return () => undefined;
  });
}

export function allRecordings(db: IDBDatabase): Promise<unknown[]> {
  return transaction(db, 'readonly', (_state, recordings) => {
    const request = recordings.getAll();
    return () => request.result as unknown[];
  });
}
