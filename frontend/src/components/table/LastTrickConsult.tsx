import React from 'react';
import { Card, GameState, GameVariant, LastCompletedTrick } from '../../types/game';
import { getCardImagePath } from '../../constants/cardAssets';
import { heartsTrickPoints, suecaTrickPoints } from '../../cardIntelligence/history/historySelectors';
import { RANK_TO_IMAGE_NAME, SUIT_TO_NAME } from '../../utils/cardMappings';
import { getTablePositionForPlayer, TableCompass } from '../../utils/tableLayout';

interface LastTrickConsultProps {
  gameState: GameState;
  variant: GameVariant;
  trick: LastCompletedTrick;
  onClose: () => void;
}

function cardImage(card: { rank: string; suit: string }): string {
  const rankName = RANK_TO_IMAGE_NAME[card.rank as keyof typeof RANK_TO_IMAGE_NAME];
  const suitName = SUIT_TO_NAME[card.suit as keyof typeof SUIT_TO_NAME];
  if (!rankName || !suitName) return '';
  return getCardImagePath(rankName, suitName);
}

const GAME_LABEL: Record<GameVariant, string> = {
  sueca: 'Sueca',
  hearts: 'Copas',
  spades: 'Spades',
  king: 'King'
};

/** Points that are a direct sum of the stored cards. Other modalities have no trick total here. */
function trickPoints(variant: GameVariant, cards: Card[]): number | null {
  if (variant === 'sueca') return suecaTrickPoints(cards);
  if (variant === 'hearts') return heartsTrickPoints(cards);
  return null;
}

/**
 * D33. The four cards of the last collected trick, in the open cross.
 * Seats come from the stored record, not from playedCards.
 */
export const LastTrickConsult: React.FC<LastTrickConsultProps> = ({
  gameState,
  variant,
  trick,
  onClose
}) => {
  const local = gameState.localPlayerIndex ?? 0;
  const byCompass = new Map<TableCompass, (typeof trick.cards)[number]>();
  for (const entry of trick.cards) {
    byCompass.set(getTablePositionForPlayer(entry.seat, local), entry);
  }
  const winner = gameState.players[trick.winnerSeat]?.name ?? '';
  const points = trickPoints(variant, trick.cards.map((entry) => entry.card));
  const detail = points == null
    ? `Vencedor (${GAME_LABEL[variant]})`
    : `Vencedor · ${points} pontos (${GAME_LABEL[variant]})`;

  return (
    <div
      className="ct-consult ct-consult--last"
      role="dialog"
      aria-modal="true"
      aria-label="Última vaza"
      data-testid="last-trick-consult"
    >
      <div className="ct-consult__panel">
        <h2>Última vaza</h2>
        <p className="ct-consult__lead">
          Jogo {trick.round} · Vaza {trick.trickNumber}
        </p>
        <div className="ct-last-trick" data-testid="last-trick-cross">
          {(['north', 'west', 'east', 'south'] as TableCompass[]).map((compass) => {
            const entry = byCompass.get(compass);
            if (!entry) return null;
            const src = cardImage(entry.card);
            const won = entry.seat === trick.winnerSeat;
            return (
              <div
                key={compass}
                className={`ct-last-trick__seat ct-last-trick__seat--${compass}${won ? ' is-winner' : ''}`}
                data-testid={`last-trick-seat-${entry.seat}`}
                data-winner={won ? 'true' : 'false'}
              >
                {src ? (
                  <img src={src} alt="" draggable={false} className="ct-last-trick__card" />
                ) : null}
                <span className="ct-last-trick__name">{gameState.players[entry.seat]?.name}</span>
              </div>
            );
          })}
        </div>
        <div className="ct-last-trick__result" data-testid="last-trick-winner">
          <p>{detail}</p>
          <strong>{winner}</strong>
        </div>
        <button type="button" className="ct-last-trick__close" data-testid="last-trick-close" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
};
