import {
  AmbiguousOriginError,
  ExclusiveLifecycleError,
  NotWriterError,
  PersistenceQuotaError,
  PersistenceUnavailableError,
  ReplacementNotConfirmedError,
  StaleRevisionError,
  StaleWriterError
} from './errors';
import type { PersistenceGateway } from './gateway';
import { contentHash, toJson } from './jsonValue';
import {
  presetForModality,
  resolveLegacyModality,
  variantForModality,
  type ModalityId
} from './modality';
import { neutralizeHeartsDeadline, phaseTimerFromState } from './phaseTimer';
import type { CompletionInput } from './completionPayload';
import { reconcileTerminalSlot, type ReconcileResult } from './terminalReconcile';
import { snapshotIsTerminal } from './terminalClass';
import { openIndexedDbPersistence } from './index';
import type { ActiveSession, PersistedConfig, PhaseTimer } from './types';
import type { SessionClass } from './terminalClass';

export type PersistenceFailureKind =
  | 'quota'
  | 'aborted'
  | 'unavailable'
  | 'writer-lost'
  | 'revision-conflict';

export interface SoloMatchConfig {
  gameVariant: string;
  rulesPresetId?: string;
  playerNames?: string[];
  aiDifficulty?: string;
  playDirection?: string;
}

export type OpenMatchResult =
  | { status: 'opened'; matchId: string; revision: number; modalityId: ModalityId }
  | { status: 'needs-confirmation'; modalityId: ModalityId; existingMatchId: string }
  | { status: 'ambiguous'; matchId: string }
  | { status: 'unmapped'; reason: string }
  | { status: 'writer-lost' }
  | { status: 'terminal-held'; matchId: string; modalityId: ModalityId }
  | { status: 'failed'; kind: PersistenceFailureKind };

export type ResumeResult =
  | {
      status: 'ready';
      matchId: string;
      revision: number;
      modalityId: ModalityId;
      state: unknown;
      config: PersistedConfig;
      phaseTimer: PhaseTimer | null;
    }
  | { status: 'needs-confirmation'; modalityId: ModalityId; existingMatchId: string }
  | { status: 'terminal'; matchId: string; terminalClass: Extract<SessionClass, 'B' | 'C'> }
  | { status: 'abandoned'; matchId: string }
  | { status: 'ambiguous'; matchId: string }
  | { status: 'invalid'; matchId: string }
  | { status: 'missing' }
  | { status: 'writer-lost' }
  | { status: 'failed'; kind: PersistenceFailureKind };

export function classifyPersistenceFailure(error: unknown): PersistenceFailureKind {
  if (error instanceof PersistenceQuotaError) return 'quota';
  if (error instanceof StaleWriterError || error instanceof NotWriterError) return 'writer-lost';
  if (error instanceof StaleRevisionError) return 'revision-conflict';
  if (error instanceof PersistenceUnavailableError) return 'unavailable';
  return 'aborted';
}

function terminalSnapshot(state: unknown): boolean {
  return snapshotIsTerminal(state);
}

function validSnapshot(state: unknown): boolean {
  if (!state || typeof state !== 'object') return false;
  return Array.isArray((state as { players?: unknown }).players);
}

function devQuotaFault(): boolean {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return false;
  const flag = new URLSearchParams(window.location.search).get('suecaoPersistenceFault');
  if (flag !== 'quota') return false;
  const key = 'suecao-dev-fault-used';
  if (window.sessionStorage.getItem(key) === '1') return false;
  window.sessionStorage.setItem(key, '1');
  return true;
}

function persistedConfig(modalityId: ModalityId, config: SoloMatchConfig): PersistedConfig {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    playerNames: config.playerNames,
    aiDifficulty: config.aiDifficulty,
    playDirection: config.playDirection,
    multiplayerEnabled: false
  };
}

/**
 * One writer and one ordered save chain for a solo match.
 * Identity is created inside the first committed snapshot.
 * A failed save keeps that snapshot for a later retry and does not replay a move.
 * Game over of an integrated match is one transactional completion.
 * The matchId is the result identity. A repeated finish does not count again.
 */
export class MatchPersistenceCoordinator {
  private listener: ((kind: PersistenceFailureKind | null) => void) | null = null;
  private matchId: string | null = null;
  private modalityId: ModalityId | null = null;
  private confirmedRevision = 0;
  private generation = 0;
  private hold: PersistenceFailureKind | null = null;
  private pending: unknown = null;
  private pendingFinish: {
    matchId: string;
    expectedRevision: number;
    state: unknown;
    result: CompletionInput;
  } | null = null;
  private closedOut = false;
  private queuedFingerprint = '';
  private heldPhaseTimer: PhaseTimer | null = null;
  private tail: Promise<void> = Promise.resolve();
  /** Test seam. The next commit waits here, then re-checks the generation. */
  commitWait: (() => Promise<void>) | null = null;
  acceptedWrites = 0;
  lastCommitMs = 0;

  constructor(readonly gateway: PersistenceGateway) {}

  setListener(listener: (kind: PersistenceFailureKind | null) => void): void {
    this.listener = listener;
  }

  get revision(): number {
    return this.confirmedRevision;
  }

  get activeMatchId(): string | null {
    return this.matchId;
  }

  get activeModalityId(): ModalityId | null {
    return this.modalityId;
  }

  get failure(): PersistenceFailureKind | null {
    return this.hold;
  }

  get phaseTimer(): PhaseTimer | null {
    return this.heldPhaseTimer;
  }

  async blocksPlay(matchId: string): Promise<boolean> {
    const rows = await this.gateway.listMigrationLedger();
    return rows.some(
      (row) => row.assignedMatchId === matchId && row.reason === 'pin-association-ambiguous'
    );
  }

  async openMatch(input: {
    config: SoloMatchConfig;
    state: unknown;
    confirmReplace?: boolean;
    legacyRecords?: { id: string }[];
  }): Promise<OpenMatchResult> {
    this.generation += 1;
    await this.tail;
    this.matchId = null;
    this.modalityId = null;
    this.pending = null;
    this.pendingFinish = null;
    this.closedOut = false;
    this.hold = null;
    const resolved = resolveLegacyModality(input.config.gameVariant, input.config.rulesPresetId);
    if (!resolved.ok) return { status: 'unmapped', reason: resolved.reason };
    const modalityId = resolved.modalityId;
    try {
      let existing = await this.gateway.readActive(modalityId);
      if (existing && (await this.blocksPlay(existing.matchId))) {
        return { status: 'ambiguous', matchId: existing.matchId };
      }
      const replacing =
        Boolean(existing) &&
        input.confirmReplace === true &&
        !terminalSnapshot(existing?.state);
      if (existing && !replacing && !terminalSnapshot(existing.state)) {
        return {
          status: 'needs-confirmation',
          modalityId,
          existingMatchId: existing.matchId
        };
      }
      if (!replacing) {
        const claim = await this.gateway.acquireWriter();
        if (claim.role !== 'writer') {
          this.hold = 'writer-lost';
          this.listener?.('writer-lost');
          return { status: 'writer-lost' };
        }
      }
      if (existing && terminalSnapshot(existing.state)) {
        try {
          await reconcileTerminalSlot(this.gateway, modalityId, input.legacyRecords ?? []);
        } catch (error) {
          return { status: 'failed', kind: classifyPersistenceFailure(error) };
        }
        existing = await this.gateway.readActive(modalityId);
        if (existing && terminalSnapshot(existing.state)) {
          return { status: 'terminal-held', matchId: existing.matchId, modalityId };
        }
        if (existing && !input.confirmReplace) {
          return {
            status: 'needs-confirmation',
            modalityId,
            existingMatchId: existing.matchId
          };
        }
      }
      const session = await this.gateway.beginMatch({
        modalityId,
        config: persistedConfig(modalityId, input.config),
        state: input.state,
        phaseTimer: phaseTimerFromState(input.state, Date.now()),
        confirmReplace: Boolean(existing && input.confirmReplace),
        takeover: replacing
      });
      this.matchId = session.matchId;
      this.modalityId = modalityId;
      this.confirmedRevision = session.revision;
      this.queuedFingerprint = contentHash(toJson(input.state));
      this.heldPhaseTimer = session.phaseTimer;
      this.acceptedWrites += 1;
      return {
        status: 'opened',
        matchId: session.matchId,
        revision: session.revision,
        modalityId
      };
    } catch (error) {
      if (error instanceof ReplacementNotConfirmedError) {
        return {
          status: 'needs-confirmation',
          modalityId,
          existingMatchId: ''
        };
      }
      if (error instanceof AmbiguousOriginError) {
        return { status: 'ambiguous', matchId: '' };
      }
      const kind = classifyPersistenceFailure(error);
      this.hold = kind;
      this.listener?.(kind);
      return { status: 'failed', kind };
    }
  }

  /**
   * Records the engine result once. Confirmation is the resolved transaction.
   * A lost epoch, a stale revision or an aborted write keeps the pending result.
   */
  finish(state: unknown, result: CompletionInput): Promise<'completed' | 'already' | 'failed'> {
    if (!this.matchId || !this.modalityId || this.closedOut) return Promise.resolve('failed');
    const generation = this.generation;
    const matchId = this.matchId;
    const expectedRevision = this.confirmedRevision;
    this.pendingFinish = { matchId, expectedRevision, state, result };
    const job = this.tail.then(() => this.writeFinish(generation, matchId));
    this.tail = job.then(
      () => undefined,
      () => undefined
    );
    return job;
  }

  abandon(reason: 'explicit' | 'new-match' = 'explicit'): Promise<'abandoned' | 'already' | 'failed'> {
    if (!this.matchId || this.closedOut) return Promise.resolve('failed');
    const generation = this.generation;
    const matchId = this.matchId;
    const job = this.tail.then(async (): Promise<'abandoned' | 'already' | 'failed'> => {
      if (generation !== this.generation || matchId !== this.matchId) return 'failed';
      try {
        const prior = await this.gateway.readAbandon(matchId);
        await this.gateway.abandonMatch(matchId, reason);
        if (generation !== this.generation || matchId !== this.matchId) return 'failed';
        this.closedOut = true;
        this.pendingFinish = null;
        this.hold = null;
        this.listener?.(null);
        return prior ? 'already' : 'abandoned';
      } catch (error) {
        if (generation !== this.generation || matchId !== this.matchId) return 'failed';
        const kind = classifyPersistenceFailure(error);
        this.hold = kind;
        this.listener?.(kind);
        return 'failed';
      }
    });
    this.tail = job.then(
      () => undefined,
      () => undefined
    );
    return job;
  }

  reconcileHeld(modalityId: ModalityId, records: { id: string }[] = []): Promise<ReconcileResult> {
    return reconcileTerminalSlot(this.gateway, modalityId, records);
  }

  noteBoundary(state: unknown): Promise<void> {
    if (!this.matchId || !this.modalityId || this.hold || this.closedOut) return Promise.resolve();
    const snapshot = toJson(state);
    const fingerprint = contentHash(snapshot);
    if (fingerprint === this.queuedFingerprint) return Promise.resolve();
    this.queuedFingerprint = fingerprint;
    const generation = this.generation;
    const matchId = this.matchId;
    const modalityId = this.modalityId;
    const job = this.tail.then(() => this.persist(generation, matchId, modalityId, snapshot));
    this.tail = job.then(
      () => undefined,
      () => undefined
    );
    return job;
  }

  async retry(): Promise<boolean> {
    const job = this.tail.then(() => this.retryPending());
    this.tail = job.then(
      () => undefined,
      () => undefined
    );
    return job;
  }

  async resumeActive(modalityId: ModalityId): Promise<ResumeResult> {
    this.generation += 1;
    await this.tail;
    this.hold = null;
    this.pending = null;
    this.pendingFinish = null;
    this.closedOut = false;
    try {
      const active = await this.gateway.takeOverActive(modalityId);
      if (!active) return { status: 'missing' };
      return await this.attachActive(modalityId, active);
    } catch (error) {
      const kind = classifyPersistenceFailure(error);
      this.hold = kind;
      this.listener?.(kind);
      return { status: 'failed', kind };
    }
  }

  async resumePin(modalityId: ModalityId, confirmReplace = false): Promise<ResumeResult> {
    this.generation += 1;
    await this.tail;
    this.hold = null;
    this.pending = null;
    this.pendingFinish = null;
    this.closedOut = false;
    try {
      const pin = await this.gateway.readPin(modalityId);
      if (!pin) return { status: 'missing' };
      const match = await this.gateway.readMatch(pin.matchId);
      if (
        !match ||
        match.schemaVersion !== 1 ||
        match.modalityId !== modalityId ||
        !validSnapshot(pin.state)
      ) {
        return { status: 'invalid', matchId: pin.matchId };
      }
      if (await this.blocksPlay(pin.matchId)) {
        return { status: 'ambiguous', matchId: pin.matchId };
      }
      if (match.lifecycleStatus === 'abandoned') {
        return { status: 'abandoned', matchId: pin.matchId };
      }
      if (match.lifecycleStatus !== 'active' || terminalSnapshot(pin.state)) {
        return { status: 'terminal', matchId: pin.matchId, terminalClass: 'C' };
      }
      if (!confirmReplace) {
        const active = await this.gateway.readActive(modalityId);
        return {
          status: 'needs-confirmation',
          modalityId,
          existingMatchId: active?.matchId ?? pin.matchId
        };
      }
      await this.gateway.takeOverActive(modalityId);
      const restored = await this.gateway.restorePin(modalityId, true);
      return await this.attachActive(modalityId, restored);
    } catch (error) {
      if (error instanceof ReplacementNotConfirmedError) {
        return { status: 'needs-confirmation', modalityId, existingMatchId: '' };
      }
      if (error instanceof ExclusiveLifecycleError) {
        return { status: 'terminal', matchId: '', terminalClass: 'C' };
      }
      const kind = classifyPersistenceFailure(error);
      this.hold = kind;
      this.listener?.(kind);
      return { status: 'failed', kind };
    }
  }

  async pin(state?: unknown): Promise<'pinned' | 'ambiguous' | 'idle' | 'failed'> {
    if (!this.modalityId || !this.matchId) return 'idle';
    if (this.hold) return 'failed';
    if (state !== undefined) {
      await this.noteBoundary(state);
      await this.tail;
    }
    if (this.hold || !this.modalityId || !this.matchId) return 'failed';
    const existing = await this.gateway.readPin(this.modalityId);
    if (existing && (await this.blocksPlay(existing.matchId))) return 'ambiguous';
    try {
      await this.gateway.pin(this.modalityId);
      return 'pinned';
    } catch (error) {
      const kind = classifyPersistenceFailure(error);
      if (kind === 'writer-lost' || kind === 'quota' || kind === 'unavailable') {
        this.hold = kind;
        this.listener?.(kind);
      }
      return 'failed';
    }
  }

  async readSnapshot(): Promise<unknown> {
    if (!this.modalityId) return null;
    const active = await this.gateway.readActive(this.modalityId);
    return active?.state ?? null;
  }

  private phaseTimerFor(snapshot: unknown): PhaseTimer | null {
    return phaseTimerFromState(snapshot, Date.now()) ?? this.heldPhaseTimer;
  }

  private async attachActive(
    modalityId: ModalityId,
    active: ActiveSession
  ): Promise<ResumeResult> {
    const match = await this.gateway.readMatch(active.matchId);
    if (
      !match ||
      match.schemaVersion !== 1 ||
      match.modalityId !== modalityId ||
      active.modalityId !== modalityId ||
      !validSnapshot(active.state)
    ) {
      return { status: 'invalid', matchId: active.matchId };
    }
    if (match.lifecycleStatus === 'abandoned') {
      return { status: 'abandoned', matchId: active.matchId };
    }
    if (terminalSnapshot(active.state) || match.lifecycleStatus === 'completed') {
      return { status: 'terminal', matchId: active.matchId, terminalClass: 'C' };
    }
    if (await this.blocksPlay(active.matchId)) {
      return { status: 'ambiguous', matchId: active.matchId };
    }
    this.matchId = active.matchId;
    this.modalityId = modalityId;
    this.confirmedRevision = active.revision;
    this.queuedFingerprint = contentHash(toJson(active.state));
    this.heldPhaseTimer = phaseTimerFromState(active.state, Date.now()) ?? active.phaseTimer;
    return {
      status: 'ready',
      matchId: active.matchId,
      revision: active.revision,
      modalityId,
      state: neutralizeHeartsDeadline(active.state),
      config: active.config,
      phaseTimer: this.heldPhaseTimer
    };
  }

  private closed = false;
  private aliveTimer: ReturnType<typeof setInterval> | null = null;
  private onVisible: (() => void) | null = null;

  /**
   * Refreshes the lease while this instance is open, including pause,
   * thinking and background. A lost epoch stops the pulse and is not taken back.
   */
  keepAlive(): void {
    this.stopAlive();
    if (typeof document === 'undefined') return;
    const beat = () => {
      void this.gateway.renewLease().then((status) => {
        if (status !== 'lost' || this.closed || this.hold === 'writer-lost') return;
        this.hold = 'writer-lost';
        this.listener?.('writer-lost');
        this.stopAlive();
      });
    };
    this.aliveTimer = setInterval(beat, 5000);
    this.onVisible = () => {
      if (document.visibilityState === 'visible') beat();
    };
    document.addEventListener('visibilitychange', this.onVisible);
  }

  renewAuthority(): Promise<'held' | 'lost'> {
    return this.gateway.renewLease();
  }

  private stopAlive(): void {
    if (this.aliveTimer != null) {
      clearInterval(this.aliveTimer);
      this.aliveTimer = null;
    }
    if (this.onVisible && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisible);
      this.onVisible = null;
    }
  }

  async dispose(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    this.stopAlive();
    this.generation += 1;
    this.matchId = null;
    await this.tail;
    try {
      await this.gateway.releaseWriter();
    } catch {
      /* an expired or replaced writer has nothing to release */
    }
    this.gateway.backend.close();
  }

  private async persist(
    generation: number,
    matchId: string,
    modalityId: ModalityId,
    snapshot: unknown
  ): Promise<void> {
    if (this.commitWait) await this.commitWait();
    if (generation !== this.generation || matchId !== this.matchId || this.closedOut) return;
    if (this.hold === 'writer-lost' || this.hold === 'revision-conflict') return;
    if (this.hold) {
      this.pending = snapshot;
      return;
    }
    try {
      const started = Date.now();
      if (devQuotaFault()) throw new PersistenceQuotaError('dev fault');
      const saved = await this.gateway.commitActive({
        modalityId,
        expectedRevision: this.confirmedRevision,
        state: snapshot,
        phaseTimer: this.phaseTimerFor(snapshot)
      });
      if (generation !== this.generation || matchId !== this.matchId) return;
      this.confirmedRevision = saved.revision;
      this.heldPhaseTimer = saved.phaseTimer;
      this.pending = null;
      this.acceptedWrites += 1;
      this.lastCommitMs = Date.now() - started;
    } catch (error) {
      if (generation !== this.generation || matchId !== this.matchId) return;
      const kind = classifyPersistenceFailure(error);
      this.pending = kind === 'revision-conflict' ? null : snapshot;
      this.hold = kind;
      if (kind === 'writer-lost') this.stopAlive();
      this.listener?.(kind);
    }
  }

  private async writeFinish(
    generation: number,
    matchId: string
  ): Promise<'completed' | 'already' | 'failed'> {
    const pending = this.pendingFinish;
    if (!pending || pending.matchId !== matchId) return 'failed';
    if (generation !== this.generation) return 'failed';
    pending.expectedRevision = this.confirmedRevision;
    try {
      const outcome = await this.gateway.finishMatch({
        matchId: pending.matchId,
        expectedRevision: pending.expectedRevision,
        state: pending.state,
        result: pending.result
      });
      if (generation !== this.generation || this.matchId !== matchId) return 'failed';
      this.pendingFinish = null;
      this.closedOut = true;
      this.hold = null;
      this.listener?.(null);
      return outcome.already ? 'already' : 'completed';
    } catch (error) {
      if (generation !== this.generation || this.matchId !== matchId) return 'failed';
      const kind = classifyPersistenceFailure(error);
      this.hold = kind;
      if (kind === 'writer-lost') this.stopAlive();
      this.listener?.(kind);
      return 'failed';
    }
  }

  private async retryPending(): Promise<boolean> {
    if (this.pendingFinish && this.matchId === this.pendingFinish.matchId) {
      const outcome = await this.writeFinish(this.generation, this.pendingFinish.matchId);
      return outcome === 'completed' || outcome === 'already';
    }
    if (
      !this.hold ||
      this.hold === 'writer-lost' ||
      this.hold === 'revision-conflict' ||
      !this.pending ||
      !this.modalityId ||
      !this.matchId
    ) {
      return false;
    }
    const snapshot = this.pending;
    const generation = this.generation;
    const matchId = this.matchId;
    const modalityId = this.modalityId;
    try {
      const saved = await this.gateway.commitActive({
        modalityId,
        expectedRevision: this.confirmedRevision,
        state: snapshot,
        phaseTimer: this.phaseTimerFor(snapshot)
      });
      if (generation !== this.generation || matchId !== this.matchId) return false;
      this.confirmedRevision = saved.revision;
      this.heldPhaseTimer = saved.phaseTimer;
      this.pending = null;
      this.queuedFingerprint = contentHash(snapshot);
      this.hold = null;
      this.acceptedWrites += 1;
      this.listener?.(null);
      return true;
    } catch (error) {
      if (generation !== this.generation || matchId !== this.matchId) return false;
      const kind = classifyPersistenceFailure(error);
      this.hold = kind;
      this.listener?.(kind);
      return false;
    }
  }
}

export async function createSoloCoordinator(
  isolated: boolean,
  databaseName?: string
): Promise<MatchPersistenceCoordinator> {
  const gateway = await openIndexedDbPersistence({
    isolated,
    ...(databaseName ? { databaseName } : {})
  });
  return new MatchPersistenceCoordinator(gateway);
}
