import type { LifecycleStatus } from './types';

/**
 * A — active and not finished.
 * B — finished, and a legacy result record already names this matchId.
 * C — finished, with no evidence that the legacy result was written.
 * D — abandoned.
 * A missing matchId in the legacy history is not evidence. Do not infer B.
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
