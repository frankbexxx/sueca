/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GameState } from '../../types/game';
import { GameOverModal } from '../../components/GameOverModal';
import { RoundEndModal } from '../../components/RoundEndModal';
import { SpadesGame, SpadesVariantState } from './SpadesGame';

vi.mock('../../i18n/useLanguage', () => ({
  useLanguage: () => ({
    language: 'pt',
    tReplace: (key: string) => (key === 'modals.roundComplete' ? 'Fim da ronda' : 'Continuar'),
    t: {
      gameBoard: { us: 'Nós', them: 'Eles', points: 'Pts', games: 'Jogos' },
      modals: {
        gamePoints: 'Pontos',
        heartsFinalScores: 'Fim do jogo',
        heartsTotalScores: 'Totais',
        gamesComplete: 'Fim',
        won: 'ganhou',
        finalGames: 'Jogos',
        roundComplete: 'Fim da ronda'
      }
    }
  })
}));

function finish(start: { team1: number; team2: number }, hand: { team1: number; team2: number }): GameState {
  const game = new SpadesGame();
  game.initialize(['South', 'West', 'North', 'East'], {});
  const internal = game as unknown as {
    state: GameState;
    endRound: (s: GameState) => void;
  };
  internal.state.gameScore = { ...start };
  const spades = internal.state.variantState!.spades as SpadesVariantState;
  spades.team1Bid = 1;
  spades.team2Bid = 1;
  spades.team1Tricks = hand.team1;
  spades.team2Tricks = hand.team2;
  internal.endRound(internal.state);
  return game.getCurrentState();
}

function SpadesConclusion({ state }: { state: GameState }) {
  return (
    <>
      {state.waitingForRoundEnd && !state.isGameOver ? (
        <RoundEndModal
          gameState={state}
          variant="spades"
          usTeam={1}
          themTeam={2}
          localPlayerIndex={0}
          onContinue={() => undefined}
        />
      ) : null}
      {state.isGameOver ? (
        <GameOverModal
          gameState={state}
          variant="spades"
          usTeam={1}
          themTeam={2}
          localPlayerIndex={0}
          getTeamName={(team) => (team === 1 ? 'Nós' : 'Eles')}
          onNewGame={() => undefined}
        />
      ) : null}
    </>
  );
}

describe('P35 Spades conclusion screens', () => {
  it('an exact tie at 500 shows the round sheet and not the match end', () => {
    render(<SpadesConclusion state={finish({ team1: 490, team2: 490 }, { team1: 1, team2: 1 })} />);
    expect(screen.getByRole('heading', { name: /^Jogo \d+ concluído$/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Fim do jogo' })).toBeNull();
  });

  it('a unique team at 500 shows the match end', () => {
    render(<SpadesConclusion state={finish({ team1: 490, team2: 400 }, { team1: 1, team2: 1 })} />);
    expect(screen.getByRole('heading', { name: 'Fim do jogo' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Fim da ronda' })).toBeNull();
  });
});
