import { GameState } from '../types/game';

export interface ContinueFlowOverlayFlags {
  /** Hearts pass, Spades bid, King festa sheet, etc. */
  flowOverlayActive?: boolean;
}

/** Trick-end chrome is pending. Manual pause does not hide it. */
export function isTrickContinuePending(gameState: GameState): boolean {
  return (
    gameState.waitingForTrickEnd &&
    !gameState.isGameOver &&
    !gameState.waitingForRoundEnd &&
    !gameState.waitingForRoundStart &&
    !gameState.waitingForGameStart
  );
}

/**
 * Whether finishTrick may run. Manual pause blocks it.
 * Auto-pause is not `isPaused` and does not block here.
 */
export function isTrickContinueActionAllowed(gameState: GameState): boolean {
  return isTrickContinuePending(gameState) && !gameState.isPaused;
}

/**
 * Whether the primary trick Continue CTA should be shown in the board chrome.
 * Hidden under higher-priority overlays so only one primary CTA is active.
 */
export function shouldShowTrickContinueCta(
  gameState: GameState,
  overlays: ContinueFlowOverlayFlags = {}
): boolean {
  if (overlays.flowOverlayActive) return false;
  return isTrickContinuePending(gameState);
}

/** Compact auto-pause control stays available unless a blocking overlay owns the UI. */
export function shouldShowTrickContinueChrome(
  gameState: GameState,
  overlays: ContinueFlowOverlayFlags = {}
): boolean {
  if (gameState.isGameOver) return false;
  if (overlays.flowOverlayActive) return false;
  if (gameState.waitingForRoundEnd) return false;
  if (gameState.waitingForRoundStart) return false;
  if (gameState.waitingForGameStart) return false;
  return true;
}
