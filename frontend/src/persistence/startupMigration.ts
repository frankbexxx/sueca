import { sealLegacyOriginReads } from '../services/durableLocalStorage';
import { authorValidationRequested } from './authorValidation';
import {
  PersistenceQuotaError,
  PersistenceUnavailableError,
  StaleWriterError
} from './errors';
import type { PersistenceGateway } from './gateway';
import { openIndexedDbPersistence } from './index';
import { readLegacyArchive } from './legacyArchive';
import type { MigrationReport } from './legacyMigration';
import { indexedDbPresent } from './soloSessionAuthority';

export type StartupMigrationStatus = 'ready' | 'skipped' | 'unavailable' | 'failed' | 'busy';

const FIXTURE_PARAMS = [
  'devFinal',
  'devFestaScene',
  'devKingFesta',
  'devKingFestaLive',
  'devKingSynthetic',
  'devKingNeg'
];

let flight: Promise<StartupMigrationStatus> | null = null;

export function resetStartupMigrationForTests(): void {
  flight = null;
}

/** DEV fixtures and the author validation table do not migrate the product archive. */
export function startupMigrationSkipped(): boolean {
  if (typeof window === 'undefined') return false;
  if (authorValidationRequested()) return true;
  if (!import.meta.env.DEV) return false;
  const params = new URLSearchParams(window.location.search);
  return FIXTURE_PARAMS.some((key) => {
    const value = params.get(key);
    return value != null && value !== '';
  });
}

/**
 * Copies the legacy archive into IndexedDB.
 * The caller must already hold the writer. This function does not write localStorage.
 */
export function importStoredArchive(gateway: PersistenceGateway): Promise<MigrationReport> {
  sealLegacyOriginReads();
  return gateway.migrate(readLegacyArchive().bundle);
}

async function execute(): Promise<StartupMigrationStatus> {
  if (startupMigrationSkipped()) return 'skipped';
  sealLegacyOriginReads();
  if (!indexedDbPresent()) return 'unavailable';
  let gateway: PersistenceGateway;
  try {
    gateway = await openIndexedDbPersistence();
  } catch (error) {
    if (error instanceof PersistenceUnavailableError || error instanceof PersistenceQuotaError) {
      return 'unavailable';
    }
    return 'failed';
  }
  try {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        const claim = await gateway.acquireWriter();
        if (claim.role !== 'writer') {
          await delay(40);
          continue;
        }
        try {
          await gateway.migrate(readLegacyArchive().bundle);
          return 'ready';
        } finally {
          await gateway.releaseWriter().catch(() => undefined);
        }
      } catch (error) {
        if (error instanceof StaleWriterError) {
          await delay(40);
          continue;
        }
        if (error instanceof PersistenceQuotaError) return 'failed';
        return 'failed';
      }
    }
    return 'busy';
  } finally {
    gateway.backend.close();
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * One startup flight. A failed or busy attempt can run again.
 * A completed or skipped attempt is not repeated in this page.
 * IndexedDB is never replaced by a memory store.
 */
export function preparePersistentArchive(): Promise<StartupMigrationStatus> {
  if (flight) return flight;
  const run = execute().then(
    (status) => {
      if (status !== 'ready' && status !== 'skipped') flight = null;
      return status;
    },
    (error: unknown) => {
      flight = null;
      throw error;
    }
  );
  flight = run;
  return run;
}
