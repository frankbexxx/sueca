import { devFixtureBlocksUserDataWrites } from '../dev/devFixtureIsolation';
import { MemoryBackend } from './backend';
import { PersistenceError, PersistenceUnavailableError } from './errors';
import { IndexedDbBackend } from './indexedDbBackend';
import { createMatchId, PersistenceGateway, type GatewayOptions } from './gateway';
import { PERSISTENCE_DB_NAME } from './schema';

export interface OpenPersistenceOptions extends GatewayOptions {
  databaseName?: string;
}

function writerIdOf(options: OpenPersistenceOptions): string {
  return options.writerId ?? createMatchId();
}

export function openMemoryPersistence(options: OpenPersistenceOptions = {}): PersistenceGateway {
  const backend = new MemoryBackend(options.databaseName ?? 'suecaoPersistence-memory');
  return new PersistenceGateway(
    backend,
    writerIdOf(options),
    options.now ?? Date.now,
    options.isolated ?? false
  );
}

/**
 * Opens the product database. An isolated caller receives a private memory
 * store and does not open IndexedDB, so fixtures cannot migrate or write
 * real sessions, pins, results or statistics.
 */
export async function openIndexedDbPersistence(
  options: OpenPersistenceOptions = {}
): Promise<PersistenceGateway> {
  if (devFixtureBlocksUserDataWrites(options.isolated === true)) {
    return openMemoryPersistence({
      ...options,
      isolated: true,
      databaseName: options.databaseName ?? 'suecaoPersistence-isolated'
    });
  }
  let backend: IndexedDbBackend;
  try {
    backend = await IndexedDbBackend.open(options.databaseName ?? PERSISTENCE_DB_NAME);
  } catch (error) {
    if (error instanceof PersistenceError) throw error;
    throw new PersistenceUnavailableError(
      error instanceof Error ? error.message : 'IndexedDB is unavailable'
    );
  }
  return new PersistenceGateway(backend, writerIdOf(options), options.now ?? Date.now, false);
}

export { PERSISTENCE_DB_NAME, PERSISTENCE_SCHEMA_VERSION, STORE_NAMES } from './schema';
export { MODALITY_IDS, type ModalityId } from './modality';
export { createMatchId, PersistenceGateway } from './gateway';
export type { LegacyBundle, MigrationReport } from './legacyMigration';
export { deleteIndexedDb } from './indexedDbBackend';
