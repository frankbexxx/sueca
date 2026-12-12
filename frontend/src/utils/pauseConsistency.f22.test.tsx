/**
 * @vitest-environment jsdom
 * F2.2 — manual pause keeps remaining time. Auto-pause is not a global pause.
 */
import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameState } from '../types/game';
import { KingKohRevealModal } from '../components/KingKohRevealModal';
import { nextSelectionIndex } from '../table/cardSelectionLifecycle';
import {
  applyGameplayClockPause,
  createPauseAwareArms,
  extendWallDeadline
} from './pauseGatedTimer';

describe('F2.2 pause-aware delays', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('F222 F225 F227 a presentation beat keeps its remainder and does not repeat', () => {
    const arms = createPauseAwareArms();
    let phase = 'deal-confirmed';
    arms.arm({
      key: 'sueca-post-deal:deal-confirmed',
      delayMs: 50,
      stillPending: () => true,
      action: () => {
        phase = 'distributing';
      }
    });
    vi.advanceTimersByTime(20);
    arms.setPaused(true);
    vi.advanceTimersByTime(10_000);
    expect(phase).toBe('deal-confirmed');
    expect(arms.remainingMs('sueca-post-deal:deal-confirmed')).toBe(30);
    arms.setPaused(false);
    vi.advanceTimersByTime(29);
    expect(phase).toBe('deal-confirmed');
    vi.advanceTimersByTime(1);
    expect(phase).toBe('distributing');
    vi.advanceTimersByTime(10_000);
    expect(phase).toBe('distributing');
  });

  it('F223 F228 F229 an AI delay survives consecutive pauses and fires once', () => {
    const arms = createPauseAwareArms();
    let plays = 0;
    arms.arm({
      key: 'ai-play:1:1:1:0',
      delayMs: 1000,
      stillPending: () => true,
      action: () => {
        plays += 1;
      }
    });
    arms.arm({
      key: 'ai-play:1:1:1:0',
      delayMs: 1000,
      stillPending: () => true,
      action: () => {
        plays += 1;
      }
    });
    vi.advanceTimersByTime(400);
    arms.setPaused(true);
    vi.advanceTimersByTime(5_000);
    arms.setPaused(false);
    vi.advanceTimersByTime(200);
    arms.setPaused(true);
    vi.advanceTimersByTime(5_000);
    arms.setPaused(false);
    vi.advanceTimersByTime(399);
    expect(plays).toBe(0);
    vi.advanceTimersByTime(1);
    expect(plays).toBe(1);
    vi.advanceTimersByTime(10_000);
    expect(plays).toBe(1);
  });

  it('F224 manual pause freezes the gameplay clock and auto-pause does not', () => {
    const clock = { paused: false };
    applyGameplayClockPause(clock, true);
    expect(clock.paused).toBe(true);
    applyGameplayClockPause(clock, false);
    expect(clock.paused).toBe(false);
    const arms = createPauseAwareArms();
    let plays = 0;
    arms.arm({
      key: 'play',
      delayMs: 100,
      stillPending: () => true,
      action: () => {
        plays += 1;
      }
    });
    vi.advanceTimersByTime(100);
    expect(plays).toBe(1);
    expect(arms.isPaused()).toBe(false);
  });

  it('F233 F234 F236 F237 a suspended decision keeps its remainder', () => {
    expect(extendWallDeadline(1_000_800, 5_000)).toBe(1_005_800);
    expect(extendWallDeadline(null, 5_000)).toBeNull();
    const arms = createPauseAwareArms();
    const fired: string[] = [];
    arms.arm({
      key: 'hearts-pass',
      delayMs: 800,
      stillPending: () => true,
      action: () => fired.push('hearts')
    });
    arms.arm({
      key: 'spades-bid:1',
      delayMs: 1500,
      stillPending: () => true,
      action: () => fired.push('spades')
    });
    arms.arm({
      key: 'king-festa:auction',
      delayMs: 350,
      stillPending: () => true,
      action: () => fired.push('auction')
    });
    arms.arm({
      key: 'king-festa:negotiation',
      delayMs: 350,
      stillPending: () => true,
      action: () => fired.push('negotiation')
    });
    vi.advanceTimersByTime(100);
    arms.setPaused(true);
    vi.advanceTimersByTime(20_000);
    expect(fired).toEqual([]);
    arms.setPaused(false);
    vi.advanceTimersByTime(249);
    expect(fired).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(fired).toEqual(['auction', 'negotiation']);
    vi.advanceTimersByTime(450);
    expect(fired).toEqual(['auction', 'negotiation', 'hearts']);
    vi.advanceTimersByTime(700);
    expect(fired).toEqual(['auction', 'negotiation', 'hearts', 'spades']);
    vi.advanceTimersByTime(10_000);
    expect(fired).toHaveLength(4);
  });

  it('F238 pause still clears a gameplay selection', () => {
    expect(
      nextSelectionIndex(
        2,
        {
          currentPlayerIndex: 0,
          localPlayerIndex: 0,
          isPaused: true,
          isGameOver: false,
          waitingForTrickEnd: false,
          waitingForRoundStart: false,
          waitingForRoundEnd: false,
          waitingForGameStart: false,
          handIds: ['a', 'b', 'c'],
          phaseKey: 'play',
          handKey: 'a|b|c'
        },
        { phaseKey: 'play', handKey: 'a|b|c' }
      )
    ).toBeNull();
  });
});

describe('F2.2 F235 King viragem', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.setItem('sueca-language', 'pt');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  function state(isPaused: boolean): GameState {
    const card = { id: 'kh', rank: 'K' as const, suit: 'hearts' as const };
    return {
      isPaused,
      players: [
        { id: 'p0', name: 'Ana', hand: [], type: 'human' },
        { id: 'p1', name: 'Bruno', hand: [], type: 'ai' },
        { id: 'p2', name: 'Carla', hand: [], type: 'ai' },
        { id: 'p3', name: 'Diogo', hand: [], type: 'ai' }
      ],
      variantState: {
        kingPt: {
          kohReveal: {
            sequence: [
              { card, playerIndex: 0 },
              { card: { ...card, id: 'ah' }, playerIndex: 1 }
            ],
            winnerIndex: 1,
            startPlayerIndex: 0,
            step: 0
          }
        }
      }
    } as unknown as GameState;
  }

  it('freezes the draw and continues the same step once', () => {
    const onNext = vi.fn();
    const renderAt = (isPaused: boolean) => {
      act(() => {
        root.render(
          <KingKohRevealModal
            gameState={state(isPaused)}
            getCardImage={() => '/card.svg'}
            onNext={onNext}
            onConfirm={vi.fn()}
          />
        );
      });
    };
    renderAt(false);
    const start = [...container.querySelectorAll('button')].find((button) =>
      (button.textContent ?? '').includes('Iniciar viragem')
    );
    expect(start).toBeTruthy();
    act(() => {
      start?.click();
    });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    renderAt(true);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onNext).not.toHaveBeenCalled();
    renderAt(false);
    act(() => {
      vi.advanceTimersByTime(279);
    });
    expect(onNext).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
