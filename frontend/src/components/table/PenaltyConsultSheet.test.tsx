import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { describe, expect, it } from 'vitest';
import { Game } from '../../models/Game';
import { GameState } from '../../types/game';
import { CommonTableHud } from './CommonTableHud';
import { PenaltyConsultSheet } from './PenaltyConsultSheet';
import { consultReleaseShouldResume, consultShouldPause } from './consultPause';

function tableState(): GameState {
  const state = new Game(['Ana', 'Bruno', 'Carla', 'Diogo']).getState();
  state.variant = 'hearts';
  return state;
}

const queen = { id: 'QH', rank: 'Q' as const, suit: 'hearts' as const };

describe('PenaltyConsultSheet', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('shows real cards, the right values, and an empty player', () => {
    const state = tableState();
    state.variantState = {
      hearts: {
        penaltyCardsTaken: [[queen], [], [], []],
        roundPoints: [13, 0, 0, 0]
      }
    };
    const scores = state.scores;
    let closed = 0;
    act(() => {
      ReactDOM.render(<PenaltyConsultSheet gameState={state} variant="hearts" onClose={() => { closed += 1; }} />, container);
    });
    const ana = container.querySelector('[data-testid="penalty-player-0"]');
    const bruno = container.querySelector('[data-testid="penalty-player-1"]');
    expect(ana?.querySelectorAll('img')).toHaveLength(1);
    expect(ana?.querySelector('.ct-consult__mini')).not.toBeNull();
    expect(ana?.querySelector('.game-status-panel__penalty-card')).toBeNull();
    expect(ana?.textContent).toContain('13 pts');
    expect(bruno?.textContent).toContain('Sem cartas de penalização');
    expect(bruno?.textContent).toContain('0');
    act(() => {
      (
        Array.from(container.querySelectorAll('button')).find((btn) => btn.textContent === 'Fechar') as HTMLButtonElement
      ).click();
    });
    expect(closed).toBe(1);
    expect(state.scores).toBe(scores);
  });

  it('shows simultaneous King Synthetic categories and trick penalties as text', () => {
    const state = tableState();
    state.variant = 'king';
    state.variantState = {
      kingPt: {
        contract: 'no_tricks',
        lastRoundDeltas: [30, 0, 0, 0],
        roundBreakdown: {
          penaltyCardsTaken: [[queen, queen], [], [], []],
          tricksWon: [2, 0, 0, 0],
          lastTwoWinners: [0, 0]
        }
      }
    };
    const deltas = [30, 0, 0, 0];
    act(() => {
      ReactDOM.render(<PenaltyConsultSheet gameState={state} variant="king" onClose={() => undefined} />, container);
    });
    const ana = container.querySelector('[data-testid="penalty-player-0"]');
    expect(ana?.textContent).toContain('Copas');
    expect(ana?.textContent).toContain('Damas');
    expect(ana?.textContent).toContain('Vazas de penalização: 2');
    expect(ana?.textContent).toContain('Últimas vazas: 2');
    expect(ana?.querySelectorAll('img')).toHaveLength(1);
    expect(ana?.querySelector('li')?.getAttribute('data-penalty-entries')).toBe('2');
    expect(container.textContent).not.toContain('carta inventada');
    const king = state.variantState?.kingPt as { lastRoundDeltas: number[] };
    expect(king.lastRoundDeltas).toEqual(deltas);
  });

  it('draws one King of Hearts miniature for every penalty that card caused', () => {
    const state = tableState();
    state.variant = 'king';
    const kingHearts = { id: 'KH', rank: 'K' as const, suit: 'hearts' as const };
    state.variantState = {
      kingPt: {
        contract: 'no_tricks',
        lastRoundDeltas: [-110, 0, 0, 0],
        roundBreakdown: {
          penaltyCardsTaken: [[kingHearts, kingHearts, kingHearts], [], [], []],
          tricksWon: [0, 0, 0, 0],
          lastTwoWinners: []
        }
      }
    };
    act(() => {
      ReactDOM.render(<PenaltyConsultSheet gameState={state} variant="king" onClose={() => undefined} />, container);
    });
    const ana = container.querySelector('[data-testid="penalty-player-0"]');
    expect(ana?.querySelectorAll('img')).toHaveLength(1);
    expect(ana?.textContent).toContain('Copas');
    expect(ana?.textContent).toContain('Homens');
    expect(ana?.textContent).toContain('Rei de copas');
    expect(ana?.querySelector('li')?.getAttribute('data-penalty-entries')).toBe('3');
    const stored = (state.variantState?.kingPt as { roundBreakdown: { penaltyCardsTaken: unknown[][] } })
      .roundBreakdown.penaltyCardsTaken[0];
    expect(stored).toHaveLength(3);
  });

  it('labels the queen of hearts as Damas during the queens contract', () => {
    const state = tableState();
    state.variant = 'king';
    state.variantState = {
      kingPt: {
        contract: 'no_queens',
        lastRoundDeltas: [-20, 0, 0, 0],
        roundBreakdown: {
          penaltyCardsTaken: [[queen], [{ id: 'QS', rank: 'Q', suit: 'spades' }], [], []],
          tricksWon: [0, 0, 0, 0],
          lastTwoWinners: []
        }
      }
    };
    act(() => {
      ReactDOM.render(<PenaltyConsultSheet gameState={state} variant="king" onClose={() => undefined} />, container);
    });
    const ana = container.querySelector('[data-testid="penalty-player-0"]');
    const bruno = container.querySelector('[data-testid="penalty-player-1"]');
    expect(ana?.textContent).toContain('Damas');
    expect(ana?.textContent).not.toContain('Copas');
    expect(bruno?.textContent).toContain('Damas');
    expect(ana?.querySelectorAll('img')).toHaveLength(1);
  });

  it('keeps one score cell per player after the names arrive', () => {
    const empty = tableState();
    empty.players = [];
    empty.variant = 'hearts';
    act(() => {
      ReactDOM.render(
        <CommonTableHud gameState={empty} variant="hearts" usTeam={1} themTeam={2} />,
        container
      );
    });
    const filled = tableState();
    filled.variant = 'hearts';
    act(() => {
      ReactDOM.render(
        <CommonTableHud gameState={filled} variant="hearts" usTeam={1} themTeam={2} />,
        container
      );
    });
    const cells = container.querySelectorAll('.ct-score tbody tr:first-child td');
    expect(cells).toHaveLength(4);
    expect(container.textContent).toContain('Ana');
    expect(container.textContent).not.toContain('undefined');
  });

  it('opens and closes from the HUD without touching the pause preference inputs', () => {
    const state = tableState();
    state.variantState = { hearts: { roundPoints: [1, 0, 0, 0], penaltyCardsTaken: [[], [], [], []] } };
    const holds: string[] = [];
    act(() => {
      ReactDOM.render(
        <CommonTableHud
          gameState={state}
          variant="hearts"
          usTeam={1}
          themTeam={2}
          onHoldConsult={() => holds.push('hold')}
          onReleaseConsult={() => holds.push('release')}
        />,
        container
      );
    });
    act(() => {
      (container.querySelector('[data-testid="hearts-penalties"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[data-testid="penalty-consult"]')).not.toBeNull();
    act(() => {
      (container.querySelector('[data-testid="penalty-consult"] button') as HTMLButtonElement).click();
    });
    expect(holds).toEqual(['hold', 'release']);
    expect(consultShouldPause(false, false)).toBe(true);
    expect(consultShouldPause(true, false)).toBe(false);
    expect(consultReleaseShouldResume(false, true)).toBe(false);
    expect(consultReleaseShouldResume(true, true)).toBe(true);
  });
});
