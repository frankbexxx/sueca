import type { PhaseTimer } from './types';

function heartsDeadline(state: unknown): number | null {
  if (!state || typeof state !== 'object') return null;
  const hearts = (state as { variantState?: { hearts?: { passExchangeUntilMs?: unknown } } })
    .variantState?.hearts;
  const until = hearts?.passExchangeUntilMs;
  return typeof until === 'number' && Number.isFinite(until) ? until : null;
}

export function phaseTimerFromState(state: unknown, now: number): PhaseTimer | null {
  const until = heartsDeadline(state);
  if (until == null) return null;
  return { kind: 'hearts-pass-exchange', remainingMs: Math.max(0, until - now) };
}

export function neutralizeHeartsDeadline<T>(state: T): T {
  if (heartsDeadline(state) == null) return state;
  const current = state as {
    variantState?: { hearts?: { passExchangeUntilMs?: number | null } };
  };
  const variantState = current.variantState;
  const hearts = variantState?.hearts;
  if (!variantState || !hearts) return state;
  return {
    ...current,
    variantState: {
      ...variantState,
      hearts: { ...hearts, passExchangeUntilMs: null }
    }
  } as T;
}

/**
 * Rearms the Hearts exchange only after the player resumes.
 * A remaining time of zero clears the expired timestamp and does not advance a phase.
 */
export function armPhaseTimer<T>(state: T, timer: PhaseTimer | null, now: number): T {
  if (!timer || timer.kind !== 'hearts-pass-exchange') return neutralizeHeartsDeadline(state);
  if (timer.remainingMs <= 0) return neutralizeHeartsDeadline(state);
  const current = state as {
    variantState?: { hearts?: { passExchangeUntilMs?: number | null } };
  };
  const variantState = current.variantState;
  const hearts = variantState?.hearts;
  if (!variantState || !hearts) return state;
  return {
    ...current,
    variantState: {
      ...variantState,
      hearts: { ...hearts, passExchangeUntilMs: now + timer.remainingMs }
    }
  } as T;
}
