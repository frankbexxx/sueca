import React, { useState } from 'react';
import { GameState, GameVariant } from '../../types/game';
import { useLanguage } from '../../i18n/useLanguage';
import { resolveTrickProgress } from '../../utils/trickProgress';
import { resolveTrumpSuitBadge } from '../../utils/trumpSuitDisplay';
import { getHeartsState } from '../../models/games/HeartsGame';
import { getSpadesState } from '../../models/games/SpadesGame';
import {
  formatSpadesTricksBidLine,
  getTeamBags,
  getTeamBid,
  getTeamTricks
} from '../../utils/spadesStatusDisplay';
import { getKingPtState, isSyntheticAllNegatives } from '../../models/games/KingPtGame';
import {
  kingHudContextLine,
  kingHudMatchProgress,
  kingHudTrickText
} from '../../models/games/king/kingContracts';
import { shouldShowKingPenaltyCards } from '../../models/games/king/kingHudPenaltyDisplay';
import { resolveKingNegativeHudScore } from '../../models/games/king/kingHudScoreDisplay';
import { formatFestaPlayHudDetail } from '../../models/games/king/kingFestaSetupSummary';
import { isKingPtEnginePreset, isKingSyntheticSession } from '../../models/games/king/kingSyntheticMode';
import { resolvePresetId } from '../../constants/rulesPresets';
import { KingScoreSheetModal } from '../KingScoreSheetModal';
import { PenaltyConsultSheet } from './PenaltyConsultSheet';
import { getCardImagePath } from '../../constants/cardAssets';
import { RANK_TO_IMAGE_NAME, SUIT_TO_NAME } from '../../utils/cardMappings';
import { LastTrickConsult } from './LastTrickConsult';
import { readLastCompletedTrick } from '../../models/games/lastCompletedTrick';

export interface CommonTableHudProps {
  gameState: GameState;
  variant: GameVariant;
  usTeam: 1 | 2;
  themTeam: 1 | 2;
  rulesPresetId?: string;
  hideTrump?: boolean;
  /** Opens a consult that must suspend play. The board restores the previous pause. */
  onHoldConsult?: () => void;
  onReleaseConsult?: () => void;
}

function gamesLabel(count: number, isPt: boolean): string {
  if (!isPt) return count === 1 ? '1 game' : `${count} games`;
  return count === 1 ? '1 jogo' : `${count} jogos`;
}

function TeamBlock({
  title,
  value,
  caption,
  meta
}: {
  title: string;
  value: string;
  caption: string;
  meta: string;
}) {
  return (
    <section className="ct-hud__box">
      <span className="ct-hud__kicker">{title}</span>
      <strong>{value}</strong>
      <em>{caption}</em>
      <span className="ct-hud__meta">{meta}</span>
    </section>
  );
}

/**
 * Portrait HUD for the six solo modalities.
 * Sueca and Spades: three blocks (D23, D25).
 * Hearts and King: five columns, same King height for negatives and Festas (D24, D26).
 */
export const CommonTableHud: React.FC<CommonTableHudProps> = ({
  gameState,
  variant,
  usTeam,
  themTeam,
  rulesPresetId,
  hideTrump = false,
  onHoldConsult,
  onReleaseConsult
}) => {
  const { language, t } = useLanguage();
  const locale = language === 'pt' ? 'pt' : 'en';
  const isPt = locale === 'pt';
  const [scoreTableOpen, setScoreTableOpen] = useState(false);
  const [penaltiesOpen, setPenaltiesOpen] = useState(false);
  const [lastTrickOpen, setLastTrickOpen] = useState(false);
  const lastTrick = readLastCompletedTrick(gameState.lastCompletedTrick);
  const openLastTrick = () => {
    if (!lastTrick) return;
    onHoldConsult?.();
    setLastTrickOpen(true);
  };
  const closeLastTrick = () => {
    setLastTrickOpen(false);
    onReleaseConsult?.();
  };
  const progress = resolveTrickProgress(gameState, variant);
  const trickValue = `${progress.current}/${progress.total}`;
  const trickCount = <span className="ct-hud__trick-count">{trickValue}</span>;
  const lastTrickButton = (
    <button
      type="button"
      className="ct-hud__last"
      data-testid="last-trick-open"
      disabled={!lastTrick}
      onClick={openLastTrick}
    >
      {isPt ? 'Ver última' : 'View last'}
    </button>
  );
  const usKey = usTeam === 1 ? 'team1' : 'team2';
  const themKey = themTeam === 1 ? 'team1' : 'team2';
  const gameLabel = `${isPt ? 'Jogo' : 'Game'} ${gameState.round}`;

  const openPenalties = () => {
    onHoldConsult?.();
    setPenaltiesOpen(true);
  };
  const closePenalties = () => {
    setPenaltiesOpen(false);
    onReleaseConsult?.();
  };
  const openSheet = () => {
    onHoldConsult?.();
    setScoreTableOpen(true);
  };
  const closeSheet = () => {
    setScoreTableOpen(false);
    onReleaseConsult?.();
  };

  let body: React.ReactNode = null;
  let showPenalties = false;

  if (variant === 'sueca') {
    const trump = hideTrump ? null : resolveTrumpSuitBadge(gameState.trumpSuit);
    const trumpClass =
      trump && (trump.suit === 'hearts' || trump.suit === 'diamonds')
        ? 'ct-trump ct-trump--red'
        : 'ct-trump';
    body = (
      <div className="ct-hud__boxes">
        <TeamBlock
          title={isPt ? 'NÓS' : 'US'}
          value={String(gameState.scores[usKey] ?? 0)}
          caption={isPt ? 'Pontos' : 'Points'}
          meta={gamesLabel(gameState.gameScore[usKey] ?? 0, isPt)}
        />
        <section className="ct-hud__box">
          <span className="ct-hud__kicker">{gameLabel}</span>
          {trickCount}
          {lastTrickButton}
          <span className={trumpClass}>
            {trump ? <span className="ct-trump__mark">{`${trump.symbol}\uFE0E`}</span> : null}
            <span className="ct-trump__word">{t.gameBoard.trump}</span>
          </span>
        </section>
        <TeamBlock
          title={isPt ? 'ELES' : 'THEM'}
          value={String(gameState.scores[themKey] ?? 0)}
          caption={isPt ? 'Pontos' : 'Points'}
          meta={gamesLabel(gameState.gameScore[themKey] ?? 0, isPt)}
        />
      </div>
    );
  } else if (variant === 'spades') {
    const spades = getSpadesState(gameState);
    const waiting = spades?.waitingForBids ?? true;
    const usLine = !spades || waiting
      ? '—'
      : formatSpadesTricksBidLine(getTeamTricks(spades, usTeam), getTeamBid(spades, usTeam));
    const themLine = !spades || waiting
      ? '—'
      : formatSpadesTricksBidLine(getTeamTricks(spades, themTeam), getTeamBid(spades, themTeam));
    const bagsWord = t.spadesStatus.bagsLine(0).replace(/^0\s*/, '');
    const usBags = spades ? getTeamBags(spades, usTeam) : 0;
    const themBags = spades ? getTeamBags(spades, themTeam) : 0;
    const usRoundBags =
      spades && !waiting
        ? Math.max(0, getTeamTricks(spades, usTeam) - getTeamBid(spades, usTeam))
        : 0;
    const themRoundBags =
      spades && !waiting
        ? Math.max(0, getTeamTricks(spades, themTeam) - getTeamBid(spades, themTeam))
        : 0;
    const bagMeta = (bags: number, roundBags: number) =>
      roundBags > 0 ? `${bags} ${bagsWord} · +${roundBags}` : `${bags} ${bagsWord}`;
    const open = Boolean(spades?.spadesBroken);
    body = (
      <div className="ct-hud__boxes">
        <TeamBlock
          title={isPt ? 'NÓS' : 'US'}
          value={usLine}
          caption={String(gameState.gameScore[usKey] ?? 0)}
          meta={bagMeta(usBags, usRoundBags)}
        />
        <section className="ct-hud__box">
          <span className="ct-hud__kicker">{gameLabel}</span>
          {trickCount}
          {lastTrickButton}
          <span className="ct-suitline">
            <span className="ct-trump__mark" aria-hidden="true">{`♠\uFE0E`}</span>
            <span>{open ? (isPt ? 'Abertas' : 'Open') : isPt ? 'Fechadas' : 'Closed'}</span>
          </span>
          <span className="ct-hud__meta">{isPt ? 'Objectivo 500' : 'Goal 500'}</span>
        </section>
        <TeamBlock
          title={isPt ? 'ELES' : 'THEM'}
          value={themLine}
          caption={String(gameState.gameScore[themKey] ?? 0)}
          meta={bagMeta(themBags, themRoundBags)}
        />
      </div>
    );
  } else if (variant === 'hearts') {
    const hearts = getHeartsState(gameState);
    const totals = hearts.playerScores ?? [0, 0, 0, 0];
    const round = hearts.roundPoints ?? [0, 0, 0, 0];
    const open = hearts.heartsBroken;
    showPenalties = true;
    body = (
      <>
        <ScoreTable
          names={gameState.players.map((player) => player.name)}
          roundLabel={isPt ? 'Ronda' : 'Round'}
          totalLabel={isPt ? 'Total' : 'Total'}
          round={round}
          total={totals}
          localIndex={gameState.localPlayerIndex}
        />
        <div className="ct-hud__context ct-hud__band">
          <span>{gameLabel}</span>
          {trickCount}
          {lastTrickButton}
          <span className="ct-suitline ct-suitline--red">
            <span className="ct-trump__mark" aria-hidden="true">{`♥\uFE0E`}</span>
            <span>{open ? (isPt ? 'Copas abertas' : 'Hearts open') : isPt ? 'Copas fechadas' : 'Hearts closed'}</span>
          </span>
        </div>
        <HeartsPenaltyBand
          cards={(hearts.penaltyCardsTaken ?? []).flat()}
          isPt={isPt}
          onOpen={openPenalties}
        />
      </>
    );
  } else if (variant === 'king') {
    const preset = resolvePresetId('king', rulesPresetId);
    const king = isKingPtEnginePreset(preset) ? getKingPtState(gameState) : null;
    const synthetic = king ? isKingSyntheticSession(gameState) : false;
    const names = gameState.players.map((player) => player.name);
    const lines = names.map((_, index) =>
      king
        ? resolveKingNegativeHudScore({
            gameIndex: king.gameIndex,
            phase: king.phase,
            lastRoundDeltas: king.lastRoundDeltas,
            playerScores: king.playerScores,
            roundStartScores: king.roundStartScores,
            playerIndex: index
          })
        : { roundPrimary: false, roundDelta: 0, totalScore: 0 }
    );
    const match = king
      ? kingHudMatchProgress(king.gameIndex, locale, { syntheticSession: synthetic })
      : gameLabel;
    const fourByThree = king?.roundBreakdown?.lines?.[0] === '4×3×3';
    const festaDetail = king && king.phase === 'festa_play' && !fourByThree
      ? formatFestaPlayHudDetail({
          bid: king.activeContract
            ? {
                bidderIndex: king.activeContract.bidderIndex,
                bidType: king.activeContract.bidType,
                amount: king.activeContract.amount
              }
            : king.bestBid,
          festaMode: king.festaMode,
          noTrump: king.noTrumpChosen,
          trump: king.chosenTrump ?? gameState.trumpSuit,
          locale
        })
      : null;
    const context = king
      ? kingHudContextLine({
          gameIndex: king.gameIndex,
          contract: king.contract,
          phase: king.phase,
          festaPhase: king.festaPhase,
          ownerName: king.gameIndex >= 6 ? names[king.festaOwnerIndex] ?? null : null,
          playDetail: festaDetail,
          locale,
          synthetic: isSyntheticAllNegatives(king),
          fourByThree
        })
      : '—';
    const kingTrickLabel = king
      ? kingHudTrickText({
          current: progress.current,
          total: progress.total,
          phase: king.phase,
          festaPhase: king.festaPhase,
          waitingForFallback: king.waitingForFallback,
          waitingForFestaSetup: king.waitingForFestaSetup,
          fourByThree
        })
      : trickValue;
    showPenalties = Boolean(
      king &&
        shouldShowKingPenaltyCards(king.contract, {
          syntheticAllNegatives: isSyntheticAllNegatives(king)
        })
    );
    body = (
      <>
        <ScoreTable
          names={names}
          roundLabel={isPt ? 'Ronda' : 'Round'}
          totalLabel={isPt ? 'Total' : 'Total'}
          round={lines.map((line) => line.roundDelta)}
          total={lines.map((line) => line.totalScore)}
          signed
        />
        <div className="ct-hud__context ct-hud__band">
          <span>{match}</span>
          <span className="ct-hud__contract">{context}</span>
          <span className="ct-hud__trick-count">{kingTrickLabel}</span>
        </div>
        <div className="ct-hud__actions">
          {showPenalties ? (
            <button type="button" className="ct-hud__table" data-testid="king-penalties" onClick={openPenalties}>
              {isPt ? 'Penalizações' : 'Penalties'}
            </button>
          ) : null}
          {king && !king.showScorePopup ? (
            <button type="button" className="ct-hud__table" data-testid="king-ver-tabela" onClick={openSheet}>
              {isPt ? 'Ver tabela' : 'View table'}
            </button>
          ) : null}
          {lastTrickButton}
        </div>
      </>
    );
  }

  const tableModality = variant === 'hearts' || variant === 'king';

  return (
    <div
      className={`ct-hud${tableModality ? ' ct-hud--table' : ' ct-hud--teams'}${variant === 'hearts' ? ' ct-hud--hearts' : ''}${variant === 'king' ? ' ct-hud--king' : ''}`}
      data-testid="common-table-hud"
      data-variant={variant}
    >
      {body}
      {penaltiesOpen ? (
        <PenaltyConsultSheet gameState={gameState} variant={variant} onClose={closePenalties} />
      ) : null}
      {lastTrickOpen && lastTrick ? (
        <LastTrickConsult
          gameState={gameState}
          variant={variant}
          trick={lastTrick}
          onClose={closeLastTrick}
        />
      ) : null}
      {scoreTableOpen ? (
        <KingScoreSheetModal gameState={gameState} onDismiss={closeSheet} showContinue={false} />
      ) : null}
    </div>
  );
};

function cardThumb(card: { rank: string; suit: string }): string {
  const rankName = RANK_TO_IMAGE_NAME[card.rank as keyof typeof RANK_TO_IMAGE_NAME];
  const suitName = SUIT_TO_NAME[card.suit as keyof typeof SUIT_TO_NAME];
  if (!rankName || !suitName) return '';
  return getCardImagePath(rankName, suitName);
}

function HeartsPenaltyBand({
  cards,
  isPt,
  onOpen
}: {
  cards: { id: string; rank: string; suit: string }[];
  isPt: boolean;
  onOpen: () => void;
}) {
  const shown = cards.slice(0, 4);
  const extra = cards.length - shown.length;
  return (
    <button type="button" className="ct-hud__penalties" data-testid="hearts-penalties" onClick={onOpen}>
      <span className="ct-hud__penalty-title">{isPt ? 'Cartas de penalização' : 'Penalty cards'}</span>
      <span className="ct-hud__penalty-summary">
        {shown.length === 0 ? (
          <span>{isPt ? 'Nenhuma' : 'None'}</span>
        ) : (
          shown.map((card, index) => {
            const src = cardThumb(card);
            return src ? (
              <img key={`${card.id}-${index}`} className="ct-hud__penalty-card" src={src} alt="" draggable={false} />
            ) : null;
          })
        )}
        {extra > 0 ? <span>+{extra}</span> : null}
      </span>
      <span className="ct-hud__penalty-more" aria-hidden="true">›</span>
    </button>
  );
}

function ScoreTable({
  names,
  roundLabel,
  totalLabel,
  round,
  total,
  signed = false,
  localIndex
}: {
  names: string[];
  roundLabel: string;
  totalLabel: string;
  round: number[];
  total: number[];
  signed?: boolean;
  localIndex?: number;
}) {
  const format = (value: number) => {
    if (!signed) return String(value);
    return value > 0 ? `+${value}` : String(value);
  };
  return (
    <table className="ct-score">
      <thead>
        <tr>
          <th />
          {names.map((name, index) => (
            <th key={`n-${index}`} className={index === localIndex ? 'is-local' : undefined} title={name}>
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th>{roundLabel}</th>
          {names.map((name, index) => (
            <td key={`r-${index}`}>{format(round[index] ?? 0)}</td>
          ))}
        </tr>
        <tr>
          <th>{totalLabel}</th>
          {names.map((name, index) => (
            <td key={`t-${index}`}>{format(total[index] ?? 0)}</td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}
