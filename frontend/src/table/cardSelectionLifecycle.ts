/**
 * When a gameplay card selection must be dropped.
 * Does not decide legality and does not play cards.
 */

export interface CardSelectionSnapshot {
  readonly currentPlayerIndex: number;
  readonly localPlayerIndex: number;
  readonly isPaused: boolean;
  readonly isGameOver: boolean;
  readonly waitingForTrickEnd: boolean;
  readonly waitingForRoundStart: boolean;
  readonly waitingForRoundEnd: boolean;
  readonly waitingForGameStart: boolean;
  readonly handIds: readonly string[];
  readonly phaseKey: string;
  readonly handKey: string;
}

export function cardSelectionPhaseKey(state: {
  readonly waitingForTrickEnd?: boolean;
  readonly waitingForRoundStart?: boolean;
  readonly waitingForRoundEnd?: boolean;
  readonly waitingForGameStart?: boolean;
  readonly round?: number;
  readonly variantState?: Record<string, unknown>;
}): string {
  const variant = state.variantState ?? {};
  const king = variant.kingPt as
    | { phase?: string; festaPhase?: string; gameIndex?: number }
    | undefined;
  const hearts = variant.hearts as { waitingForPass?: boolean } | undefined;
  const spades = variant.spades as { waitingForBids?: boolean } | undefined;
  return [
    state.waitingForTrickEnd ? 1 : 0,
    state.waitingForRoundStart ? 1 : 0,
    state.waitingForRoundEnd ? 1 : 0,
    state.waitingForGameStart ? 1 : 0,
    state.round ?? 0,
    king?.phase ?? '',
    king?.festaPhase ?? '',
    king?.gameIndex ?? '',
    hearts?.waitingForPass ? 1 : 0,
    spades?.waitingForBids ? 1 : 0
  ].join(':');
}

export function cardSelectionHandKey(handIds: readonly string[]): string {
  return handIds.join(',');
}

/**
 * Returns the selection to keep. Null means clear it.
 * The first observation of a phase or hand does not count as a change.
 */
export function nextSelectionIndex(
  current: number | null,
  snapshot: CardSelectionSnapshot,
  previous: { readonly phaseKey: string | null; readonly handKey: string | null }
): number | null {
  if (current == null) return null;
  if (
    snapshot.isGameOver ||
    snapshot.isPaused ||
    snapshot.waitingForTrickEnd ||
    snapshot.waitingForRoundStart ||
    snapshot.waitingForRoundEnd ||
    snapshot.waitingForGameStart ||
    snapshot.currentPlayerIndex !== snapshot.localPlayerIndex
  ) {
    return null;
  }
  if (current < 0 || current >= snapshot.handIds.length) return null;
  if (previous.phaseKey != null && previous.phaseKey !== snapshot.phaseKey) return null;
  if (previous.handKey != null && previous.handKey !== snapshot.handKey) return null;
  return current;
}
