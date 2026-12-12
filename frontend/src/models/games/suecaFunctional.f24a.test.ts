import { describe, expect, it } from 'vitest';
import { Game } from '../Game';
import { GameState } from '../../types/game';
import { suecaPresentationPlayReady } from './suecaHandRitual';

const NAMES = ['South', 'West', 'North', 'East'];

function endWith(scores: { team1: number; team2: number }, prior?: { team1: number; team2: number }) {
  const game = new Game(NAMES);
  game.startRound();
  const internal = game as unknown as { state: GameState; endRound: () => void };
  if (prior) internal.state.gameScore = { ...prior };
  internal.state.scores = scores;
  internal.endRound();
  return internal.state;
}

describe('F2.4A Sueca scoring', () => {
  it('S09 S10 awards 1 for 61–90 and 2 for 91–119', () => {
    expect(endWith({ team1: 90, team2: 30 }).gameScore).toEqual({ team1: 1, team2: 0 });
    expect(endWith({ team1: 119, team2: 1 }).gameScore).toEqual({ team1: 2, team2: 0 });
    expect(endWith({ team1: 1, team2: 119 }).gameScore).toEqual({ team1: 0, team2: 2 });
  });

  it('S12 S15 a capote after 60–60 awards 8 and ends the match', () => {
    const game = new Game(NAMES);
    game.startRound();
    const internal = game as unknown as { state: GameState; endRound: () => void };
    internal.state.scores = { team1: 60, team2: 60 };
    internal.endRound();
    internal.state.waitingForRoundEnd = false;
    internal.state.scores = { team1: 120, team2: 0 };
    internal.endRound();
    expect(internal.state.gameScore.team1).toBe(8);
    expect(internal.state.pendingRoundMultiplier).toBeUndefined();
    expect(internal.state.isGameOver).toBe(true);
    expect(internal.state.winner).toBe(1);
  });

  it('S14 S15 consecutive 60–60 stays at double, then 91 awards 4', () => {
    const game = new Game(NAMES);
    game.startRound();
    const internal = game as unknown as { state: GameState; endRound: () => void };
    internal.state.scores = { team1: 60, team2: 60 };
    internal.endRound();
    internal.state.waitingForRoundEnd = false;
    internal.state.scores = { team1: 60, team2: 60 };
    internal.endRound();
    expect(internal.state.gameScore).toEqual({ team1: 0, team2: 0 });
    expect(internal.state.pendingRoundMultiplier).toBe(2);
    internal.state.waitingForRoundEnd = false;
    internal.state.scores = { team1: 91, team2: 29 };
    internal.endRound();
    expect(internal.state.gameScore.team1).toBe(4);
    expect(internal.state.pendingRoundMultiplier).toBeUndefined();
    expect(internal.state.isGameOver).toBe(true);
  });
});

describe('F2.3-13 presentation stays closed after the engine round opens', () => {
  it('startRound deals once; a second call does not redeal', () => {
    const game = new Game(NAMES);
    game.startRound();
    const first = game.getState();
    const ids = first.players.map((player) => player.hand.map((card) => card.id));
    expect(first.waitingForRoundStart).toBe(false);
    expect(first.players.every((player) => player.hand.length === 10)).toBe(true);
    game.startRound();
    expect(game.getState().players.map((player) => player.hand.map((card) => card.id))).toEqual(ids);
  });

  it('the presentation gate stays shut while a post-deal phase is active', () => {
    const open = new Game(NAMES);
    open.startRound();
    expect(open.getState().waitingForRoundStart).toBe(false);
    expect(
      suecaPresentationPlayReady({
        waitingForRoundStart: false,
        postDealPhase: 'distributing',
        tableReadyForRitual: true
      })
    ).toBe(false);
    expect(
      suecaPresentationPlayReady({
        waitingForRoundStart: false,
        postDealPhase: null,
        tableReadyForRitual: true
      })
    ).toBe(true);
  });
});
