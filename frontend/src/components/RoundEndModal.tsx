import { getHeartsState } from '../models/games/HeartsGame';
import { getSpadesState } from '../models/games/SpadesGame';
import { getTeamBags } from '../utils/spadesStatusDisplay';
import { readSuecaHandResult } from '../models/games/migrateSuecaPersistedState';
import { getHeartsRoundEndDisplayDeltas } from '../models/games/heartsRoundDisplay';
import React from 'react';
import { GameState, GameVariant } from '../types/game';
import { useLanguage } from '../i18n/useLanguage';
import { getKingPtState } from '../models/games/KingPtGame';
import {
  KING_NEGATIVE_GAMES,
  kingSyntheticRoundEndCopy
} from '../models/games/king/kingContracts';
import { isKingSyntheticSession } from '../models/games/king/kingSyntheticMode';
import './GameBoard.css';

interface RoundEndModalProps {
  gameState: GameState;
  variant: GameVariant;
  usTeam: 1 | 2;
  themTeam: 1 | 2;
  localPlayerIndex: number;
  onContinue: () => void;
}

function getKingRoundScores(gameState: GameState): {
  roundPts: number[];
  totals: number[];
} {
  const kingPt = gameState.variantState?.kingPt as
    | { playerScores?: number[]; lastRoundDeltas?: number[] }
    | undefined;

  if (kingPt) {
    return {
      roundPts: kingPt.lastRoundDeltas ?? [0, 0, 0, 0],
      totals: kingPt.playerScores ?? [0, 0, 0, 0]
    };
  }

  return {
    roundPts: [0, 0, 0, 0],
    totals: [0, 0, 0, 0]
  };
}

function IndividualRoundEndModal({
  gameState,
  localPlayerIndex,
  title,
  roundSectionTitle,
  totalSectionTitle,
  roundPts,
  totals,
  onContinue,
  continueLabel,
  note
}: {
  gameState: GameState;
  localPlayerIndex: number;
  title: string;
  roundSectionTitle: string | null;
  totalSectionTitle: string;
  roundPts: number[];
  totals: number[];
  onContinue: () => void;
  continueLabel: string;
  note?: string;
}) {
  const formatRoundDelta = (value: number) => (value > 0 ? `+${value}` : `${value}`);

  return (
    <div className="modal-overlay modal-overlay-round-end">
      <div className="modal-container modal-container-large">
        <h2 className="modal-title">{title}</h2>
        {roundSectionTitle && (
          <>
            <p className="modal-section-title">{roundSectionTitle}</p>
            <p className="modal-section-title">Anterior · {roundSectionTitle}</p>
            <ul className="hearts-modal-scores">
              {gameState.players.map((player, index) => {
                const delta = roundPts[index] ?? 0;
                const previous = (totals[index] ?? 0) - delta;
                return (
                  <li
                    key={`round-${player.id}`}
                    className={`hearts-modal-score-row${index === localPlayerIndex ? ' hearts-modal-score-row--you' : ''}`}
                  >
                    <span>{player.name}</span>
                    <span>{previous}</span>
                    <span>{formatRoundDelta(delta)}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <p className="modal-section-title">{totalSectionTitle}</p>
        <ul className="hearts-modal-scores">
          {gameState.players.map((player, index) => (
            <li
              key={`total-${player.id}`}
              className={`hearts-modal-score-row${index === localPlayerIndex ? ' hearts-modal-score-row--you' : ''}`}
            >
              <span>{player.name}</span>
              <span>{totals[index] ?? 0}</span>
            </li>
          ))}
        </ul>
        {note ? <p>{note}</p> : null}
        <button
          type="button"
          onClick={onContinue}
          className="sueca-btn sueca-btn--primary sueca-btn--block modal-button-primary"
        >
          {continueLabel}
        </button>
      </div>
    </div>
  );
}

export const RoundEndModal: React.FC<RoundEndModalProps> = ({
  gameState,
  variant,
  usTeam,
  themTeam,
  localPlayerIndex,
  onContinue
}) => {
  const { t, tReplace } = useLanguage();
  const continueLabel = tReplace('modals.continueToGame', { nextRound: gameState.round + 1 });

  if (variant === 'hearts') {
    const hearts = getHeartsState(gameState);
    const totals = hearts.playerScores;
    const roundPts = getHeartsRoundEndDisplayDeltas(hearts);

    return (
      <IndividualRoundEndModal
        gameState={gameState}
        localPlayerIndex={localPlayerIndex}
        title={t.modals.heartsRoundTitle}
        roundSectionTitle={t.modals.heartsRoundPoints}
        totalSectionTitle={t.modals.heartsTotalScores}
        roundPts={roundPts}
        totals={totals}
        onContinue={onContinue}
        continueLabel={continueLabel}
        note="Menor pontuação é melhor."
      />
    );
  }

  if (variant === 'king') {
    const { roundPts, totals } = getKingRoundScores(gameState);
    const hasRoundDeltas = roundPts.some((value) => value !== 0);
    const kingPt = getKingPtState(gameState);
    const syntheticEnd =
      isKingSyntheticSession(gameState) && kingPt.gameIndex < KING_NEGATIVE_GAMES;
    const synCopy = kingSyntheticRoundEndCopy('pt');
    const kingTitle = syntheticEnd
      ? synCopy.title
      : tReplace('modals.roundComplete', { round: gameState.round });
    const kingContinue = syntheticEnd ? synCopy.continueCta : continueLabel;
    const kingTotalTitle = syntheticEnd
      ? synCopy.totalSection
      : t.modals.heartsTotalScores;

    return (
      <IndividualRoundEndModal
        gameState={gameState}
        localPlayerIndex={localPlayerIndex}
        title={kingTitle}
        roundSectionTitle={hasRoundDeltas && !syntheticEnd ? t.modals.gamePoints : null}
        totalSectionTitle={kingTotalTitle}
        roundPts={roundPts}
        totals={totals}
        onContinue={onContinue}
        continueLabel={kingContinue}
        note={kingPt && kingPt.gameIndex >= 6 ? 'Maior pontuação é melhor.' : 'Menos pontos de penalização é melhor.'}
      />
    );
  }

  if (variant !== 'sueca' && variant !== 'spades') {
    return null;
  }

  const usScore = gameState.scores[usTeam === 1 ? 'team1' : 'team2'];
  const themScore = gameState.scores[themTeam === 1 ? 'team1' : 'team2'];
  const usGames = gameState.gameScore[usTeam === 1 ? 'team1' : 'team2'];
  const themGames = gameState.gameScore[themTeam === 1 ? 'team1' : 'team2'];
  const pts = t.gameBoard.points.toLowerCase().replace(':', '');
  const isSpades = variant === 'spades';
  const hand = isSpades ? null : readSuecaHandResult(gameState.suecaHandResult);
  const usSide = usTeam === 1 ? 'team1' : 'team2';
  const themSide = themTeam === 1 ? 'team1' : 'team2';
  const suecaNote =
    hand?.kind === 'tie'
      ? 'Empate. O próximo jogo vale o dobro.'
      : hand?.kind === 'capote'
        ? 'Capote.'
        : hand?.kind === 'two'
          ? 'Vitória com mais de 90 pontos.'
          : null;

  return (
    <div className="modal-overlay modal-overlay-round-end">
      <div className="modal-container modal-container-large">
        <h2 className="modal-title">{tReplace('modals.roundComplete', { round: gameState.round })}</h2>

        {hand ? (
          <>
            <p className="modal-section-title">
              {(hand.gamesAwarded[usSide] ?? 0) > 0 ? 'Ganhámos o jogo!' : 'Jogo concluído'}
            </p>
            <table className="hearts-modal-scores" data-testid="sueca-hand-result">
              <thead>
                <tr>
                  <th>Equipa</th>
                  <th>Pontos</th>
                  <th>Ganhos</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>{t.gameBoard.us}</th>
                  <td>{hand.points[usSide]}</td>
                  <td>+{hand.gamesAwarded[usSide]}</td>
                  <td>{usGames}</td>
                </tr>
                <tr>
                  <th>{t.gameBoard.them}</th>
                  <td>{hand.points[themSide]}</td>
                  <td>+{hand.gamesAwarded[themSide]}</td>
                  <td>{themGames}</td>
                </tr>
              </tbody>
            </table>
            {suecaNote ? <p>{suecaNote}</p> : null}
          </>
        ) : (
          <>
            <p className="modal-section-title">{t.modals.gamePoints}</p>
            <ul className="hearts-modal-scores">
              <li className="hearts-modal-score-row">
                <span>{t.gameBoard.us}</span>
                <span>{usScore} {pts}</span>
              </li>
              <li className="hearts-modal-score-row">
                <span>{t.gameBoard.them}</span>
                <span>{themScore} {pts}</span>
              </li>
            </ul>
            {!isSpades && usScore === 60 && themScore === 60 ? (
              <p>Empate. O próximo jogo vale o dobro.</p>
            ) : null}
            {!isSpades && (usScore === 120 || themScore === 120) ? <p>Capote.</p> : null}
            <p className="modal-section-title">
              {isSpades ? t.modals.heartsTotalScores : t.modals.games}
            </p>
            <ul className="hearts-modal-scores">
              <li className="hearts-modal-score-row">
                <span>{t.gameBoard.us}</span>
                <span>{isSpades ? usGames : `${usGames}/4`}</span>
              </li>
              <li className="hearts-modal-score-row">
                <span>{t.gameBoard.them}</span>
                <span>{isSpades ? themGames : `${themGames}/4`}</span>
              </li>
            </ul>
          </>
        )}
        {isSpades ? <SpadesRoundReport gameState={gameState} usTeam={usTeam} themTeam={themTeam} /> : null}

        <button
          type="button"
          onClick={onContinue}
          className="sueca-btn sueca-btn--primary sueca-btn--block modal-button-primary"
        >
          {continueLabel}
        </button>
      </div>
    </div>
  );
};

function SpadesRoundReport({
  gameState,
  usTeam,
  themTeam
}: {
  gameState: GameState;
  usTeam: 1 | 2;
  themTeam: 1 | 2;
}) {
  const spades = getSpadesState(gameState);
  const report = spades.lastRoundReport;
  if (!report) return null;
  const us = usTeam === 1 ? 0 : 1;
  const them = themTeam === 1 ? 0 : 1;
  const signed = (value: number) => (value > 0 ? `+${value}` : String(value));
  const rows: Array<[string, [number, number]]> = [
    ['Contrato', report.contract],
    ['Bags', report.bagsMade],
    ['Nil', report.nil],
    ['Blind Nil', report.blindNil],
    ['Penalização bags', report.bagPenalty],
    ['Resultado', report.round]
  ];
  const usTotal = gameState.gameScore[usTeam === 1 ? 'team1' : 'team2'];
  const themTotal = gameState.gameScore[themTeam === 1 ? 'team1' : 'team2'];
  return (
    <>
      <table className="hearts-modal-scores" data-testid="spades-round-report">
        <thead>
          <tr>
            <th>Pontuação</th>
            <th>Nós</th>
            <th>Eles</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, pair]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{signed(pair[us])}</td>
              <td>{signed(pair[them])}</td>
            </tr>
          ))}
          <tr>
            <th>Total</th>
            <td>{usTotal}</td>
            <td>{themTotal}</td>
          </tr>
        </tbody>
      </table>
      <p>
        Bags acumulados: {getTeamBags(spades, usTeam)} · {getTeamBags(spades, themTeam)}
      </p>
    </>
  );
}
