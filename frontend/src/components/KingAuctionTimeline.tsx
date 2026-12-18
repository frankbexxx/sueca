import React from 'react';
import {
  KingAuctionHistoryEntry,
  KingBid,
  KingFestaPhase
} from '../models/games/king/kingContracts';
import {
  formatAuctionHistoryParts,
  shouldShowKingAuctionTimeline
} from '../models/games/king/kingAuctionHistory';

interface KingAuctionTimelineProps {
  history: KingAuctionHistoryEntry[];
  playerNames: string[];
  festaPhase: KingFestaPhase;
  bestBid: KingBid | null;
  locale?: 'pt' | 'en';
}

/**
 * Auction history stays on the sheet from the first voice through negotiation.
 * The list is the only region that scrolls. Decision buttons live outside it.
 */
export const KingAuctionTimeline: React.FC<KingAuctionTimelineProps> = ({
  history,
  playerNames,
  festaPhase,
  bestBid,
  locale = 'pt'
}) => {
  if (!shouldShowKingAuctionTimeline(festaPhase)) {
    return null;
  }

  const pt = locale === 'pt';
  const highlightWinner =
    festaPhase === 'auction_result' ||
    festaPhase === 'negotiation' ||
    festaPhase === 'negotiation_counter';
  const latestSequence = festaPhase === 'auction' ? history[history.length - 1]?.sequence : null;

  const winningSequence = highlightWinner && bestBid
    ? [...history].reverse().find((entry) =>
        entry.action === 'bid' &&
        entry.seat === bestBid.bidderIndex &&
        entry.amount === bestBid.amount &&
        entry.bidType === bestBid.bidType
      )?.sequence ?? null
    : null;

  return (
    <div className="king-auction-history" data-testid="king-auction-history">
      <p className="king-auction-history__title">
        {pt ? `Histórico do leilão (${history.length})` : `Auction history (${history.length})`}
      </p>
      <div
        className="king-auction-timeline"
        role="list"
        aria-label={pt ? 'Histórico do leilão' : 'Auction history'}
        data-testid="king-auction-timeline"
        data-count={history.length}
      >
        {history.length === 0 ? (
          <p className="king-auction-timeline__empty">
            {pt ? 'Ainda sem ofertas.' : 'No offers yet.'}
          </p>
        ) : (
          history.map((entry) => {
            const parts = formatAuctionHistoryParts(entry, playerNames[entry.seat], locale);
            const isWinner = winningSequence !== null && entry.sequence === winningSequence;
            const isLatest = latestSequence !== null && entry.sequence === latestSequence;
            const cellClass = [
              'king-auction-timeline__cell',
              isLatest ? 'king-auction-timeline__cell--latest' : '',
              isWinner ? 'king-auction-timeline__cell--winner' : ''
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <span key={`${entry.sequence}-${entry.seat}`} className={cellClass} role="listitem">
                <span className="king-auction-timeline__name">{parts.name}</span>
                <span className="king-auction-timeline__detail">{parts.detail}</span>
              </span>
            );
          })
        )}
      </div>
    </div>
  );
};
