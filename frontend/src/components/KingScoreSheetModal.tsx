import React from 'react';
import { createPortal } from 'react-dom';
import { GameState } from '../types/game';
import { festaOwner, getKingPtState } from '../models/games/KingPtGame';
import { useLanguage } from '../i18n/useLanguage';
import {
  buildKingScoreSheet,
  formatScoreCell,
  type KingScoreSheetRow
} from '../models/games/king/kingScoreSheet';
import {
  KING_NEGATIVE_GAMES,
  KING_TOTAL_NEGATIVE,
  KING_TOTAL_POSITIVE,
  kingHudMatchProgress,
  kingSyntheticRoundEndCopy
} from '../models/games/king/kingContracts';
import { isKingSyntheticSession } from '../models/games/king/kingSyntheticMode';
import { presentKingRoundDetailLine } from '../models/games/king/kingBreakdownHelpers';
import './VariantModals.css';

function sumCompleted(rows: KingScoreSheetRow[]): number | null {
  const done = rows.filter((row) => row.isCompleted);
  if (done.length === 0) return null;
  return done.reduce((sum: number, row) => {
    const rowSum = row.deltas.reduce((inner: number, delta) => inner + (delta ?? 0), 0);
    return sum + rowSum;
  }, 0);
}

const SHORT_PT = ['Vazas', 'Copas', 'Damas', 'Homens', 'King', '2 Últimas'];
const SHORT_EN = ['Tricks', 'Hearts', 'Queens', 'Men', 'King', 'Last 2'];

function displayRowLabel(
  row: KingScoreSheetRow,
  gameState: GameState,
  kohPlayerIndex: number,
  locale: 'pt' | 'en',
  synthetic: boolean
): string {
  if (row.gameIndex < KING_NEGATIVE_GAMES) {
    if (synthetic) return locale === 'pt' ? 'Todos os negativos' : 'All negatives';
    return (locale === 'pt' ? SHORT_PT : SHORT_EN)[row.gameIndex] ?? row.label;
  }
  const owner = gameState.players[festaOwner(kohPlayerIndex, row.gameIndex)]?.name;
  return owner || row.label;
}

function playerSums(rows: KingScoreSheetRow[]): Array<number | null> {
  const sums = [0, 0, 0, 0];
  let any = false;
  for (const row of rows) {
    if (!row.isCompleted) continue;
    any = true;
    row.deltas.forEach((delta, index) => {
      sums[index] += delta ?? 0;
    });
  }
  return any ? sums : [null, null, null, null];
}

function formatControl(value: number | null): string {
  if (value == null) return '—';
  return value > 0 ? `+${value}` : String(value);
}

function formatSheetControl(
  rows: KingScoreSheetRow[],
  totals: number[],
  isFinal: boolean
): string {
  const negatives = rows.filter((row) => row.gameIndex < KING_NEGATIVE_GAMES);
  const festas = rows.filter((row) => row.gameIndex >= KING_NEGATIVE_GAMES);
  const negativeSum = sumCompleted(negatives);
  const festaSum = sumCompleted(festas);
  const grand = totals.reduce((sum, value) => sum + value, 0);
  const closed =
    isFinal &&
    negatives.every((row) => row.isCompleted) &&
    festas.every((row) => row.isCompleted);
  const consistent =
    closed &&
    negativeSum === -KING_TOTAL_NEGATIVE &&
    festaSum === KING_TOTAL_POSITIVE &&
    grand === 0;
  if (consistent) return '0 · confere';
  if (!isFinal) return '—';
  return formatControl(grand);
}

function ScoreSubtotal({ label, rows }: { label: string; rows: KingScoreSheetRow[] }) {
  const sums = playerSums(rows);
  const control = sums.every((value) => value == null)
    ? null
    : sums.reduce((sum: number, value) => sum + (value ?? 0), 0);
  return (
    <tr className="king-score-sheet-total">
      <td>{label}</td>
      {sums.map((value, index) => (
        <td key={index}>{formatScoreCell(value)}</td>
      ))}
      <td>{formatControl(control)}</td>
    </tr>
  );
}

interface KingScoreSheetModalProps {
  gameState: GameState;
  onDismiss: () => void;
  onContinue?: () => void;
  showContinue?: boolean;
  /** UX-KING-FINAL-01 — explicit end of match (no auto-dismiss). */
  onConclude?: () => void;
}

export const KingScoreSheetModal: React.FC<KingScoreSheetModalProps> = ({
  gameState,
  onDismiss,
  onContinue,
  showContinue,
  onConclude
}) => {
  const { language } = useLanguage();
  const locale = language === 'pt' ? 'pt' : 'en';
  const king = getKingPtState(gameState);
  const { rows, totals } = buildKingScoreSheet(gameState, locale);
  const breakdown = king.roundBreakdown.lines;
  const syntheticSession = isKingSyntheticSession(gameState);
  const matchLabel = kingHudMatchProgress(king.gameIndex, locale, { syntheticSession });
  const advanceToFestas =
    Boolean(showContinue) &&
    syntheticSession &&
    king.gameIndex < KING_NEGATIVE_GAMES;
  const isFinalMatch = Boolean(gameState.isGameOver);
  const synCopy = kingSyntheticRoundEndCopy(locale);
  const names = gameState.players.map((player) => player.name);
  const title = advanceToFestas
    ? synCopy.title
    : locale === 'pt'
      ? `Folha de pontuação · ${matchLabel}`
      : `Score sheet · ${matchLabel}`;
  const continueLabel = advanceToFestas
    ? synCopy.continueCta
    : locale === 'pt'
      ? 'Próximo jogo'
      : 'Next game';
  const totalLabel = advanceToFestas ? synCopy.totalSection : 'Total';
  const primaryLabel = isFinalMatch
    ? locale === 'pt'
      ? 'Concluir'
      : 'Finish'
    : locale === 'pt'
      ? 'Fechar'
      : 'Close';
  const handlePrimary = () => {
    if (isFinalMatch && onConclude) {
      onConclude();
      return;
    }
    onDismiss();
  };

  const host =
    document.querySelector('.app-shell--game') ??
    document.querySelector('.app-shell') ??
    document.body;

  return createPortal(
    <div className="variant-modal-overlay">
      <div className="variant-modal king-score-modal variant-modal-wide">
        <h2>{title}</h2>

        <div className="king-score-sheet-wrap">
          <table className="king-score-sheet">
            <thead>
              <tr>
                <th>{locale === 'pt' ? 'Jogo' : 'Game'}</th>
                {gameState.players.map((p, index) => (
                  <th key={p.id} title={p.name} aria-label={p.name}>{`P${index + 1}`}</th>
                ))}
                <th>{locale === 'pt' ? 'Controlo' : 'Check'}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="king-score-sheet-section">
                <th colSpan={gameState.players.length + 2}>{locale === 'pt' ? 'Negativas' : 'Negatives'}</th>
              </tr>
              {rows.filter((row) => row.gameIndex < KING_NEGATIVE_GAMES).map((row) => {
                const control = row.deltas.every((delta) => delta != null)
                  ? row.deltas.reduce((sum: number, delta) => sum + (delta ?? 0), 0)
                  : null;
                const current = !isFinalMatch && row.gameIndex === king.gameIndex;
                return (
                  <tr key={row.gameIndex} className={row.isHighlighted || current ? 'king-score-sheet-row--active' : undefined}>
                    <td className="king-score-sheet-label">
                      {displayRowLabel(row, gameState, king.kohPlayerIndex, locale, syntheticSession)}
                    </td>
                    {row.deltas.map((delta, i) => (
                      <td key={i}>{formatScoreCell(delta)}</td>
                    ))}
                    <td>{control == null ? '—' : formatScoreCell(control)}</td>
                  </tr>
                );
              })}
              <ScoreSubtotal
                label={locale === 'pt' ? 'Subtotal' : 'Subtotal'}
                rows={rows.filter((row) => row.gameIndex < KING_NEGATIVE_GAMES)}
              />
              <tr className="king-score-sheet-section">
                <th colSpan={gameState.players.length + 2}>Festas</th>
              </tr>
              {rows.filter((row) => row.gameIndex >= KING_NEGATIVE_GAMES).map((row) => {
                const control = row.deltas.every((delta) => delta != null)
                  ? row.deltas.reduce((sum: number, delta) => sum + (delta ?? 0), 0)
                  : null;
                const current = !isFinalMatch && row.gameIndex === king.gameIndex;
                return (
                  <tr key={row.gameIndex} className={row.isHighlighted || current ? 'king-score-sheet-row--active' : undefined}>
                    <td className="king-score-sheet-label">
                      {displayRowLabel(row, gameState, king.kohPlayerIndex, locale, syntheticSession)}
                    </td>
                    {row.deltas.map((delta, i) => (
                      <td key={i}>{formatScoreCell(delta)}</td>
                    ))}
                    <td>{control == null ? '—' : formatScoreCell(control)}</td>
                  </tr>
                );
              })}
              <ScoreSubtotal
                label={locale === 'pt' ? 'Subtotal' : 'Subtotal'}
                rows={rows.filter((row) => row.gameIndex >= KING_NEGATIVE_GAMES)}
              />
              <tr className="king-score-sheet-total">
                <td>{totalLabel}</td>
                {totals.map((total, i) => (
                  <td key={i}>{total >= 0 ? `+${total}` : total}</td>
                ))}
                <td className="king-score-sheet-control">{formatSheetControl(rows, totals, isFinalMatch)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {syntheticSession ? null : (
          <p className="king-score-forecast" data-testid="king-score-forecast">
            {locale === 'pt'
              ? `Controlo final · −${KING_TOTAL_NEGATIVE} + ${KING_TOTAL_POSITIVE} = 0`
              : `Final check · −${KING_TOTAL_NEGATIVE} + ${KING_TOTAL_POSITIVE} = 0`}
          </p>
        )}

        {breakdown.length > 0 && (
          <div className="king-score-round-detail">
            <h3>{locale === 'pt' ? 'Detalhe desta ronda' : 'This round'}</h3>
            <ul className="king-score-breakdown">
              {breakdown.map((line) => {
                const shown = presentKingRoundDetailLine(line, names);
                return <li key={line}>{shown}</li>;
              })}
            </ul>
          </div>
        )}

        <div className="king-score-actions">
          <button
            type="button"
            className={`sueca-btn${isFinalMatch ? ' sueca-btn--primary' : ''}`}
            onClick={handlePrimary}
          >
            {primaryLabel}
          </button>
          {showContinue && onContinue && !isFinalMatch && (
            <button type="button" className="sueca-btn sueca-btn--primary" onClick={onContinue}>
              {continueLabel}
            </button>
          )}
        </div>
      </div>
    </div>,
    host
  );
};
