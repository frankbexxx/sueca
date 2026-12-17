import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameState, GameVariant } from '../types/game';
import { useLanguage } from '../i18n/useLanguage';
import { TRICK_AUTO_CONTINUE_SECONDS } from '../constants/gameConstants';
import { loadAutoPauseTrick, saveAutoPauseTrick } from '../utils/trickAutoContinue';
import { shouldShowTrickContinueCta } from '../utils/continueFlowUi';

const LONG_PRESS_MS = 480;

interface CommonTableContinueControlProps {
  gameState: GameState;
  variant: GameVariant;
  flowOverlayActive?: boolean;
  onContinueTrick: () => void;
}

/**
 * D19-R1/R2/R3. One label, the active mode only.
 * Stored flag keeps its meaning: true is Manual, false is Auto.
 * A long press toggles and must not also advance. The browser fires
 * contextmenu after that hold; toggling there as well flips the mode back.
 */
export const CommonTableContinueControl: React.FC<CommonTableContinueControlProps> = ({
  gameState,
  variant,
  flowOverlayActive = false,
  onContinueTrick
}) => {
  const { t } = useLanguage();
  const [autoPause, setAutoPause] = useState(() => loadAutoPauseTrick());
  const [countdown, setCountdown] = useState(TRICK_AUTO_CONTINUE_SECONDS);
  const onContinueRef = useRef(onContinueTrick);
  onContinueRef.current = onContinueTrick;
  const heldRef = useRef(false);
  heldRef.current = autoPause || gameState.isPaused;
  const continueEndsAtRef = useRef<number | null>(null);
  const continuePausedAtRef = useRef<number | null>(null);
  const continueFiredRef = useRef(false);
  const continueTrickKeyRef = useRef<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const longFiredRef = useRef(false);
  const suppressClickRef = useRef(false);

  const showContinueCta = shouldShowTrickContinueCta(gameState, { flowOverlayActive });
  const trickKey = (gameState.currentTrick ?? []).map((card) => card.id).join('|');

  useEffect(() => {
    const trickChanged =
      continueTrickKeyRef.current != null && continueTrickKeyRef.current !== trickKey;
    continueTrickKeyRef.current = trickKey;
    if (!showContinueCta) {
      continueEndsAtRef.current = null;
      continuePausedAtRef.current = null;
      continueFiredRef.current = false;
      setCountdown(TRICK_AUTO_CONTINUE_SECONDS);
      return;
    }
    if (trickChanged) {
      continueEndsAtRef.current = null;
      continuePausedAtRef.current = null;
      continueFiredRef.current = false;
    }
    const now = Date.now();
    const held = autoPause || gameState.isPaused;
    if (held) {
      if (continueEndsAtRef.current != null && continuePausedAtRef.current == null) {
        continuePausedAtRef.current = now;
      }
      return;
    }
    if (continuePausedAtRef.current != null && continueEndsAtRef.current != null) {
      continueEndsAtRef.current += now - continuePausedAtRef.current;
      continuePausedAtRef.current = null;
    }
    if (continueEndsAtRef.current == null) {
      continueEndsAtRef.current = now + TRICK_AUTO_CONTINUE_SECONDS * 1000;
    }
    const tick = () => {
      if (heldRef.current) return;
      const ends = continueEndsAtRef.current;
      if (ends == null || continueFiredRef.current) return;
      const leftMs = ends - Date.now();
      if (leftMs <= 0) {
        continueFiredRef.current = true;
        continueEndsAtRef.current = null;
        setCountdown(0);
        onContinueRef.current();
        return;
      }
      setCountdown(Math.ceil(leftMs / 1000));
    };
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [showContinueCta, autoPause, variant, trickKey, gameState.isPaused]);

  const clearHold = () => {
    if (holdTimerRef.current != null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const releasePointer = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* already released */
    }
  };

  const toggleMode = useCallback(() => {
    setAutoPause((prev) => {
      const next = !prev;
      saveAutoPauseTrick(next);
      return next;
    });
  }, []);

  const advanceOnce = () => {
    if (continueFiredRef.current || gameState.isPaused || !showContinueCta) return;
    continueFiredRef.current = true;
    continueEndsAtRef.current = null;
    continuePausedAtRef.current = null;
    onContinueRef.current();
  };

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    longFiredRef.current = false;
    clearHold();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* jsdom and a lost pointer */
    }
    holdTimerRef.current = window.setTimeout(() => {
      longFiredRef.current = true;
      holdTimerRef.current = null;
      toggleMode();
    }, LONG_PRESS_MS);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    clearHold();
    releasePointer(event);
    suppressClickRef.current = true;
    if (longFiredRef.current) {
      longFiredRef.current = false;
      return;
    }
    advanceOnce();
  };

  const onPointerCancel = (event: React.PointerEvent<HTMLButtonElement>) => {
    clearHold();
    releasePointer(event);
    if (longFiredRef.current) {
      suppressClickRef.current = true;
      return;
    }
    longFiredRef.current = false;
  };

  const onClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    advanceOnce();
  };

  const manual = autoPause;
  const label = manual ? t.gameBoard.continue : showContinueCta ? `Auto ${countdown}` : 'Auto';
  const visual = gameState.isPaused
    ? 'paused'
    : !showContinueCta
      ? 'idle'
      : manual
        ? 'ready'
        : 'counting';

  return (
    <div className="ct-continue-wrap">
      <button
        type="button"
        className="ct-continue"
        data-testid="continue-auto-control"
        data-mode={manual ? 'manual' : 'auto'}
        data-visual={visual}
        aria-label={label}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClick={onClick}
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
      >
        {label}
      </button>
    </div>
  );
};
