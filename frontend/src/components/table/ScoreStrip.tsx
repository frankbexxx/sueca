import React from 'react';
import { GameState, GameVariant } from '../../types/game';
import { GameInfo } from '../GameInfo';
import { TeamScoreBlock } from '../GameScores';
import { UnifiedGameStatusPanel } from './UnifiedGameStatusPanel';
import { CommonTableHud } from './CommonTableHud';
import { useLanguage } from '../../i18n/useLanguage';
import {
  formatTrickProgressLabel,
  resolveTrickProgress
} from '../../utils/trickProgress';

export interface ScoreStripProps {
  gameState: GameState;
  variant: GameVariant;
  usTeam: 1 | 2;
  themTeam: 1 | 2;
  rulesPresetId?: string;
  /** UX-SUECA-04 — hide trump face during post-deal ceremony. */
  hideTrump?: boolean;
  /** Common portrait table: approved three boxes and secondary band. */
  commonTable?: boolean;
  onHoldConsult?: () => void;
  onReleaseConsult?: () => void;
}

export const ScoreStrip: React.FC<ScoreStripProps> = ({
  gameState,
  variant,
  usTeam,
  themTeam,
  rulesPresetId,
  hideTrump = false,
  commonTable = false,
  onHoldConsult,
  onReleaseConsult
}) => {
  const { language, t } = useLanguage();
  const locale = language === 'pt' ? 'pt' : 'en';
  const trickProgress = resolveTrickProgress(gameState, variant);
  const trickLabel = formatTrickProgressLabel(trickProgress, locale);

  if (commonTable) {
    return (
      <CommonTableHud
        gameState={gameState}
        variant={variant}
        usTeam={usTeam}
        themTeam={themTeam}
        rulesPresetId={rulesPresetId}
        hideTrump={hideTrump}
        onHoldConsult={onHoldConsult}
        onReleaseConsult={onReleaseConsult}
      />
    );
  }

  if (variant === 'king' || variant === 'hearts') {
    return (
      <UnifiedGameStatusPanel
        gameState={gameState}
        variant={variant}
        rulesPresetId={rulesPresetId}
        trickLabel={trickLabel}
      />
    );
  }

  const teamVariant = variant === 'spades' ? 'spades' : 'sueca';

  return (
    <div className="top-strip top-strip--teams">
      <TeamScoreBlock
        gameState={gameState}
        variant={teamVariant}
        team="us"
        usTeam={usTeam}
        themTeam={themTeam}
      />
      <div className="round-block round-block--center round-block--hierarchy">
        <div className="round-block__trick" aria-label={trickLabel}>
          {trickLabel}
        </div>
        <div className="round-block__game">
          {t.gameBoard.game} {gameState.round}
        </div>
        <GameInfo
          gameState={gameState}
          variant={variant}
          rulesPresetId={rulesPresetId}
          hideTrump={hideTrump}
        />
      </div>
      <TeamScoreBlock
        gameState={gameState}
        variant={teamVariant}
        team="them"
        usTeam={usTeam}
        themTeam={themTeam}
      />
    </div>
  );
};
