import React from 'react';
import { Card, GameState, GameVariant } from '../../types/game';
import { getCardImagePath } from '../../constants/cardAssets';
import { RANK_TO_IMAGE_NAME, SUIT_TO_NAME } from '../../utils/cardMappings';
import { useLanguage } from '../../i18n/useLanguage';
import { resolveTrickProgress } from '../../utils/trickProgress';
import { getHeartsState } from '../../models/games/HeartsGame';
import { getKingPtState } from '../../models/games/KingPtGame';
import { kingPenaltyCardKeys } from '../../models/games/king/kingHudPenaltyDisplay';

interface PenaltyConsultSheetProps {
  gameState: GameState;
  variant: GameVariant;
  onClose: () => void;
}

function cardImage(card: { rank: string; suit: string }): string {
  const rankName = RANK_TO_IMAGE_NAME[card.rank as keyof typeof RANK_TO_IMAGE_NAME];
  const suitName = SUIT_TO_NAME[card.suit as keyof typeof SUIT_TO_NAME];
  if (!rankName || !suitName) return '';
  return getCardImagePath(rankName, suitName);
}

const ROLE_LABEL: Record<string, string> = {
  hearts: 'Copas',
  queens: 'Damas',
  men: 'Homens',
  king_hearts: 'Rei de copas'
};

/**
 * D27. Four player blocks. Cards come from the engine lists.
 * Trick and last-trick penalties stay as text: they are not cards.
 */
export const PenaltyConsultSheet: React.FC<PenaltyConsultSheetProps> = ({
  gameState,
  variant,
  onClose
}) => {
  const { language } = useLanguage();
  const isPt = language === 'pt';
  const hearts = variant === 'hearts' ? getHeartsState(gameState) : null;
  const king = variant === 'king' ? getKingPtState(gameState) : null;
  const breakdown = king?.roundBreakdown;
  const progress = resolveTrickProgress(gameState, variant);
  const title = isPt ? 'Cartas de penalização' : 'Penalty cards';
  const kind = variant === 'hearts' ? (isPt ? 'Copas' : 'Hearts') : isPt ? 'King' : 'King';
  const lead = `${kind} · ${isPt ? 'Jogo' : 'Game'} ${gameState.round} · ${progress.current}/${progress.total}`;

  return (
    <div className="ct-consult ct-consult--penalties" role="dialog" aria-modal="true" aria-label={title} data-testid="penalty-consult">
      <div className="ct-consult__panel">
        <h2>{title}</h2>
        <p className="ct-consult__lead">{lead}</p>
        <div className="ct-consult__scroll">
          {gameState.players.map((player, index) => {
            const cards: Card[] = hearts
              ? hearts.penaltyCardsTaken[index] ?? []
              : breakdown?.penaltyCardsTaken[index] ?? [];
            const points = hearts
              ? hearts.roundPoints[index] ?? 0
              : king?.lastRoundDeltas[index] ?? 0;
            const pointsLabel = hearts ? `${points} pts` : points > 0 ? `+${points}` : String(points);
            const keys = king ? kingPenaltyCardKeys(cards) : cards.map((card) => card.id);
            const lastTricks = breakdown?.lastTwoWinners.filter((seat) => seat === index).length ?? 0;
            const trickPenalties = king?.contract === 'no_tricks' ? breakdown?.tricksWon[index] ?? 0 : 0;
            return (
              <section key={player.id} className="ct-consult__player" data-testid={`penalty-player-${index}`}>
                <header>
                  <strong>{player.name}</strong>
                  <span>{pointsLabel}</span>
                </header>
                {cards.length === 0 ? (
                  <p>Sem cartas de penalização</p>
                ) : (
                  <ul className="ct-consult__cards">
                    {cards.map((card, cardIndex) => {
                      const src = cardImage(card);
                      const key = keys[cardIndex] ?? card.id;
                      const role = key.split('#')[1];
                      if (!src) return null;
                      return (
                        <li key={key}>
                          <img className="ct-consult__mini" src={src} alt="" draggable={false} />
                          {role && ROLE_LABEL[role] ? <span>{ROLE_LABEL[role]}</span> : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {trickPenalties > 0 ? <p>Vazas de penalização: {trickPenalties}</p> : null}
                {lastTricks > 0 ? <p>Últimas vazas: {lastTricks}</p> : null}
              </section>
            );
          })}
        </div>
        <button type="button" className="sueca-btn sueca-btn--primary" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
};
