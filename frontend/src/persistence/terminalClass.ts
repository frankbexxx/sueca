import type { LifecycleStatus } from './types';

/**
 * A — active and not finished.
 * B — finished, and a legacy result record already names this matchId.
 * C — finished, and the legacy history does not name this matchId.
 * D — abandoned.
 * A missing matchId is not proof the result was never counted. Do not infer B.
 * A result stored in the snapshot is not that proof either.
 */
export type SessionClass = 'A' | 'B' | 'C' | 'D';

export function classifyPersistedSession(input: {
  lifecycleStatus: LifecycleStatus;
  isGameOver: boolean;
  legacyResultEvidenced: boolean;
}): SessionClass {
  if (input.lifecycleStatus === 'abandoned') return 'D';
  if (input.lifecycleStatus === 'completed' || input.isGameOver) {
    return input.legacyResultEvidenced ? 'B' : 'C';
  }
  return 'A';
}

export function snapshotIsTerminal(state: unknown): boolean {
  return Boolean(
    state && typeof state === 'object' && (state as { isGameOver?: unknown }).isGameOver === true
  );
}
