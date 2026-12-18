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
  const { t, tReplace, language } = useLanguage();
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
  if (variant === 'spades') {
    const heading =
      language === 'pt'
        ? `Jogo ${gameState.round} concluído`
        : tReplace('modals.roundComplete', { round: gameState.round });
    return (
      <div className="modal-overlay modal-overlay-round-end">
        <div className="modal-container modal-container-large">
          <h2 className="modal-title">{heading}</h2>
          <SpadesRoundReport gameState={gameState} usTeam={usTeam} themTeam={themTeam} />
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

  const hand = readSuecaHandResult(gameState.suecaHandResult);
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
            {usScore === 60 && themScore === 60 ? (
              <p>Empate. O próximo jogo vale o dobro.</p>
            ) : null}
            {(usScore === 120 || themScore === 120) ? <p>Capote.</p> : null}
            <p className="modal-section-title">{t.modals.games}</p>
            <ul className="hearts-modal-scores">
              <li className="hearts-modal-score-row">
                <span>{t.gameBoard.us}</span>
                <span>{`${usGames}/4`}</span>
              </li>
              <li className="hearts-modal-score-row">
                <span>{t.gameBoard.them}</span>
                <span>{`${themGames}/4`}</span>
              </li>
            </ul>
          </>
        )}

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
  const points = (value: number) => (value > 0 ? `+${value}` : String(value));
  const penalty = (value: number) => (value > 0 ? `-${value}` : '0');
  const rows: Array<[string, string, string, boolean]> = [
    ['Contrato', points(report.contract[us]), points(report.contract[them]), false],
    ['Bags', points(report.bagsMade[us]), points(report.bagsMade[them]), false]
  ];
  if (spades.nilEnabled || report.nil[0] !== 0 || report.nil[1] !== 0) {
    rows.push(['Nil', points(report.nil[us]), points(report.nil[them]), false]);
  }
  if (spades.blindNilEnabled || report.blindNil[0] !== 0 || report.blindNil[1] !== 0) {
    rows.push(['Blind Nil', points(report.blindNil[us]), points(report.blindNil[them]), false]);
  }
  rows.push(
    ['Penalização bags', penalty(report.bagPenalty[us]), penalty(report.bagPenalty[them]), false],
    ['Resultado do jogo', points(report.round[us]), points(report.round[them]), true],
    [
      'Total acumulado',
      points(gameState.gameScore[usTeam === 1 ? 'team1' : 'team2']),
      points(gameState.gameScore[themTeam === 1 ? 'team1' : 'team2']),
      true
    ],
    [
      'Bags acumulados',
      String(getTeamBags(spades, usTeam)),
      String(getTeamBags(spades, themTeam)),
      false
    ]
  );
  return (
    <table className="spades-round-table" data-testid="spades-round-report">
      <thead>
        <tr>
          <th>Pontuação</th>
          <th>NÓS</th>
          <th>ELES</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, usValue, themValue, strong]) => (
          <tr key={label} className={strong ? 'is-strong' : undefined}>
            <th>{label}</th>
            <td>{usValue}</td>
            <td>{themValue}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
