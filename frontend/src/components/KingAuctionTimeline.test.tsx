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
    expect(container.textContent).toContain('Ana · 3 positivas · 75 pts');
    expect(container.textContent).toContain('Bruno · Passou');
  });
});
