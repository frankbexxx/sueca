import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { KingAuctionTimeline } from './KingAuctionTimeline';
import { KingAuctionHistoryEntry, KingBid } from '../models/games/king/kingContracts';

describe('KingAuctionTimeline permanent history', () => {
  let container: HTMLDivElement;

  const history: KingAuctionHistoryEntry[] = [
    {
      sequence: 1,
      seat: 0,
      action: 'bid',
      bidType: 'positive',
      amount: 3
    },
    {
      sequence: 2,
      seat: 1,
      action: 'pass'
    }
  ];

  const bestBid: KingBid = {
    bidderIndex: 0,
    bidType: 'positive',
    amount: 3
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('keeps auction history visible without a toggle (D29)', () => {
    act(() => {
      ReactDOM.render(
        <KingAuctionTimeline
          history={history}
          playerNames={['Ana', 'Bruno', 'Carla', 'Diogo']}
          festaPhase="auction"
          bestBid={bestBid}
        />,
        container
      );
    });

    expect(container.querySelector('[data-testid="king-auction-history-toggle"]')).toBeNull();
    expect(container.querySelector('[data-testid="king-auction-timeline"]')).not.toBeNull();
    expect(container.textContent).toContain('Histórico do leilão (2)');
    expect(container.textContent).toContain('Ana');
    expect(container.textContent).toContain('3 positivas · 75 pts');
    expect(container.textContent).toContain('Bruno');
    expect(container.textContent).toContain('Passou');
    const detail = container.querySelector('.king-auction-timeline__detail');
    expect(detail?.textContent).toBe('3 positivas · 75 pts');
    expect(container.textContent).not.toContain('→');
    expect(container.querySelectorAll('.king-auction-timeline__cell')).toHaveLength(2);
  });

  it('keeps ten legal events in chronological cells', () => {
    const longHistory: KingAuctionHistoryEntry[] = Array.from({ length: 10 }, (_, index) => ({
      sequence: index + 1,
      seat: index % 4,
      action: index % 3 === 2 ? 'pass' as const : 'bid' as const,
      bidType: 'positive' as const,
      amount: index % 3 === 2 ? undefined : (index % 8) + 1
    }));
    act(() => {
      ReactDOM.render(
        <KingAuctionTimeline
          history={longHistory}
          playerNames={['Ana', 'Bruno', 'Carla', 'Diogo']}
          festaPhase="auction"
          bestBid={bestBid}
        />,
        container
      );
    });
    const cells = container.querySelectorAll('.king-auction-timeline__cell');
    expect(cells).toHaveLength(10);
    expect(cells[0]?.textContent).toContain('Ana');
    expect(cells[9]?.textContent).toContain('Bruno');
    expect(container.querySelector('.king-auction-timeline__sep')).toBeNull();
  });

  it('keeps an empty history visible during the auction', () => {
    act(() => {
      ReactDOM.render(
        <KingAuctionTimeline
          history={[]}
          playerNames={['Ana', 'Bruno', 'Carla', 'Diogo']}
          festaPhase="auction"
          bestBid={null}
        />,
        container
      );
    });
    expect(container.querySelector('[data-testid="king-auction-timeline"]')).not.toBeNull();
    expect(container.textContent).toContain('Histórico do leilão (0)');
    expect(container.textContent).toContain('Ainda sem ofertas.');
  });

  it('highlights the winning offer only after the auction is complete', () => {
    act(() => {
      ReactDOM.render(
        <KingAuctionTimeline
          history={history}
          playerNames={['Ana', 'Bruno', 'Carla', 'Diogo']}
          festaPhase="auction_result"
          bestBid={bestBid}
        />,
        container
      );
    });
    const cells = container.querySelectorAll('.king-auction-timeline__cell');
    expect(cells[0]?.className).toContain('king-auction-timeline__cell--winner');
    expect(cells[1]?.className).not.toContain('king-auction-timeline__cell--winner');
  });
});
