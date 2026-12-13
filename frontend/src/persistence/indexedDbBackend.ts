import { PersistenceUnavailableError, storageFailure } from './errors';
import {
  INTEGRITY_ID,
  PERSISTENCE_DB_NAME,
  PERSISTENCE_SCHEMA_VERSION,
  STORE_KEY,
  STORE_NAMES,
  type StoreName
} from './schema';
import type { IntegrityRecord } from './types';
import type { StoreBackend, StoreTx } from './backend';

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

export function openIndexedDb(databaseName: string): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    throw new PersistenceUnavailableError('IndexedDB is not available in this environment');
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      reject(storageFailure(error));
    };
    const request = indexedDB.open(databaseName, PERSISTENCE_SCHEMA_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: STORE_KEY[name] });
        }
      }
      const integrity: IntegrityRecord = {
        id: INTEGRITY_ID,
        schemaVersion: PERSISTENCE_SCHEMA_VERSION,
        databaseName: PERSISTENCE_DB_NAME,
        stores: STORE_NAMES
      };
      request.transaction?.objectStore('meta').put(integrity);
    };
    request.onsuccess = () => {
      if (settled) return;
      settled = true;
      resolve(request.result);
    };
    request.onerror = () => fail(request.error ?? new PersistenceUnavailableError('IndexedDB open failed'));
    request.onblocked = () => fail(new PersistenceUnavailableError('IndexedDB open is blocked'));
  });
}

export function deleteIndexedDb(databaseName: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(databaseName);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('IndexedDB delete failed'));
    request.onblocked = () => resolve();
  });
}

export class IndexedDbBackend implements StoreBackend {
  readonly kind = 'indexeddb' as const;

  failAfterPuts: number | null = null;
  injectedWriteError: Error | null = null;
  private puts = 0;

  constructor(
    readonly databaseName: string,
    private readonly db: IDBDatabase
  ) {}

  static async open(databaseName: string): Promise<IndexedDbBackend> {
    const db = await openIndexedDb(databaseName);
    return new IndexedDbBackend(databaseName, db);
  }

  run<T>(mode: 'readonly' | 'readwrite', work: (tx: StoreTx) => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction([...STORE_NAMES], mode);
      let settled = false;
      const fail = (error: unknown) => {
        if (settled) return;
        settled = true;
        try {
          tx.abort();
        } catch {
          /* already finished */
        }
        reject(error instanceof Error ? error : new Error(String(error)));
      };
      tx.onerror = () => fail(tx.error ?? new Error('IndexedDB transaction failed'));
      tx.onabort = () => {
        if (settled) return;
        settled = true;
        reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      };

      const api: StoreTx = {
        get: (store, key) =>
          requestToPromise(tx.objectStore(store).get(key)).then((value) =>
            value === undefined ? undefined : (value as never)
          ),
        put: async (store, value) => {
          this.puts += 1;
          if (this.failAfterPuts != null && this.puts > this.failAfterPuts) {
            const injected = this.injectedWriteError ?? new Error('injected-write-failure');
            throw injected.name === 'QuotaExceededError' ? storageFailure(injected) : injected;
          }
          try {
            await requestToPromise(tx.objectStore(store).put(value));
          } catch (error) {
            throw storageFailure(error);
          }
        },
        delete: async (store, key) => {
          await requestToPromise(tx.objectStore(store).delete(key));
        },
        getAll: (store) => requestToPromise(tx.objectStore(store).getAll()) as Promise<never[]>
      };

      const workPromise = Promise.resolve().then(() => work(api));
      workPromise.then(undefined, (error) => fail(error));
      tx.oncomplete = () => {
        workPromise.then(
          (value) => {
            if (settled) return;
            settled = true;
            resolve(value);
          },
          (error) => fail(error)
        );
      };
    });
  }

  close(): void {
    this.db.close();
  }
}
