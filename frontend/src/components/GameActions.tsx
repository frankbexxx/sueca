import React, { useState, useEffect, useCallback, useRef, type CSSProperties } from 'react';
import { GameState, GameVariant } from '../types/game';
import { useLanguage } from '../i18n/useLanguage';
import { TRICK_AUTO_CONTINUE_SECONDS } from '../constants/gameConstants';
import { loadAutoPauseTrick, saveAutoPauseTrick } from '../utils/trickAutoContinue';
import {
  shouldShowTrickContinueChrome,
  shouldShowTrickContinueCta
} from '../utils/continueFlowUi';

interface GameActionsProps {
  gameState: GameState;
  variant: GameVariant;
  onContinueTrick: () => void;
  /** Hearts pass / Spades bid / King festa — hide board Continue chrome. */
  flowOverlayActive?: boolean;
  /** Canonical actionStatusRect placement. Absent while geometry is measuring. */
  shellStyle?: CSSProperties;
  /**
   * Common-table bottom band already occupies the controls zone.
   * When idle, do not reserve a second empty slot.
   */
  hideWhenIdle?: boolean;
}

export const GameActions: React.FC<GameActionsProps> = ({
  gameState,
  variant,
  onContinueTrick,
  flowOverlayActive = false,
  shellStyle,
  hideWhenIdle = false
}) => {
  const { t } = useLanguage();
  const [autoPause, setAutoPause] = useState(() => loadAutoPauseTrick());
  const [countdown, setCountdown] = useState(TRICK_AUTO_CONTINUE_SECONDS);
  const onContinueRef = useRef(onContinueTrick);
  onContinueRef.current = onContinueTrick;
  const continueEndsAtRef = useRef<number | null>(null);
  const continuePausedAtRef = useRef<number | null>(null);
  const continueFiredRef = useRef(false);
  const continueTrickKeyRef = useRef<string | null>(null);

  const overlays = { flowOverlayActive };
  const showChrome = shouldShowTrickContinueChrome(gameState, overlays);
  const showContinueCta = shouldShowTrickContinueCta(gameState, overlays);
  const currentTrickLength = gameState.currentTrick?.length ?? 0;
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
      const ends = continueEndsAtRef.current;
      if (ends == null || continueFiredRef.current) return;
      const leftMs = ends - Date.now();
      if (leftMs <= 0) {
        continueFiredRef.current = true;
        setCountdown(0);
        onContinueRef.current();
        return;
      }
      setCountdown(Math.ceil(leftMs / 1000));
    };
    tick();
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [showContinueCta, autoPause, variant, currentTrickLength, trickKey, gameState.isPaused]);

  const toggleAutoPause = useCallback(() => {
    setAutoPause((prev) => {
      const next = !prev;
      saveAutoPauseTrick(next);
      return next;
    });
  }, []);

  const canonical = shellStyle != null;
  const slotClass = `action-buttons-bar action-buttons-bar--slot${
    canonical ? ' action-buttons-bar--canonical' : ''
  }`;

  if (!showChrome) {
    // Flow overlays (Spades bid / Hearts pass / festa) own the bottom band —
    // do not reserve an empty action-slot that creates dead space under the dock.
    if (flowOverlayActive || hideWhenIdle) return null;
    return (
      <div
        className={slotClass}
        style={shellStyle}
        data-action-status-rect={canonical ? 'canonical' : undefined}
        aria-hidden="true"
      />
    );
  }

  const continueLabel =
    showContinueCta && !autoPause
      ? `${t.gameBoard.continue} (${countdown})`
      : t.gameBoard.continue;

  return (
    <div
      className={`${slotClass}${
        showContinueCta ? ' action-buttons-bar--waiting' : ' action-buttons-bar--idle'
      }`}
      style={shellStyle}
      data-action-status-rect={canonical ? 'canonical' : undefined}
    >
      <div className="action-buttons-group">
        {showContinueCta ? (
          <button
            type="button"
            className="sueca-btn sueca-btn--primary sueca-btn--block action-continue-btn"
            onClick={() => {
              if (gameState.isPaused) return;
              onContinueTrick();
            }}
            disabled={gameState.isPaused}
            aria-disabled={gameState.isPaused}
            aria-label={t.gameBoard.continueTrickAria}
          >
            <span className="action-continue-btn__label">{continueLabel}</span>
            <span className="action-continue-btn__hint">{t.gameBoard.continueTrickHint}</span>
          </button>
        ) : (
          <div className="action-continue-placeholder" aria-hidden="true" />
        )}
        <button
          type="button"
          className={`sueca-btn sueca-btn--ghost sueca-btn--compact action-auto-pause-btn${
            autoPause ? ' sueca-btn--toggle-on' : ''
          }`}
          onClick={toggleAutoPause}
          aria-pressed={autoPause}
          title={t.gameBoard.autoPauseHint}
        >
          {t.gameBoard.autoPause}
        </button>
      </div>
    </div>
  );
};
