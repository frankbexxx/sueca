/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GameState } from '../../types/game';
import { GameOverModal } from '../../components/GameOverModal';
import { RoundEndModal } from '../../components/RoundEndModal';
import { HeartsGame, getHeartsState } from './HeartsGame';

vi.mock('../../i18n/useLanguage', () => ({
  useLanguage: () => ({
    language: 'pt',
    tReplace: () => 'Continuar',
    t: {
      modals: {
        heartsRoundTitle: 'Fim da ronda',
        heartsRoundPoints: 'Ronda',
        heartsTotalScores: 'Totais',
        heartsGameOverTitle: 'Fim do jogo',
        heartsWinner: (name: string) => `${name} ganhou`,
        heartsLoser: (name: string) => `${name} perdeu`,
        resultTie: 'Empate',
        newGame: 'Nova partida',
        heartsFinalScores: 'Totais'
      }
    }
  })
}));

function settle(scores: number[], round: number[]): GameState {
  const game = new HeartsGame();
  game.initialize(['South', 'West', 'North', 'East'], {});
  const internal = game as unknown as {
    state: GameState;
    endRound: (s: GameState) => void;
  };
  const hearts = getHeartsState(internal.state);
  hearts.playerScores = [...scores];
  hearts.roundPoints = [...round];
  internal.state.variantState = { ...internal.state.variantState, hearts };
  internal.endRound(internal.state);
  return game.getCurrentState();
}

/** Same gates as GameBoard: the final sheet mounts only when the match is over. */
function HeartsConclusion({ state }: { state: GameState }) {
  return (
    <>
      {state.waitingForRoundEnd && !state.isGameOver ? (
        <RoundEndModal
          gameState={state}
          variant="hearts"
          usTeam={1}
          themTeam={2}
          localPlayerIndex={0}
          onContinue={() => undefined}
        />
      ) : null}
      {state.isGameOver ? (
        <GameOverModal
          gameState={state}
          variant="hearts"
          usTeam={1}
          themTeam={2}
          localPlayerIndex={0}
          getTeamName={() => ''}
          onNewGame={() => undefined}
        />
      ) : null}
    </>
  );
}

describe('H25 Hearts conclusion screens', () => {
  it('a shared lowest score shows the round sheet and not the match end', () => {
    render(<HeartsConclusion state={settle([99, 5, 5, 40], [1, 0, 0, 0])} />);
    expect(screen.getByText('Fim da ronda')).toBeTruthy();
    expect(screen.queryByText('Fim do jogo')).toBeNull();
  });

  it('a unique lowest score at 100 shows the match end', () => {
    render(<HeartsConclusion state={settle([99, 4, 8, 12], [1, 0, 0, 0])} />);
    expect(screen.getByText('Fim do jogo')).toBeTruthy();
    expect(screen.queryByText('Fim da ronda')).toBeNull();
  });
});
