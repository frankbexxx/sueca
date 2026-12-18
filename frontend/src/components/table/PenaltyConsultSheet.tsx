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

const ROLE_LABEL_PT: Record<string, string> = {
  hearts: 'Copas',
  queens: 'Damas',
  men: 'Homens',
  king_hearts: 'Rei de copas'
};

const ROLE_LABEL_EN: Record<string, string> = {
  hearts: 'Hearts',
  queens: 'Queens',
  men: 'Men',
  king_hearts: 'King of hearts'
};

interface PenaltyMosaicGroup {
  card: Card;
  labels: string[];
  entries: number;
}

/**
 * One miniature per physical card. Every stored penalty stays in `entries`
 * and in the reason line. Grouping is visual only.
 */
function groupPenaltyMosaics(
  cards: readonly Card[],
  keys: readonly string[],
  labels: Record<string, string>
): PenaltyMosaicGroup[] {
  const groups: PenaltyMosaicGroup[] = [];
  cards.forEach((card, index) => {
    const role = (keys[index] ?? '').split('#')[1] ?? '';
    const label = labels[role] ?? '';
    const existing = groups.find(
      (group) =>
        group.card.id === card.id &&
        group.card.rank === card.rank &&
        group.card.suit === card.suit
    );
    if (existing) {
      existing.entries += 1;
      if (label) existing.labels.push(label);
      return;
    }
    groups.push({ card, labels: label ? [label] : [], entries: 1 });
  });
  return groups;
}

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
            const keys = king ? kingPenaltyCardKeys(cards, king.contract) : cards.map((card) => card.id);
            const groups = groupPenaltyMosaics(cards, keys, isPt ? ROLE_LABEL_PT : ROLE_LABEL_EN);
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
                    {groups.map((group) => {
                      const src = cardImage(group.card);
                      if (!src) return null;
                      return (
                        <li
                          key={`${group.card.id}-${group.labels.join('|')}`}
                          data-penalty-entries={group.entries}
                        >
                          <img className="ct-consult__mini" src={src} alt="" draggable={false} />
                          {group.labels.length > 0 ? <span>{group.labels.join(' · ')}</span> : null}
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
