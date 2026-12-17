import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommonTableContinueControl } from './CommonTableContinueControl';
import { STORAGE_KEYS } from '../constants/gameConstants';
import type { GameState } from '../types/game';

function waitingState(overrides: Partial<GameState> = {}): GameState {
  return {
    waitingForTrickEnd: true,
    isGameOver: false,
    isPaused: false,
    waitingForRoundEnd: false,
    waitingForRoundStart: false,
    waitingForGameStart: false,
    currentTrick: [],
    ...overrides
  } as GameState;
}

describe('CommonTableContinueControl', () => {
  let container: HTMLDivElement;
  let pointer: (type: string) => Event;

  beforeEach(() => {
    localStorage.clear();
    pointer = (type: string) => new MouseEvent(type, { bubbles: true, button: 0 });
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    vi.useRealTimers();
  });

  function render(state: GameState, onContinue: () => void) {
    act(() => {
      ReactDOM.render(
        <CommonTableContinueControl
          gameState={state}
          variant="sueca"
          onContinueTrick={onContinue}
        />,
        container
      );
    });
    return container.querySelector('[data-testid="continue-auto-control"]') as HTMLButtonElement;
  }

  it('advances once on a short press in manual and ignores the following click', () => {
    localStorage.setItem(STORAGE_KEYS.AUTO_PAUSE_TRICK, 'true');
    const onContinue = vi.fn();
    const button = render(waitingState(), onContinue);
    expect(button.getAttribute('data-mode')).toBe('manual');
    act(() => {
      button.dispatchEvent(pointer('pointerdown'));
      button.dispatchEvent(pointer('pointerup'));
      button.click();
    });
    expect(onContinue).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('advances immediately on a short press during Auto and cancels the timer', () => {
    const onContinue = vi.fn();
    const button = render(waitingState(), onContinue);
    expect(button.getAttribute('data-mode')).toBe('auto');
    expect(button.getAttribute('data-visual')).toBe('counting');
    expect(button.textContent).toBe('Auto 5');
    expect(button.querySelector('[data-testid="continue-auto-manual"]')).toBeNull();
    act(() => {
      button.dispatchEvent(pointer('pointerdown'));
      button.dispatchEvent(pointer('pointerup'));
      button.click();
    });
    expect(onContinue).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('data-mode')).toBe('auto');
  });

  it('toggles Manual on a long press without advancing', () => {
    const onContinue = vi.fn();
    const button = render(waitingState(), onContinue);
    expect(button.getAttribute('data-mode')).toBe('auto');
    act(() => {
      button.dispatchEvent(pointer('pointerdown'));
      vi.advanceTimersByTime(480);
      button.dispatchEvent(pointer('pointerup'));
    });
    expect(onContinue).not.toHaveBeenCalled();
    expect(button.getAttribute('data-mode')).toBe('manual');
    expect(localStorage.getItem(STORAGE_KEYS.AUTO_PAUSE_TRICK)).toBe('true');
    expect(button.textContent).toBe('Continuar');
    act(() => {
      button.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    });
    expect(button.getAttribute('data-mode')).toBe('manual');
    expect(onContinue).not.toHaveBeenCalled();
  });

  it('ignores a short press during a trick and still toggles on a long press', () => {
    localStorage.setItem(STORAGE_KEYS.AUTO_PAUSE_TRICK, 'true');
    const onContinue = vi.fn();
    const button = render(waitingState({ waitingForTrickEnd: false }), onContinue);
    expect(button.getAttribute('data-visual')).toBe('idle');
    expect(button.textContent).toBe('Continuar');
    act(() => {
      button.dispatchEvent(pointer('pointerdown'));
      button.dispatchEvent(pointer('pointerup'));
    });
    expect(onContinue).not.toHaveBeenCalled();
    act(() => {
      button.dispatchEvent(pointer('pointerdown'));
      vi.advanceTimersByTime(480);
      button.dispatchEvent(pointer('pointerup'));
    });
    expect(onContinue).not.toHaveBeenCalled();
    expect(button.getAttribute('data-mode')).toBe('auto');
    expect(button.textContent).toBe('Auto');
  });

  it('shows the Auto countdown and keeps it while paused', () => {
    const onContinue = vi.fn();
    const button = render(waitingState(), onContinue);
    expect(button.textContent).toBe('Auto 5');
    act(() => {
      ReactDOM.render(
        <CommonTableContinueControl
          gameState={waitingState({ isPaused: true })}
          variant="sueca"
          onContinueTrick={onContinue}
        />,
        container
      );
    });
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onContinue).not.toHaveBeenCalled();
    expect(button.textContent).toBe('Auto 5');
    act(() => {
      ReactDOM.render(
        <CommonTableContinueControl
          gameState={waitingState()}
          variant="sueca"
          onContinueTrick={onContinue}
        />,
        container
      );
    });
    act(() => {
      vi.advanceTimersByTime(4900);
    });
    expect(onContinue).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
