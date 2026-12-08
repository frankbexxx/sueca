import React, { act } from 'react';
import ReactDOM from 'react-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameActions } from './GameActions';
import { GameState } from '../types/game';

function trickEndState(): GameState {
  return {
    waitingForTrickEnd: true,
    isGameOver: false,
    waitingForRoundEnd: false,
    waitingForRoundStart: false,
    waitingForGameStart: false,
    isPaused: true,
    currentTrick: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
  } as GameState;
}

describe('GameActions canonical placement', () => {
  let container: HTMLDivElement;

  afterEach(() => {
    if (container) {
      ReactDOM.unmountComponentAtNode(container);
      container.remove();
    }
  });

  function render(shellStyle?: React.CSSProperties) {
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(
        <GameActions
          gameState={trickEndState()}
          variant="hearts"
          onContinueTrick={vi.fn()}
          shellStyle={shellStyle}
        />,
        container
      );
    });
  }

  it('keeps Continuar and Pausa auto when placed in actionStatusRect', () => {
    render({ position: 'absolute', top: 792, height: 52, zIndex: 20 });
    const bar = container.querySelector('.action-buttons-bar');
    expect(bar?.className).toContain('action-buttons-bar--canonical');
    expect(bar?.getAttribute('data-action-status-rect')).toBe('canonical');
    expect((bar as HTMLElement).style.top).toBe('792px');
    expect((bar as HTMLElement).style.height).toBe('52px');
    expect(container.querySelector('.action-continue-btn')).not.toBeNull();
    expect(container.querySelector('.action-auto-pause-btn')).not.toBeNull();
  });

  it('does not mark the bar canonical without a shell style', () => {
    render();
    const bar = container.querySelector('.action-buttons-bar');
    expect(bar?.className).not.toContain('action-buttons-bar--canonical');
    expect(bar?.getAttribute('data-action-status-rect')).toBeNull();
  });
});
