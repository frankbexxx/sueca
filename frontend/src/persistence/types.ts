import type { ModalityId } from './modality';

export type LifecycleStatus = 'active' | 'completed' | 'abandoned';

/** A match created on the path that does not write a legacy result. */
export type ResultAuthority = 'indexed-exclusive';

/**
 * Why a terminal snapshot was archived without a counted completion.
 * `ambiguous` means the legacy accounting is unknown.
 */
export type ReconciliationState = 'ambiguous' | 'legacy-registered' | 'indexed-unresolved';

export interface MatchIdentity {
  matchId: string;
  modalityId: ModalityId;
  schemaVersion: 1;
  revision: number;
  createdAt: string;
  updatedAt: string;
  lifecycleStatus: LifecycleStatus;
  /** Highest revision ever committed for this match. Never decreases. */
  highWaterRevision: number;
  /** Absent on a snapshot from before this path. Absence is not proof either way. */
  resultAuthority?: ResultAuthority;
  reconciliation?: ReconciliationState;
  /** Terminal snapshot kept when the result is not counted again. */
  preservedState?: unknown;
}

export interface PhaseTimer {
  kind: 'hearts-pass-exchange' | 'trick-auto-continue';
  remainingMs: number;
}

export interface PersistedConfig {
  gameVariant: string;
  rulesPresetId?: string;
  playerNames?: string[];
  aiDifficulty?: string;
  playDirection?: string;
  multiplayerEnabled?: boolean;
}

export interface ActiveSession {
  modalityId: ModalityId;
  matchId: string;
  revision: number;
  config: PersistedConfig;
  state: unknown;
  phaseTimer: PhaseTimer | null;
  updatedAt: string;
}

export interface PinnedSession {
  modalityId: ModalityId;
  matchId: string;
  pinnedRevision: number;
  config: PersistedConfig;
  state: unknown;
  phaseTimer: PhaseTimer | null;
  pinnedAt: string;
}

export interface CompletionRecord {
  matchId: string;
  modalityId: ModalityId;
  completedAt: string;
  revision: number;
  resultKind: 'team' | 'individual';
  winner: number | null;
  tiedSeats?: number[];
  localPlayerWon: boolean;
  finalScores: { team1?: number; team2?: number; players?: number[] };
  summary: string;
}

export interface AbandonRecord {
  matchId: string;
  modalityId: ModalityId;
  abandonedAt: string;
  revision: number;
  reason: 'new-match' | 'explicit';
}

export interface ModalityCounters {
  completed: number;
  wins: number;
  /** Completed matches the local seat did not win. A team draw is not a loss. */
  losses: number;
  abandoned: number;
  /** Local wins where the engine named more than one winning seat. */
  sharedWins: number;
}

export interface LegacyBaseline {
  gamesPlayed: number;
  wins: number;
  byVariant: Record<'sueca' | 'hearts' | 'spades' | 'king', { played: number; wins: number }>;
}

export interface StatisticsProjection {
  id: 'projection';
  schemaVersion: 1;
  legacyBaseline: LegacyBaseline | null;
  byModality: Record<ModalityId, ModalityCounters>;
  sealedAt: string | null;
}

export type MigrationStatus = 'imported' | 'ambiguous' | 'conflict' | 'skipped-closed';

export interface MigrationLedgerEntry {
  sourceId: string;
  sourceKey: 'active' | 'pin' | 'raw';
  legacyVariant: string;
  sourceSavedAt: number | null;
  contentHash: string;
  status: MigrationStatus;
  reason?: string;
  modalityId: ModalityId | null;
  assignedMatchId: string | null;
  /** Other legacy match kept beside an ambiguous pin. */
  relatedMatchId?: string | null;
  /**
   * Legacy snapshot kept when it is not the playable session.
   * Schema 1. Optional. A conflict or an invalid record stores the original value here.
   */
  preservedSnapshot?: unknown;
  importedAt: string;
}

export interface IntegrityRecord {
  id: 'integrity';
  schemaVersion: 1;
  databaseName: 'suecaoPersistence';
  stores: readonly string[];
}

export interface WriterLock {
  id: 'writer';
  writerId: string;
  /** Monotonic fencing token. A write must present the current value. */
  epoch: number;
  heartbeatAt: number;
}

export interface WriterClaim {
  role: 'writer' | 'reader';
  writerId: string;
  epoch: number;
}
