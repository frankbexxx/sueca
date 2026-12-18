import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameState, LastCompletedTrick } from '../../types/game';
import { LastTrickConsult } from './LastTrickConsult';

function state(): GameState {
  return {
    localPlayerIndex: 0,
    players: [
      { id: 'p0', name: 'Player 1', hand: [], isHuman: true, team: 1 },
      { id: 'p1', name: 'Player 2', hand: [], isHuman: false, team: 2 },
      { id: 'p2', name: 'Player 3', hand: [], isHuman: false, team: 1 },
      { id: 'p3', name: 'Player 4', hand: [], isHuman: false, team: 2 }
    ]
  } as GameState;
}

const trick: LastCompletedTrick = {
  round: 2,
  trickNumber: 5,
  winnerSeat: 3,
  cards: [
    { seat: 2, card: { id: '7h', rank: '7', suit: 'hearts' } },
    { seat: 1, card: { id: 'kh', rank: 'K', suit: 'hearts' } },
    { seat: 3, card: { id: 'ah', rank: 'A', suit: 'hearts' } },
    { seat: 0, card: { id: '5h', rank: '5', suit: 'hearts' } }
  ]
};

describe('LastTrickConsult', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('shows the stored cross, the Sueca total, and a close control', () => {
    const onClose = vi.fn();
    act(() => {
      ReactDOM.render(
        <LastTrickConsult gameState={state()} variant="sueca" trick={trick} onClose={onClose} />,
        container
      );
    });

    expect(container.querySelector('[data-testid="last-trick-consult"]')?.className).toContain('ct-consult--last');
    expect(container.querySelectorAll('.ct-last-trick__card')).toHaveLength(4);
    expect(container.querySelector('.game-status-panel__penalty-card')).toBeNull();
    expect(container.querySelector('[data-testid="last-trick-seat-3"]')?.getAttribute('data-winner')).toBe('true');
    expect(container.querySelector('[data-testid="last-trick-seat-0"]')?.className).toContain('ct-last-trick__seat--south');
    expect(container.querySelector('[data-testid="last-trick-winner"]')?.textContent).toContain('Vencedor · 25 pontos');
    expect(container.querySelector('[data-testid="last-trick-winner"]')?.textContent).not.toContain('Sueca');
    expect(container.querySelector('[data-testid="last-trick-winner"] strong')?.textContent).toBe('Player 4');

    const close = container.querySelector('[data-testid="last-trick-close"]') as HTMLButtonElement;
    act(() => {
      close.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not invent a trick total for Spades', () => {
    act(() => {
      ReactDOM.render(
        <LastTrickConsult gameState={state()} variant="spades" trick={trick} onClose={() => undefined} />,
        container
      );
    });
    expect(container.querySelector('[data-testid="last-trick-winner"]')?.textContent).toContain('Vencedor');
    expect(container.querySelector('[data-testid="last-trick-winner"]')?.textContent).not.toContain('Spades');
    expect(container.querySelector('[data-testid="last-trick-winner"]')?.textContent).not.toContain('pontos');
  });
});
