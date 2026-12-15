import { authorValidationRequested, AUTHOR_VALIDATION_DB } from './authorValidation';
import type { LocalStats } from '../services/gameSessionStorage';
import { blankLocalStats, loadLocalStats } from '../services/gameSessionStorage';
import { loadMatchHistory, type MatchHistoryRecord } from '../services/matchHistoryStorage';
import type { GameVariant } from '../types/game';
import type { PersistenceGateway } from './gateway';
import { openIndexedDbPersistence } from './index';
import { countersOf } from './legacyMigration';
import { MODALITY_IDS, variantForModality } from './modality';
import { indexedDbPresent } from './soloSessionAuthority';
import type { CompletionRecord, StatisticsProjection } from './types';

export interface PresentedFinished {
  id: string;
  source: 'legacy' | 'indexeddb';
  variant: GameVariant;
  finishedAt: number;
  summary: string;
}

/**
 * The later completed match between the legacy stamp and the indexed completions.
 * A start, or a stamp with no completed match, is not a last-played time.
 * The stored legacy fields stay on the source object.
 */
export function latestPresentedActivity(
  legacy: LocalStats,
  completions: CompletionRecord[] = []
): { at?: number; variant?: GameVariant } {
  let at: number | undefined;
  let variant: GameVariant | undefined;
  if (legacy.gamesPlayed > 0 && typeof legacy.lastPlayedAt === 'number') {
    at = legacy.lastPlayedAt;
    variant = legacy.lastPlayedVariant;
  }
  for (const completion of completions) {
    const time = Date.parse(completion.completedAt);
    if (!Number.isFinite(time)) continue;
    if (at == null || time > at) {
      at = time;
      variant = variantForModality(completion.modalityId);
    }
  }
  return { at, variant };
}

/**
 * Existing totals plus new transactional counters.
 * The sealed legacy baseline is not added again: the screen already shows it
 * through the preserved local statistics. Historical totals are not split.
 * The last-played line uses a completed match. Starting a match does not set it.
 */
export function presentStatistics(
  legacy: LocalStats,
  projection: StatisticsProjection | null | undefined,
  completions: CompletionRecord[] = []
): LocalStats {
  const byVariant: LocalStats['byVariant'] = {
    sueca: { ...legacy.byVariant.sueca },
    hearts: { ...legacy.byVariant.hearts },
    spades: { ...legacy.byVariant.spades },
    king: { ...legacy.byVariant.king }
  };
  let addedPlayed = 0;
  let addedWins = 0;
  if (projection) {
    for (const modalityId of MODALITY_IDS) {
      const counters = countersOf(projection.byModality[modalityId]);
      const variant = variantForModality(modalityId);
      byVariant[variant].played += counters.completed;
      byVariant[variant].wins += counters.wins;
      addedPlayed += counters.completed;
      addedWins += counters.wins;
    }
  }
  const activity = latestPresentedActivity(legacy, completions);
  const stored: LocalStats = { ...legacy };
  delete stored.lastPlayedAt;
  delete stored.lastPlayedVariant;
  return {
    ...stored,
    gamesPlayed: legacy.gamesPlayed + addedPlayed,
    wins: legacy.wins + addedWins,
    byVariant,
    ...(activity.at != null
      ? {
          lastPlayedAt: activity.at,
          ...(activity.variant != null ? { lastPlayedVariant: activity.variant } : {})
        }
      : {})
  };
}

export function mergeFinishedHistory(
  legacy: MatchHistoryRecord[],
  completions: CompletionRecord[]
): PresentedFinished[] {
  const legacyIds = new Set(legacy.map((row) => row.id));
  const rows: PresentedFinished[] = legacy.map((row) => ({
    id: row.id,
    source: 'legacy' as const,
    variant: row.gameVariant,
    finishedAt: Date.parse(row.completedAt) || 0,
    summary: row.summary
  }));
  for (const completion of completions) {
    if (legacyIds.has(completion.matchId)) continue;
    rows.push({
      id: completion.matchId,
      source: 'indexeddb',
      variant: variantForModality(completion.modalityId),
      finishedAt: Date.parse(completion.completedAt) || 0,
      summary: completion.summary
    });
  }
  rows.sort((left, right) => right.finishedAt - left.finishedAt);
  return rows;
}

/** The legacy list stays capped. New completions stay visible, and the cap is not the total. */
export function visibleFinishedHistory(
  rows: PresentedFinished[],
  legacyCap: number
): PresentedFinished[] {
  const indexed = rows.filter((row) => row.source === 'indexeddb');
  const legacy = rows.filter((row) => row.source === 'legacy').slice(0, legacyCap);
  const seen = new Set(legacy.map((row) => row.id));
  return [...indexed.filter((row) => !seen.has(row.id)), ...legacy].sort(
    (left, right) => right.finishedAt - left.finishedAt
  );
}

function presentedDatabaseName(): string | undefined {
  return authorValidationRequested() ? AUTHOR_VALIDATION_DB : undefined;
}

export function presentedLegacyStats(): LocalStats {
  return authorValidationRequested() ? blankLocalStats() : loadLocalStats();
}

export function presentedLegacyHistory(): MatchHistoryRecord[] {
  return authorValidationRequested() ? [] : loadMatchHistory();
}

export async function readProjection(gateway?: PersistenceGateway): Promise<StatisticsProjection | null> {
  if (!gateway && !indexedDbPresent()) return null;
  const databaseName = presentedDatabaseName();
  const owned =
    gateway ??
    (await openIndexedDbPersistence(databaseName ? { databaseName } : {}).catch(() => null));
  if (!owned) return null;
  try {
    return (await owned.readStatistics()) ?? null;
  } catch {
    return null;
  } finally {
    if (!gateway) owned.backend.close();
  }
}

export async function readCompletions(gateway?: PersistenceGateway): Promise<CompletionRecord[]> {
  if (!gateway && !indexedDbPresent()) return [];
  const databaseName = presentedDatabaseName();
  const owned =
    gateway ??
    (await openIndexedDbPersistence(databaseName ? { databaseName } : {}).catch(() => null));
  if (!owned) return [];
  try {
    return await owned.listCompletions();
  } catch {
    return [];
  } finally {
    if (!gateway) owned.backend.close();
  }
}

export function presentedFromStorage(
  projection: StatisticsProjection | null,
  completions: CompletionRecord[]
): { stats: LocalStats; finished: PresentedFinished[] } {
  return {
    stats: presentStatistics(presentedLegacyStats(), projection, completions),
    finished: mergeFinishedHistory(presentedLegacyHistory(), completions)
  };
}
