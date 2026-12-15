/**
 * suecaoPersistence schema 1.
 *
 * Completion and abandon commit in one transaction with the session close.
 * There is no pending-operation journal: an aborted transaction leaves the
 * previous revision and writes nothing. A future terminal-then-complete split
 * would be a new schema version.
 *
 * Optional match fields `resultAuthority`, `reconciliation` and `preservedState`
 * stay on schema 1. They do not require a new version or a data migration.
 * The migration ledger may also store `preservedSnapshot` on schema 1.
 */

export const PERSISTENCE_DB_NAME = 'suecaoPersistence';
export const PERSISTENCE_SCHEMA_VERSION = 1;

export const STORE_NAMES = [
  'matches',
  'activeSessions',
  'pinnedSessions',
  'completions',
  'abandons',
  'statistics',
  'migrationLedger',
  'meta'
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

export const STORE_KEY: Record<StoreName, string> = {
  matches: 'matchId',
  activeSessions: 'modalityId',
  pinnedSessions: 'modalityId',
  completions: 'matchId',
  abandons: 'matchId',
  statistics: 'id',
  migrationLedger: 'sourceId',
  meta: 'id'
};

export const INTEGRITY_ID = 'integrity';
export const WRITER_ID = 'writer';
export const STATISTICS_ID = 'projection';

/**
 * A live writer older than this may be replaced.
 * Expiry blocks further writes, but the fencing token is `WriterLock.epoch`:
 * a displaced writer is rejected even when the revision matches and its own
 * clock has not reached this limit. Tests inject the clock.
 */
export const WRITER_STALE_MS = 15_000;
