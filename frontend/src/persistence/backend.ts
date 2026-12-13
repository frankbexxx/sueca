import {
  INTEGRITY_ID,
  PERSISTENCE_DB_NAME,
  PERSISTENCE_SCHEMA_VERSION,
  STORE_KEY,
  STORE_NAMES,
  type StoreName
} from './schema';
import { storageFailure } from './errors';
import type { IntegrityRecord } from './types';
import { toJson } from './jsonValue';

export interface StoreTx {
  get<T>(store: StoreName, key: string): Promise<T | undefined>;
  put<T extends Record<string, unknown>>(store: StoreName, value: T): Promise<void>;
  delete(store: StoreName, key: string): Promise<void>;
  getAll<T>(store: StoreName): Promise<T[]>;
}

export interface StoreBackend {
  readonly kind: 'memory' | 'indexeddb';
  readonly databaseName: string;
  /** Test seam. The Nth put of a write transaction throws and the transaction rolls back. */
  failAfterPuts: number | null;
  /** Test seam. Used when failAfterPuts trips. Production leaves this null. */
  injectedWriteError: Error | null;
  run<T>(
    mode: 'readonly' | 'readwrite',
    work: (tx: StoreTx) => Promise<T>
  ): Promise<T>;
  close(): void;
}

type Tables = Record<StoreName, Map<string, unknown>>;

function emptyTables(): Tables {
  const tables = {} as Tables;
  for (const name of STORE_NAMES) tables[name] = new Map();
  return tables;
}

function cloneTables(source: Tables): Tables {
  const copy = emptyTables();
  for (const name of STORE_NAMES) {
    for (const [key, value] of source[name]) {
      copy[name].set(key, toJson(value));
    }
  }
  return copy;
}

export class MemoryBackend implements StoreBackend {
  readonly kind = 'memory' as const;
  readonly databaseName: string;
  private tables = emptyTables();
  private queue: Promise<void> = Promise.resolve();
  failAfterPuts: number | null = null;
  injectedWriteError: Error | null = null;

  constructor(databaseName: string) {
    this.databaseName = databaseName;
    const integrity: IntegrityRecord = {
      id: INTEGRITY_ID,
      schemaVersion: PERSISTENCE_SCHEMA_VERSION,
      databaseName: PERSISTENCE_DB_NAME,
      stores: STORE_NAMES
    };
    this.tables.meta.set(INTEGRITY_ID, integrity);
  }

  run<T>(mode: 'readonly' | 'readwrite', work: (tx: StoreTx) => Promise<T>): Promise<T> {
    const job = () => this.execute(mode, work);
    const run = this.queue.then(job, job);
    this.queue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  close(): void {
    /* memory has no handle */
  }

  private async execute<T>(
    mode: 'readonly' | 'readwrite',
    work: (tx: StoreTx) => Promise<T>
  ): Promise<T> {
    if (mode === 'readonly') {
      return work(this.reader());
    }
    const snapshot = cloneTables(this.tables);
    let puts = 0;
    const tx: StoreTx = {
      get: async <T>(store: StoreName, key: string): Promise<T | undefined> => {
        const value = this.tables[store].get(key);
        return value === undefined ? undefined : (toJson(value) as T);
      },
      put: async (store, value) => {
        puts += 1;
          if (this.failAfterPuts != null && puts > this.failAfterPuts) {
            const injected = this.injectedWriteError ?? new Error('injected-write-failure');
            throw injected.name === 'QuotaExceededError' ? storageFailure(injected) : injected;
          }
        const key = String(value[STORE_KEY[store]]);
        this.tables[store].set(key, toJson(value));
      },
      delete: async (store, key) => {
        this.tables[store].delete(key);
      },
      getAll: async (store) => toJson([...this.tables[store].values()]) as never[]
    };
    try {
      return await work(tx);
    } catch (error) {
      this.tables = snapshot;
      throw error;
    }
  }

  private reader(): StoreTx {
    return {
      get: async <T>(store: StoreName, key: string): Promise<T | undefined> => {
        const value = this.tables[store].get(key);
        return value === undefined ? undefined : (toJson(value) as T);
      },
      put: async () => {
        throw new Error('readonly transaction');
      },
      delete: async () => {
        throw new Error('readonly transaction');
      },
      getAll: async <T>(store: StoreName): Promise<T[]> =>
        toJson([...this.tables[store].values()]) as T[]
    };
  }
}
