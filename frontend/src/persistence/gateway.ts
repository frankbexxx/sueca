import type { StoreBackend, StoreTx } from './backend';
import {
  AmbiguousOriginError,
  ExclusiveLifecycleError,
  ModalityMismatchError,
  NotWriterError,
  ReplacementNotConfirmedError,
  StaleRevisionError,
  StaleWriterError,
  UnknownMatchError
} from './errors';
import { toJson } from './jsonValue';
import {
  presetForModality,
  variantForModality,
  type ModalityId
} from './modality';
import {
  INTEGRITY_ID,
  STATISTICS_ID,
  WRITER_ID,
  WRITER_STALE_MS
} from './schema';
import type {
  AbandonRecord,
  ActiveSession,
  CompletionRecord,
  IntegrityRecord,
  MatchIdentity,
  PersistedConfig,
  PhaseTimer,
  PinnedSession,
  MigrationLedgerEntry,
  StatisticsProjection,
  WriterClaim,
  WriterLock
} from './types';
import { emptyCounters, migrateLegacyBundle, type LegacyBundle, type MigrationReport } from './legacyMigration';

export interface GatewayOptions {
  writerId?: string;
  now?: () => number;
  isolated?: boolean;
}

export function createMatchId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `match-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function assertModalityConfig(modalityId: ModalityId, config: PersistedConfig): void {
  if (config.rulesPresetId !== presetForModality(modalityId)) {
    throw new ModalityMismatchError(`preset does not match ${modalityId}`);
  }
  if (config.gameVariant !== variantForModality(modalityId)) {
    throw new ModalityMismatchError(`variant does not match ${modalityId}`);
  }
}

export class PersistenceGateway {
  private heldEpoch: number | null = null;

  constructor(
    readonly backend: StoreBackend,
    private readonly writerId: string,
    private readonly now: () => number,
    readonly isolated: boolean
  ) {}

  readIntegrity(): Promise<IntegrityRecord | undefined> {
    return this.backend.run('readonly', async (tx) => tx.get<IntegrityRecord>('meta', INTEGRITY_ID));
  }

  async acquireWriter(options?: { takeover?: boolean }): Promise<WriterClaim> {
    const takeover = options?.takeover === true;
    const claim = await this.backend.run('readwrite', async (tx) => this.claimWriter(tx, takeover));
    this.heldEpoch = claim.role === 'writer' ? claim.epoch : null;
    return claim;
  }

  /**
   * Explicit resume. The epoch moves forward in the same transaction
   * that reads the latest active snapshot, so a newer revision cannot
   * be overwritten by the snapshot this instance already held.
   */
  async takeOverActive(modalityId: ModalityId): Promise<ActiveSession | undefined> {
    const result = await this.backend.run('readwrite', async (tx) => {
      const claim = await this.claimWriter(tx, true);
      const session = await tx.get<ActiveSession>('activeSessions', modalityId);
      return { claim, session };
    });
    this.heldEpoch = result.claim.epoch;
    return result.session;
  }

  /**
   * Keeps the current fence fresh. A lost epoch is reported and not taken back.
   */
  async renewLease(): Promise<'held' | 'lost'> {
    if (this.heldEpoch == null) return 'lost';
    const status = await this.backend.run('readwrite', async (tx) => {
      const lock = await tx.get<WriterLock>('meta', WRITER_ID);
      if (!lock || lock.writerId !== this.writerId || lock.epoch !== this.heldEpoch) {
        return 'lost' as const;
      }
      const refreshed: WriterLock = { ...lock, heartbeatAt: this.now() };
      await tx.put('meta', refreshed as unknown as Record<string, unknown>);
      return 'held' as const;
    });
    if (status === 'lost') this.heldEpoch = null;
    return status;
  }

  private async claimWriter(tx: StoreTx, takeover: boolean): Promise<WriterClaim> {
    const now = this.now();
    const lock = await tx.get<WriterLock>('meta', WRITER_ID);
    const expired = Boolean(lock && now - lock.heartbeatAt > WRITER_STALE_MS);
    const same =
      Boolean(lock) &&
      lock!.writerId === this.writerId &&
      lock!.epoch === this.heldEpoch;
    if (lock && !same && !expired && !takeover) {
      return { role: 'reader', writerId: lock.writerId, epoch: lock.epoch };
    }
    const epoch = !lock ? 1 : same ? lock.epoch : lock.epoch + 1;
    const next: WriterLock = {
      id: WRITER_ID,
      writerId: this.writerId,
      epoch,
      heartbeatAt: now
    };
    await tx.put('meta', next as unknown as Record<string, unknown>);
    return { role: 'writer', writerId: this.writerId, epoch };
  }

  async releaseWriter(): Promise<void> {
    await this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      await tx.delete('meta', WRITER_ID);
    });
    this.heldEpoch = null;
  }

  async beginMatch(input: {
    modalityId: ModalityId;
    config: PersistedConfig;
    state: unknown;
    phaseTimer?: PhaseTimer | null;
    confirmReplace?: boolean;
  }): Promise<ActiveSession> {
    assertModalityConfig(input.modalityId, input.config);
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      const existing = await tx.get<ActiveSession>('activeSessions', input.modalityId);
      if (existing && !input.confirmReplace) {
        throw new ReplacementNotConfirmedError(input.modalityId);
      }
      if (existing && input.confirmReplace) {
        await this.closeMatch(tx, existing.matchId, 'abandon', 'new-match');
      }
      const createdAt = new Date(this.now()).toISOString();
      const matchId = createMatchId();
      const match: MatchIdentity = {
        matchId,
        modalityId: input.modalityId,
        schemaVersion: 1,
        revision: 1,
        createdAt,
        updatedAt: createdAt,
        lifecycleStatus: 'active',
        highWaterRevision: 1
      };
      const session: ActiveSession = {
        modalityId: input.modalityId,
        matchId,
        revision: 1,
        config: toJson(input.config),
        state: toJson(input.state),
        phaseTimer: input.phaseTimer ?? null,
        updatedAt: createdAt
      };
      await tx.put('matches', match as unknown as Record<string, unknown>);
      await tx.put('activeSessions', session as unknown as Record<string, unknown>);
      return session;
    });
  }

  commitActive(input: {
    modalityId: ModalityId;
    expectedRevision: number;
    state: unknown;
    phaseTimer?: PhaseTimer | null;
  }): Promise<ActiveSession> {
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      const session = await tx.get<ActiveSession>('activeSessions', input.modalityId);
      const match = session ? await tx.get<MatchIdentity>('matches', session.matchId) : undefined;
      if (!session || !match || match.lifecycleStatus !== 'active') {
        throw new UnknownMatchError(input.modalityId);
      }
      if (session.revision !== input.expectedRevision || match.revision !== input.expectedRevision) {
        throw new StaleRevisionError(`expected ${input.expectedRevision}, current ${match.revision}`);
      }
      const revision = input.expectedRevision + 1;
      if (revision <= match.highWaterRevision) {
        throw new StaleRevisionError('revision would not advance');
      }
      const updatedAt = new Date(this.now()).toISOString();
      const nextMatch: MatchIdentity = {
        ...match,
        revision,
        highWaterRevision: revision,
        updatedAt
      };
      const nextSession: ActiveSession = {
        ...session,
        revision,
        state: toJson(input.state),
        phaseTimer: input.phaseTimer === undefined ? session.phaseTimer : input.phaseTimer,
        updatedAt
      };
      await tx.put('matches', nextMatch as unknown as Record<string, unknown>);
      await tx.put('activeSessions', nextSession as unknown as Record<string, unknown>);
      return nextSession;
    });
  }

  pin(modalityId: ModalityId): Promise<PinnedSession> {
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      const session = await tx.get<ActiveSession>('activeSessions', modalityId);
      if (!session) throw new UnknownMatchError(modalityId);
      const pinned: PinnedSession = {
        modalityId,
        matchId: session.matchId,
        pinnedRevision: session.revision,
        config: toJson(session.config),
        state: toJson(session.state),
        phaseTimer: session.phaseTimer,
        pinnedAt: new Date(this.now()).toISOString()
      };
      await tx.put('pinnedSessions', pinned as unknown as Record<string, unknown>);
      return pinned;
    });
  }

  /**
   * Restores the pinned snapshot as the active session of that modality.
   * The match revision moves strictly forward. It never returns to pinnedRevision.
   */
  restorePin(modalityId: ModalityId, confirmReplace = false): Promise<ActiveSession> {
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      const pin = await tx.get<PinnedSession>('pinnedSessions', modalityId);
      if (!pin) throw new UnknownMatchError(modalityId);
      const pinMatch = await tx.get<MatchIdentity>('matches', pin.matchId);
      if (!pinMatch) throw new UnknownMatchError(pin.matchId);
      const active = await tx.get<ActiveSession>('activeSessions', modalityId);
      if (active && active.matchId !== pin.matchId && !confirmReplace) {
        throw new ReplacementNotConfirmedError(modalityId);
      }
      if (active && active.matchId !== pin.matchId && confirmReplace) {
        await this.closeMatch(tx, active.matchId, 'abandon', 'new-match');
      }
      const current = await tx.get<MatchIdentity>('matches', pin.matchId);
      if (!current || current.lifecycleStatus !== 'active') {
        throw new ExclusiveLifecycleError(pin.matchId);
      }
      const floor = Math.max(
        current.highWaterRevision,
        pin.pinnedRevision,
        active && active.matchId === pin.matchId ? active.revision : 0
      );
      const revision = floor + 1;
      const updatedAt = new Date(this.now()).toISOString();
      const nextMatch: MatchIdentity = {
        ...current,
        revision,
        highWaterRevision: revision,
        updatedAt,
        lifecycleStatus: 'active'
      };
      const nextSession: ActiveSession = {
        modalityId,
        matchId: pin.matchId,
        revision,
        config: toJson(pin.config),
        state: toJson(pin.state),
        phaseTimer: pin.phaseTimer,
        updatedAt
      };
      await tx.put('matches', nextMatch as unknown as Record<string, unknown>);
      await tx.put('activeSessions', nextSession as unknown as Record<string, unknown>);
      await this.confirmAmbiguousPin(tx, pin.matchId);
      return nextSession;
    });
  }

  completeMatch(
    matchId: string,
    result: Omit<CompletionRecord, 'matchId' | 'modalityId' | 'completedAt' | 'revision'>
  ): Promise<CompletionRecord> {
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      const record = await this.closeMatch(tx, matchId, 'complete', 'explicit', result);
      return record as CompletionRecord;
    });
  }

  abandonMatch(matchId: string, reason: AbandonRecord['reason'] = 'explicit'): Promise<AbandonRecord> {
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      const record = await this.closeMatch(tx, matchId, 'abandon', reason);
      return record as AbandonRecord;
    });
  }

  listActive(): Promise<ActiveSession[]> {
    return this.backend.run('readonly', (tx) => tx.getAll<ActiveSession>('activeSessions'));
  }

  listPins(): Promise<PinnedSession[]> {
    return this.backend.run('readonly', (tx) => tx.getAll<PinnedSession>('pinnedSessions'));
  }

  readMatch(matchId: string): Promise<MatchIdentity | undefined> {
    return this.backend.run('readonly', (tx) => tx.get<MatchIdentity>('matches', matchId));
  }

  readActive(modalityId: ModalityId): Promise<ActiveSession | undefined> {
    return this.backend.run('readonly', (tx) => tx.get<ActiveSession>('activeSessions', modalityId));
  }

  readPin(modalityId: ModalityId): Promise<PinnedSession | undefined> {
    return this.backend.run('readonly', (tx) => tx.get<PinnedSession>('pinnedSessions', modalityId));
  }

  readCompletion(matchId: string): Promise<CompletionRecord | undefined> {
    return this.backend.run('readonly', (tx) => tx.get<CompletionRecord>('completions', matchId));
  }

  readAbandon(matchId: string): Promise<AbandonRecord | undefined> {
    return this.backend.run('readonly', (tx) => tx.get<AbandonRecord>('abandons', matchId));
  }

  readStatistics(): Promise<StatisticsProjection | undefined> {
    return this.backend.run('readonly', (tx) =>
      tx.get<StatisticsProjection>('statistics', STATISTICS_ID)
    );
  }

  listMigrationLedger(): Promise<MigrationLedgerEntry[]> {
    return this.backend.run('readonly', (tx) => tx.getAll<MigrationLedgerEntry>('migrationLedger'));
  }

  /**
   * Releases a finished snapshot so a confirmed new match can take the slot.
   * Does not write a completion, an abandon, or a statistic. The history
   * written by the current result path remains the only result record.
   */
  vacateTerminalSlot(modalityId: ModalityId): Promise<boolean> {
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      const session = await tx.get<ActiveSession>('activeSessions', modalityId);
      if (!session) return false;
      const state = session.state;
      const terminal =
        Boolean(state) &&
        typeof state === 'object' &&
        (state as { isGameOver?: unknown }).isGameOver === true;
      if (!terminal) return false;
      const match = await tx.get<MatchIdentity>('matches', session.matchId);
      if (!match || match.lifecycleStatus !== 'active') return false;
      await this.assertCountable(tx, session.matchId);
      const updated: MatchIdentity = {
        ...match,
        lifecycleStatus: 'completed',
        updatedAt: new Date(this.now()).toISOString()
      };
      await tx.delete('activeSessions', modalityId);
      await tx.put('matches', updated as unknown as Record<string, unknown>);
      return true;
    });
  }

  migrate(bundle: LegacyBundle): Promise<MigrationReport> {
    return this.backend.run('readwrite', async (tx) => {
      await this.requireWriter(tx);
      return migrateLegacyBundle(tx, bundle, this.now());
    });
  }

  private async requireWriter(tx: StoreTx): Promise<WriterLock> {
    if (this.heldEpoch == null) throw new NotWriterError('no writer claim');
    const lock = await tx.get<WriterLock>('meta', WRITER_ID);
    if (!lock || lock.writerId !== this.writerId || lock.epoch !== this.heldEpoch) {
      this.heldEpoch = null;
      throw new StaleWriterError('writer fence is no longer current');
    }
    const refreshed: WriterLock = { ...lock, heartbeatAt: this.now() };
    await tx.put('meta', refreshed as unknown as Record<string, unknown>);
    return refreshed;
  }

  private async assertCountable(tx: StoreTx, matchId: string): Promise<void> {
    const rows = await tx.getAll<MigrationLedgerEntry>('migrationLedger');
    const blocked = rows.find(
      (row) => row.assignedMatchId === matchId && row.reason === 'pin-association-ambiguous'
    );
    if (blocked) throw new AmbiguousOriginError(matchId);
  }

  /** Restoring an ambiguous pin is the explicit choice of that snapshot. */
  private async confirmAmbiguousPin(tx: StoreTx, matchId: string): Promise<void> {
    const rows = await tx.getAll<MigrationLedgerEntry>('migrationLedger');
    for (const row of rows) {
      if (row.assignedMatchId === matchId && row.reason === 'pin-association-ambiguous') {
        await tx.put('migrationLedger', {
          ...row,
          status: 'imported',
          reason: 'pin-association-confirmed'
        } as unknown as Record<string, unknown>);
      }
    }
  }

  private async closeMatch(
    tx: StoreTx,
    matchId: string,
    kind: 'complete' | 'abandon',
    reason: AbandonRecord['reason'],
    result?: Omit<CompletionRecord, 'matchId' | 'modalityId' | 'completedAt' | 'revision'>
  ): Promise<CompletionRecord | AbandonRecord> {
    const match = await tx.get<MatchIdentity>('matches', matchId);
    if (!match) throw new UnknownMatchError(matchId);
    const completion = await tx.get<CompletionRecord>('completions', matchId);
    const abandon = await tx.get<AbandonRecord>('abandons', matchId);
    if (completion || abandon || match.lifecycleStatus !== 'active') {
      throw new ExclusiveLifecycleError(matchId);
    }
    await this.assertCountable(tx, matchId);
    const at = new Date(this.now()).toISOString();
    const stats = (await tx.get<StatisticsProjection>('statistics', STATISTICS_ID)) ?? emptyStatistics(at);
    const counters = stats.byModality[match.modalityId];
    let record: CompletionRecord | AbandonRecord;
    if (kind === 'complete') {
      const written: CompletionRecord = {
        matchId,
        modalityId: match.modalityId,
        completedAt: at,
        revision: match.revision,
        resultKind: result?.resultKind ?? 'team',
        winner: result?.winner ?? null,
        ...(result?.tiedSeats ? { tiedSeats: result.tiedSeats } : {}),
        localPlayerWon: result?.localPlayerWon ?? false,
        finalScores: toJson(result?.finalScores ?? {}),
        summary: result?.summary ?? ''
      };
      await tx.put('completions', written as unknown as Record<string, unknown>);
      counters.completed += 1;
      if (written.localPlayerWon) counters.wins += 1;
      record = written;
      match.lifecycleStatus = 'completed';
    } else {
      const written: AbandonRecord = {
        matchId,
        modalityId: match.modalityId,
        abandonedAt: at,
        revision: match.revision,
        reason
      };
      await tx.put('abandons', written as unknown as Record<string, unknown>);
      counters.abandoned += 1;
      record = written;
      match.lifecycleStatus = 'abandoned';
    }
    match.updatedAt = at;
    await tx.put('matches', match as unknown as Record<string, unknown>);
    await tx.put('statistics', stats as unknown as Record<string, unknown>);
    const active = await tx.get<ActiveSession>('activeSessions', match.modalityId);
    if (active?.matchId === matchId) await tx.delete('activeSessions', match.modalityId);
    const pin = await tx.get<PinnedSession>('pinnedSessions', match.modalityId);
    if (pin?.matchId === matchId) await tx.delete('pinnedSessions', match.modalityId);
    return record;
  }
}

function emptyStatistics(sealedAt: string | null): StatisticsProjection {
  return {
    id: STATISTICS_ID,
    schemaVersion: 1,
    legacyBaseline: null,
    byModality: emptyCounters(),
    sealedAt
  };
}
