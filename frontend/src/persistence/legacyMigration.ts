import type { StoreTx } from './backend';
import { contentHash, toJson } from './jsonValue';
import {
  isLegacyVariant,
  resolveLegacyModality,
  type LegacyVariant,
  type ModalityId
} from './modality';
import { STATISTICS_ID } from './schema';
import type {
  ActiveSession,
  LegacyBaseline,
  MatchIdentity,
  MigrationLedgerEntry,
  ModalityCounters,
  PersistedConfig,
  PinnedSession,
  StatisticsProjection
} from './types';

export interface LegacySlot {
  config?: {
    gameVariant?: string;
    rulesPresetId?: string;
    playerNames?: string[];
    aiDifficulty?: string;
    playDirection?: string;
    multiplayerEnabled?: boolean;
  };
  state?: unknown;
  savedAt?: number;
  pinnedAt?: number;
}

export interface LegacyQuarantine {
  key: string;
  reason: string;
  raw: string;
}

export interface LegacyBundle {
  sessions?: Partial<Record<string, LegacySlot | undefined>>;
  pins?: Partial<Record<string, LegacySlot | undefined>>;
  stats?: unknown;
  history?: unknown;
  preferences?: unknown;
  /** Invalid raw records. They are copied into the ledger and do not block the rest. */
  quarantine?: LegacyQuarantine[];
  cardIntelligence?: unknown;
}

export interface MigrationReport {
  imported: Array<{ sourceId: string; modalityId: ModalityId; matchId: string }>;
  ambiguous: Array<{ sourceId: string; reason: string }>;
  conflicts: Array<{
    sourceId: string;
    modalityId: ModalityId | null;
    keptMatchId: string | null;
    relatedMatchId?: string | null;
    reason?: string;
  }>;
  skippedClosed: Array<{ sourceId: string; matchId: string }>;
  statsSealed: boolean;
}

export function emptyCounter(): ModalityCounters {
  return { completed: 0, wins: 0, losses: 0, abandoned: 0, sharedWins: 0 };
}

export function emptyCounters(): Record<ModalityId, ModalityCounters> {
  return {
    sueca: emptyCounter(),
    hearts: emptyCounter(),
    'spades-normal': emptyCounter(),
    'spades-nil': emptyCounter(),
    'king-normal': emptyCounter(),
    'king-synthetic': emptyCounter()
  };
}

/** Fills counters written before losses and shared wins were stored. */
export function countersOf(value: Partial<ModalityCounters> | undefined): ModalityCounters {
  return {
    completed: value?.completed ?? 0,
    wins: value?.wins ?? 0,
    losses: value?.losses ?? 0,
    abandoned: value?.abandoned ?? 0,
    sharedWins: value?.sharedWins ?? 0
  };
}

/**
 * Identity of a legacy snapshot. Timestamps, labels, names and the score
 * alone are not an identity: the whole stored state has to match.
 */
function slotHash(slot: LegacySlot): string {
  return contentHash({
    gameVariant: slot.config?.gameVariant ?? null,
    rulesPresetId: slot.config?.rulesPresetId ?? null,
    state: slot.state ?? null
  });
}

function sameSnapshot(left: LegacySlot, right: LegacySlot): boolean {
  return slotHash(left) === slotHash(right);
}

function readBaseline(stats: unknown): LegacyBaseline | null {
  if (!stats || typeof stats !== 'object') return null;
  const raw = stats as Record<string, unknown>;
  if (typeof raw.gamesPlayed !== 'number' || typeof raw.wins !== 'number') return null;
  const byVariant = (raw.byVariant ?? {}) as Record<string, { played?: number; wins?: number }>;
  const variant = (key: 'sueca' | 'hearts' | 'spades' | 'king') => {
    const entry = byVariant[key];
    return {
      played: typeof entry?.played === 'number' ? entry.played : 0,
      wins: typeof entry?.wins === 'number' ? entry.wins : 0
    };
  };
  return {
    gamesPlayed: raw.gamesPlayed,
    wins: raw.wins,
    byVariant: {
      sueca: variant('sueca'),
      hearts: variant('hearts'),
      spades: variant('spades'),
      king: variant('king')
    }
  };
}

function persistedConfig(slot: LegacySlot): PersistedConfig {
  return {
    gameVariant: slot.config?.gameVariant ?? '',
    rulesPresetId: slot.config?.rulesPresetId,
    playerNames: slot.config?.playerNames,
    aiDifficulty: slot.config?.aiDifficulty,
    playDirection: slot.config?.playDirection,
    multiplayerEnabled: slot.config?.multiplayerEnabled
  };
}

export async function migrateLegacyBundle(
  tx: StoreTx,
  bundle: LegacyBundle,
  nowMs: number
): Promise<MigrationReport> {
  const report: MigrationReport = {
    imported: [],
    ambiguous: [],
    conflicts: [],
    skippedClosed: [],
    statsSealed: false
  };
  const importedAt = new Date(nowMs).toISOString();
  for (const item of bundle.quarantine ?? []) {
    const sourceId = `raw:${item.key}`;
    const hash = contentHash(item.raw);
    const prior = await tx.get<MigrationLedgerEntry>('migrationLedger', sourceId);
    if (prior?.contentHash === hash) continue;
    const entry: MigrationLedgerEntry = {
      sourceId,
      sourceKey: 'raw',
      legacyVariant: item.key,
      sourceSavedAt: null,
      contentHash: hash,
      status: 'ambiguous',
      reason: item.reason,
      modalityId: null,
      assignedMatchId: null,
      preservedSnapshot: item.raw,
      importedAt
    };
    await tx.put('migrationLedger', entry as unknown as Record<string, unknown>);
  }
  const activeByModality = new Map<ModalityId, string>();

  for (const variant of Object.keys(bundle.sessions ?? {})) {
    const slot = bundle.sessions?.[variant];
    if (!slot) continue;
    const outcome = await importSlot(tx, {
      kind: 'active',
      variant,
      slot,
      importedAt,
      nowMs,
      activeByModality,
      sibling: undefined
    });
    pushOutcome(report, outcome);
  }

  for (const variant of Object.keys(bundle.pins ?? {})) {
    const slot = bundle.pins?.[variant];
    if (!slot) continue;
    const activeSlot = isLegacyVariant(variant) ? bundle.sessions?.[variant] : undefined;
    const outcome = await importSlot(tx, {
      kind: 'pin',
      variant,
      slot,
      importedAt,
      nowMs,
      activeByModality,
      sibling: activeSlot && sameSnapshot(slot, activeSlot) ? activeSlot : undefined
    });
    pushOutcome(report, outcome);
  }

  const existing = await tx.get<StatisticsProjection>('statistics', STATISTICS_ID);
  if (!existing?.legacyBaseline) {
    const baseline = readBaseline(bundle.stats);
    if (baseline) {
      const stats: StatisticsProjection = {
        id: STATISTICS_ID,
        schemaVersion: 1,
        legacyBaseline: baseline,
        byModality: existing?.byModality ?? emptyCounters(),
        sealedAt: importedAt
      };
      await tx.put('statistics', stats as unknown as Record<string, unknown>);
      report.statsSealed = true;
    }
  }

  return report;
}

interface ImportContext {
  kind: 'active' | 'pin';
  variant: string;
  slot: LegacySlot;
  importedAt: string;
  nowMs: number;
  activeByModality: Map<ModalityId, string>;
  sibling: LegacySlot | undefined;
}

type ImportOutcome =
  | { kind: 'imported'; sourceId: string; modalityId: ModalityId; matchId: string }
  | { kind: 'ambiguous'; sourceId: string; reason: string }
  | {
      kind: 'conflict';
      sourceId: string;
      modalityId: ModalityId | null;
      keptMatchId: string | null;
      relatedMatchId?: string | null;
      reason?: string;
    }
  | { kind: 'skipped'; sourceId: string; matchId: string }
  | { kind: 'noop' };

function pushOutcome(report: MigrationReport, outcome: ImportOutcome): void {
  if (outcome.kind === 'imported') {
    report.imported.push(outcome);
  } else if (outcome.kind === 'ambiguous') {
    report.ambiguous.push({ sourceId: outcome.sourceId, reason: outcome.reason });
  } else if (outcome.kind === 'conflict') {
    report.conflicts.push(outcome);
  } else if (outcome.kind === 'skipped') {
    report.skippedClosed.push({ sourceId: outcome.sourceId, matchId: outcome.matchId });
  }
}

async function importSlot(tx: StoreTx, ctx: ImportContext): Promise<ImportOutcome> {
  const sourceId = `${ctx.kind}:${ctx.variant}`;
  const hash = slotHash(ctx.slot);
  const savedAt = typeof ctx.slot.savedAt === 'number' ? ctx.slot.savedAt : null;
  const prior = await tx.get<MigrationLedgerEntry>('migrationLedger', sourceId);

  if (prior?.assignedMatchId && (prior.status === 'imported' || prior.status === 'conflict')) {
    if (prior.contentHash === hash) return { kind: 'noop' };
    const match = await tx.get<MatchIdentity>('matches', prior.assignedMatchId);
    if (match && match.lifecycleStatus !== 'active') {
      return { kind: 'skipped', sourceId, matchId: prior.assignedMatchId };
    }
    return {
      kind: 'conflict',
      sourceId,
      modalityId: prior.modalityId,
      keptMatchId: prior.assignedMatchId,
      relatedMatchId: prior.relatedMatchId ?? null
    };
  }
  if (prior?.status === 'ambiguous' && prior.contentHash === hash) {
    return { kind: 'ambiguous', sourceId, reason: prior.reason ?? 'ambiguous' };
  }

  if (!isLegacyVariant(ctx.variant)) {
    await writeLedger(
      tx,
      remember(ledger(sourceId, ctx, hash, savedAt, 'ambiguous', 'unknown-variant', null, null), ctx.slot)
    );
    return { kind: 'ambiguous', sourceId, reason: 'unknown-variant' };
  }

  if (!isRecord(ctx.slot.state)) {
    await writeLedger(
      tx,
      remember(ledger(sourceId, ctx, hash, savedAt, 'ambiguous', 'incomplete-snapshot', null, null), ctx.slot)
    );
    return { kind: 'ambiguous', sourceId, reason: 'incomplete-snapshot' };
  }

  const resolved = resolveLegacyModality(ctx.slot.config?.gameVariant, ctx.slot.config?.rulesPresetId);
  if (!resolved.ok) {
    await writeLedger(
      tx,
      remember(ledger(sourceId, ctx, hash, savedAt, 'ambiguous', resolved.reason, null, null), ctx.slot)
    );
    return { kind: 'ambiguous', sourceId, reason: resolved.reason };
  }

  const issue = regulatoryIssue(ctx.slot.state);
  if (issue) {
    await writeLedger(tx, remember(ledger(sourceId, ctx, hash, savedAt, 'ambiguous', issue, null, null), ctx.slot));
    return { kind: 'ambiguous', sourceId, reason: issue };
  }

  const modalityId = resolved.modalityId;
  let matchId = prior?.assignedMatchId ?? null;

  const activeMatchId = ctx.activeByModality.get(modalityId) ?? null;
  if (ctx.kind === 'pin' && ctx.sibling) {
    matchId = activeMatchId ?? matchId;
    if (!matchId) {
      const activeLedger = await tx.get<MigrationLedgerEntry>('migrationLedger', `active:${ctx.variant}`);
      if (activeLedger?.assignedMatchId) matchId = activeLedger.assignedMatchId;
    }
  }
  const ambiguousWith = ctx.kind === 'pin' && !ctx.sibling ? activeMatchId : null;
  if (ambiguousWith && matchId === ambiguousWith) matchId = null;

  const occupied = await tx.get<ActiveSession>('activeSessions', modalityId);
  const occupiedPin = await tx.get<PinnedSession>('pinnedSessions', modalityId);

  if (ctx.kind === 'active' && occupied && occupied.matchId !== matchId) {
    await writeLedger(
      tx,
      remember(ledger(sourceId, ctx, hash, savedAt, 'conflict', 'slot-occupied', modalityId, null), ctx.slot)
    );
    return { kind: 'conflict', sourceId, modalityId, keptMatchId: occupied.matchId, reason: 'slot-occupied' };
  }
  if (ctx.kind === 'pin' && occupiedPin && occupiedPin.matchId !== matchId && !ctx.sibling) {
    await writeLedger(
      tx,
      remember(ledger(sourceId, ctx, hash, savedAt, 'conflict', 'pin-occupied', modalityId, null), ctx.slot)
    );
    return { kind: 'conflict', sourceId, modalityId, keptMatchId: occupiedPin.matchId, reason: 'pin-occupied' };
  }

  if (!matchId) matchId = crypto.randomUUID();
  const createdAt = new Date(ctx.nowMs).toISOString();
  const existingMatch = await tx.get<MatchIdentity>('matches', matchId);
  if (!existingMatch) {
    const match: MatchIdentity = {
      matchId,
      modalityId,
      schemaVersion: 1,
      revision: 1,
      createdAt,
      updatedAt: createdAt,
      lifecycleStatus: 'active',
      highWaterRevision: 1
    };
    await tx.put('matches', match as unknown as Record<string, unknown>);
  }

  if (ctx.kind === 'active') {
    const session: ActiveSession = {
      modalityId,
      matchId,
      revision: existingMatch?.revision ?? 1,
      config: toJson(persistedConfig(ctx.slot)),
      state: toJson(ctx.slot.state),
      phaseTimer: null,
      updatedAt: createdAt
    };
    await tx.put('activeSessions', session as unknown as Record<string, unknown>);
    ctx.activeByModality.set(modalityId, matchId);
  } else {
    const pinned: PinnedSession = {
      modalityId,
      matchId,
      pinnedRevision: existingMatch?.revision ?? 1,
      config: toJson(persistedConfig(ctx.slot)),
      state: toJson(ctx.slot.state),
      phaseTimer: null,
      pinnedAt: createdAt
    };
    await tx.put('pinnedSessions', pinned as unknown as Record<string, unknown>);
  }

  if (ambiguousWith) {
    await writeLedger(
      tx,
      ledger(sourceId, ctx, hash, savedAt, 'conflict', 'pin-association-ambiguous', modalityId, matchId, ambiguousWith)
    );
    return {
      kind: 'conflict',
      sourceId,
      modalityId,
      keptMatchId: matchId,
      relatedMatchId: ambiguousWith,
      reason: 'pin-association-ambiguous'
    };
  }

  await writeLedger(tx, ledger(sourceId, ctx, hash, savedAt, 'imported', undefined, modalityId, matchId));
  return { kind: 'imported', sourceId, modalityId, matchId };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function regulatoryIssue(state: Record<string, unknown>): string | null {
  if ('isGameOver' in state && typeof state.isGameOver !== 'boolean') return 'invalid-regulatory-state';
  if ('round' in state && typeof state.round !== 'number') return 'invalid-regulatory-state';
  if ('currentPlayerIndex' in state && typeof state.currentPlayerIndex !== 'number') {
    return 'invalid-regulatory-state';
  }
  return null;
}

function remember(entry: MigrationLedgerEntry, slot: LegacySlot): MigrationLedgerEntry {
  return { ...entry, preservedSnapshot: toJson(slot) };
}

function ledger(
  sourceId: string,
  ctx: ImportContext,
  hash: string,
  savedAt: number | null,
  status: MigrationLedgerEntry['status'],
  reason: string | undefined,
  modalityId: ModalityId | null,
  assignedMatchId: string | null,
  relatedMatchId?: string | null
): MigrationLedgerEntry {
  return {
    sourceId,
    sourceKey: ctx.kind,
    legacyVariant: ctx.variant,
    sourceSavedAt: savedAt,
    contentHash: hash,
    status,
    ...(reason ? { reason } : {}),
    modalityId,
    assignedMatchId,
    ...(relatedMatchId ? { relatedMatchId } : {}),
    importedAt: ctx.importedAt
  };
}

async function writeLedger(tx: StoreTx, entry: MigrationLedgerEntry): Promise<void> {
  await tx.put('migrationLedger', entry as unknown as Record<string, unknown>);
}
