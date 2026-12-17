import React, { useState } from 'react';
import { KingScoreSheetModal } from './KingScoreSheetModal';
import { getHeartsState } from '../models/games/HeartsGame';
import { modalFocusFromMatchResult } from '../models/matchResult';
import { GameState, GameVariant } from '../types/game';
import { useLanguage } from '../i18n/useLanguage';
import './GameBoard.css';

interface GameOverModalProps {
  gameState: GameState;
  variant: GameVariant;
  usTeam: 1 | 2;
  themTeam: 1 | 2;
  localPlayerIndex: number;
  getTeamName: (team: 1 | 2) => string;
  onNewGame: () => void;
  onMainMenu?: () => void;
}

function getIndividualFinalScores(gameState: GameState, variant: 'hearts' | 'king'): number[] {
  if (variant === 'hearts') {
    return getHeartsState(gameState).playerScores;
  }

  const kingPt = gameState.variantState?.kingPt as { playerScores?: number[] } | undefined;
  return kingPt?.playerScores ?? [0, 0, 0, 0];
}

function IndividualGameOverModal({
  gameState,
  localPlayerIndex,
  title,
  winnerName,
  loserName,
  showLoser,
  scoresLabel,
  scores,
  winnerSeats,
  rowOrder,
  onNewGame,
  newGameLabel,
  onMainMenu,
  extra
}: {
  gameState: GameState;
  localPlayerIndex: number;
  title: string;
  winnerName: string;
  loserName: string;
  showLoser: boolean;
  scoresLabel: string;
  scores: number[];
  winnerSeats: number[];
  rowOrder?: number[];
  onNewGame: () => void;
  newGameLabel: string;
  onMainMenu?: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="modal-overlay modal-overlay-game-over">
      <div className="modal-container modal-container-large">
        <h2 className="modal-title modal-title-large">{title}</h2>
        {winnerSeats.length === 1 && winnerSeats[0] === localPlayerIndex ? (
          <p className="modal-winner-text">Venceste!</p>
        ) : null}
        <p className="modal-winner-text">{winnerName}</p>
        {showLoser && <p className="modal-section-title">{loserName}</p>}
        <p className="modal-section-title">{scoresLabel}</p>
        <ul className="hearts-modal-scores">
          {(rowOrder ?? gameState.players.map((_, index) => index)).map((index) => {
            const player = gameState.players[index];
            return (
            <li
              key={player.id}
              className={`hearts-modal-score-row${index === localPlayerIndex ? ' hearts-modal-score-row--you' : ''}${
                winnerSeats.includes(index) ? ' hearts-modal-score-row--winner' : ''
              }`}
            >
              <span>{player.name}</span>
              {rowOrder ? <span>{orderPlace(rowOrder, scores, index)}º</span> : null}
              <span>{scores[index] ?? 0}</span>
            </li>
            );
          })}
        </ul>
        {extra}
        <button
          type="button"
          onClick={onNewGame}
          className="sueca-btn sueca-btn--primary sueca-btn--block modal-button-new-game"
        >
          {newGameLabel}
        </button>
        {onMainMenu ? (
          <button
            type="button"
            onClick={onMainMenu}
            className="sueca-btn sueca-btn--secondary sueca-btn--block"
            data-testid="game-over-main-menu"
          >
            Menu principal
          </button>
        ) : null}
      </div>
    </div>
  );
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  gameState,
  variant,
  usTeam,
  themTeam,
  localPlayerIndex,
  getTeamName,
  onNewGame,
  onMainMenu
}) => {
  const { t } = useLanguage();
  const [sheetOpen, setSheetOpen] = useState(false);

  if (variant === 'hearts') {
    const scores = getIndividualFinalScores(gameState, 'hearts');
    const focus = modalFocusFromMatchResult(gameState.matchResult);
    const maxScore = Math.max(...scores);
    const loserIndex = scores.indexOf(maxScore);
    const uniqueSeat = !focus.draw && focus.winnerSeats.length === 1 ? focus.winnerSeats[0] : null;
    const winnerName =
      uniqueSeat != null
        ? t.modals.heartsWinner(gameState.players[uniqueSeat]?.name ?? 'Player')
        : focus.draw
          ? t.modals.resultTie
          : '';
    const loserName = gameState.players[loserIndex]?.name ?? 'Player';
    const rowOrder = scores
      .map((score, seat) => ({ score, seat }))
      .sort((a, b) => a.score - b.score || a.seat - b.seat)
      .map((row) => row.seat);

    return (
      <IndividualGameOverModal
        gameState={gameState}
        localPlayerIndex={localPlayerIndex}
        title={t.modals.heartsGameOverTitle}
        winnerName={winnerName}
        loserName={t.modals.heartsLoser(loserName)}
        showLoser={loserIndex >= 0 && !focus.winnerSeats.includes(loserIndex)}
        scoresLabel={t.modals.heartsFinalScores}
        scores={scores}
        winnerSeats={focus.winnerSeats}
        rowOrder={rowOrder}
        onNewGame={onNewGame}
        newGameLabel={t.modals.newGame}
        onMainMenu={onMainMenu}
      />
    );
  }

  if (variant === 'king') {
    const scores = getIndividualFinalScores(gameState, 'king');
    const focus = modalFocusFromMatchResult(gameState.matchResult);
    const uniqueSeat = !focus.draw && focus.winnerSeats.length === 1 ? focus.winnerSeats[0] : null;
    const tiedNames = focus.winnerSeats.map((seat) => gameState.players[seat]?.name ?? 'Player');
    const winnerName =
      uniqueSeat != null
        ? `${gameState.players[uniqueSeat]?.name ?? 'Player'} ${t.modals.won}`
        : focus.draw
          ? `${tiedNames.join(', ')} · ${t.modals.resultTie}`
          : '';
    const rowOrder = scores
      .map((score, seat) => ({ score, seat }))
      .sort((a, b) => b.score - a.score || a.seat - b.seat)
      .map((row) => row.seat);

    return (
      <IndividualGameOverModal
        gameState={gameState}
        localPlayerIndex={localPlayerIndex}
        title={t.modals.gamesComplete}
        winnerName={winnerName}
        loserName=""
        showLoser={false}
        scoresLabel={t.modals.heartsFinalScores}
        scores={scores}
        winnerSeats={focus.winnerSeats}
        rowOrder={rowOrder}
        onNewGame={onNewGame}
        newGameLabel={t.modals.newGame}
        onMainMenu={onMainMenu}
        extra={
          <>
            <button type="button" className="sueca-btn sueca-btn--block" onClick={() => setSheetOpen(true)}>
              Ver tabela
            </button>
            {sheetOpen ? (
              <KingScoreSheetModal
                gameState={gameState}
                onDismiss={() => setSheetOpen(false)}
                showContinue={false}
              />
            ) : null}
          </>
        }
      />
    );
  }

  if (variant !== 'sueca' && variant !== 'spades') {
    return null;
  }

  const usGames = gameState.gameScore[usTeam === 1 ? 'team1' : 'team2'];
  const themGames = gameState.gameScore[themTeam === 1 ? 'team1' : 'team2'];
  const isSpades = variant === 'spades';
  const pts = t.gameBoard.points.toLowerCase().replace(':', '');

  const focus = modalFocusFromMatchResult(gameState.matchResult);
  const winningTeam = focus.winnerTeam;

  return (
    <div className="modal-overlay modal-overlay-game-over">
      <div className="modal-container modal-container-large">
        <h2 className="modal-title modal-title-large">
          {isSpades ? t.modals.heartsFinalScores : t.modals.gamesComplete}
        </h2>
        {winningTeam === usTeam ? <p className="modal-winner-text">Vencemos!</p> : null}
        {winningTeam === 1 || winningTeam === 2 ? (
          <p className="modal-winner-text">
            {getTeamName(winningTeam)} {t.modals.won}
          </p>
        ) : null}

        <p className="modal-section-title">
          {isSpades ? t.modals.heartsTotalScores : t.modals.finalGames}
        </p>
        <ul className="hearts-modal-scores">
          <li
            className={`hearts-modal-score-row${
              winningTeam === usTeam ? ' hearts-modal-score-row--winner' : ''
            }`}
          >
            <span>{t.gameBoard.us}</span>
            <span>{isSpades ? `${usGames} ${pts}` : `${usGames}/4`}</span>
          </li>
          <li
            className={`hearts-modal-score-row${
              winningTeam === themTeam ? ' hearts-modal-score-row--winner' : ''
            }`}
          >
            <span>{t.gameBoard.them}</span>
            <span>{isSpades ? `${themGames} ${pts}` : `${themGames}/4`}</span>
          </li>
        </ul>

        <button
          type="button"
          onClick={onNewGame}
          className="sueca-btn sueca-btn--primary sueca-btn--block modal-button-new-game"
        >
          {t.modals.newGame}
        </button>
        {onMainMenu ? (
          <button
            type="button"
            onClick={onMainMenu}
            className="sueca-btn sueca-btn--secondary sueca-btn--block"
            data-testid="game-over-main-menu"
          >
            Menu principal
          </button>
        ) : null}
      </div>
    </div>
  );
};

function orderPlace(order: number[], scores: number[], seat: number): number {
  const index = order.indexOf(seat);
  if (index <= 0) return 1;
  const previous = order[index - 1];
  return scores[seat] === scores[previous] ? orderPlace(order, scores, previous) : index + 1;
}
