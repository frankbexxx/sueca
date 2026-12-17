import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Game } from '../../models/Game';
import { GameState, GameVariant, LastCompletedTrick } from '../../types/game';
import { CommonTableHud } from './CommonTableHud';

function tableState(variant: GameVariant): GameState {
  const state = new Game(['Ana', 'Bruno', 'Carla', 'Diogo']).getState();
  state.variant = variant;
  return state;
}

const trick: LastCompletedTrick = {
  round: 1,
  trickNumber: 2,
  winnerSeat: 1,
  cards: [
    { seat: 0, card: { id: 'ad', rank: 'A', suit: 'diamonds' } },
    { seat: 1, card: { id: 'kd', rank: 'K', suit: 'diamonds' } },
    { seat: 2, card: { id: '2d', rank: '2', suit: 'diamonds' } },
    { seat: 3, card: { id: '5d', rank: '5', suit: 'diamonds' } }
  ]
};

function renderHud(state: GameState, variant: GameVariant, onHoldConsult = () => undefined) {
  act(() => {
    ReactDOM.render(
      <CommonTableHud gameState={state} variant={variant} usTeam={1} themTeam={2} onHoldConsult={onHoldConsult} />,
      container
    );
  });
}

let container: HTMLDivElement;

describe('CommonTableHud D23-R1', () => {
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    localStorage.setItem('sueca-language', 'pt');
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('keeps Sueca on four lines and dims Ver última when no trick is stored', () => {
    renderHud(tableState('sueca'), 'sueca');
    const center = container.querySelectorAll('.ct-hud__box')[1];
    const lines = Array.from(center.children).map((node) => node.textContent?.replace(/\s+/g, ' ').trim());
    expect(lines).toEqual(['Jogo 1', '1/10', 'Ver última', 'Trunfo']);
    const button = center.querySelector('[data-testid="last-trick-open"]') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.className).toContain('ct-hud__last');
    expect(center.querySelector('.ct-hud__trick')).toBeNull();
    expect(center.querySelector('.ct-hud__trick-count')?.tagName).toBe('SPAN');
    expect(container.querySelector('[data-testid="last-trick-consult"]')).toBeNull();
  });

  it('opens the stored trick from Ver última and colours only the trump mark', () => {
    const state = tableState('sueca');
    state.trumpSuit = 'hearts';
    state.lastCompletedTrick = trick;
    const hold = vi.fn();
    renderHud(state, 'sueca', hold);
    const button = container.querySelector('[data-testid="last-trick-open"]') as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    const mark = container.querySelector('.ct-trump--red .ct-trump__mark');
    expect(mark?.textContent).toContain('♥');
    expect(container.querySelector('.ct-trump__word')?.textContent).toBe('Trunfo');
    act(() => {
      button.click();
    });
    expect(hold).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-testid="last-trick-consult"]')).not.toBeNull();
  });

  it('uses the same consult button on Spades, Hearts and King', () => {
    for (const variant of ['spades', 'hearts', 'king'] as const) {
      renderHud(tableState(variant), variant);
      const button = container.querySelector('[data-testid="last-trick-open"]') as HTMLButtonElement;
      expect(button.textContent).toBe('Ver última');
      expect(button.disabled).toBe(true);
      expect(container.querySelector('.ct-hud__trick')).toBeNull();
      expect(container.querySelector('.ct-hud__trick-count')?.tagName).toBe('SPAN');
      expect(container.textContent).not.toContain('Vaza');
      ReactDOM.unmountComponentAtNode(container);
    }
  });
});
