import { describe, expect, it } from 'vitest';
import { GameState } from '../../types/game';
import { Game } from '../Game';
import { SuecaGame } from './SuecaGame';
import { migrateSuecaPersistedState, readSuecaHandResult } from './migrateSuecaPersistedState';
import { normalizeGameState } from '../../multiplayer/normalizeGameState';
import { loadPinnedSession, pinGameSession, unpinGameSession } from '../../services/gameHistoryStorage';
import {
  captureLastCompletedTrick,
  clearLastCompletedTrick,
  readLastCompletedTrick
} from './lastCompletedTrick';

function card(id: string) {
  return { id, rank: 'A' as const, suit: 'spades' as const };
}

function state(order: 'sueca' | 'clockwise'): GameState {
  const base = new Game(['A', 'B', 'C', 'D']).getState();
  base.variant = order === 'sueca' ? 'sueca' : 'hearts';
  base.round = 2;
  base.playDirection = 'right';
  base.trickLeader = 0;
  base.lastTrickWinner = 1;
  base.players = base.players.map((player) => ({
    ...player,
    hand: [card('rest')]
  }));
  base.currentTrick = [card('c0'), card('c1'), card('c2'), card('c3')];
  return base;
}

describe('lastCompletedTrick', () => {
  it('records a clockwise trick with one seat per card', () => {
    const current = state('clockwise');
    captureLastCompletedTrick(current, 'clockwise');
    expect(current.lastCompletedTrick).toEqual({
      round: 2,
      trickNumber: 12,
      winnerSeat: 1,
      cards: [
        { seat: 0, card: card('c0') },
        { seat: 1, card: card('c1') },
        { seat: 2, card: card('c2') },
        { seat: 3, card: card('c3') }
      ]
    });
  });

  it('counts Sueca trick 1 when the engine state has no variant', () => {
    const current = state('sueca');
    delete current.variant;
    current.players = current.players.map((player) => ({
      ...player,
      hand: Array.from({ length: 9 }, (_, index) => card(`h${index}`))
    }));
    captureLastCompletedTrick(current, 'sueca');
    expect(current.lastCompletedTrick?.trickNumber).toBe(1);
  });

  it('SuecaGame stores trick 1 after the first four cards', () => {
    const game = new SuecaGame();
    game.initialize(['A', 'B', 'C', 'D']);
    game.startRound(game.getCurrentState());
    for (let n = 0; n < 4; n++) {
      const current = game.getCurrentState();
      const seat = current.currentPlayerIndex;
      let index = -1;
      for (let cardIndex = 0; cardIndex < current.players[seat].hand.length; cardIndex++) {
        if (game.canPlayCard(current, seat, cardIndex)) {
          index = cardIndex;
          break;
        }
      }
      expect(game.playCard(current, seat, index)).toBe(true);
    }
    const dealt = game.getCurrentState();
    expect(dealt.players.every((player) => player.hand.length === 9)).toBe(true);
    game.finishTrick(dealt);
    expect(game.getCurrentState().lastCompletedTrick?.trickNumber).toBe(1);
    expect(game.getCurrentState().lastCompletedTrick?.cards).toHaveLength(4);
  });

  it('records Sueca to the right, the opposite walk of the 52-card games', () => {
    const current = state('sueca');
    current.players = current.players.map((player) => ({ ...player, hand: [] }));
    captureLastCompletedTrick(current, 'sueca');
    expect(current.lastCompletedTrick?.trickNumber).toBe(10);
    expect(current.lastCompletedTrick?.cards.map((entry) => entry.seat)).toEqual([0, 3, 2, 1]);
  });

  it('rejects a trick that is not four distinct seats', () => {
    const current = state('clockwise');
    current.currentTrick = [card('c0'), card('c1'), card('c2')];
    captureLastCompletedTrick(current, 'clockwise');
    expect(current.lastCompletedTrick).toBeUndefined();
    expect(readLastCompletedTrick({ round: 1, trickNumber: 1, winnerSeat: 0, cards: [] })).toBeNull();
  });

  it('survives Sueca migration when valid and disappears when not', () => {
    const current = state('sueca');
    captureLastCompletedTrick(current, 'sueca');
    const kept = migrateSuecaPersistedState(current);
    expect(kept.ok).toBe(true);
    expect(kept.state?.lastCompletedTrick?.cards).toHaveLength(4);

    current.lastCompletedTrick = { round: 1, trickNumber: 1, winnerSeat: 0, cards: [] } as never;
    const dropped = migrateSuecaPersistedState(current);
    expect(dropped.state?.lastCompletedTrick).toBeUndefined();
  });

  it('survives the shared normalizer and a new hand clears it', () => {
    const current = state('clockwise');
    captureLastCompletedTrick(current, 'clockwise');
    const normalized = normalizeGameState(current);
    expect(normalized.lastCompletedTrick?.winnerSeat).toBe(1);
    clearLastCompletedTrick(normalized);
    expect(normalized.lastCompletedTrick).toBeUndefined();
  });

  it('keeps the four cards, the seats and the winner, and reading it does not change the trick', () => {
    const current = state('sueca');
    captureLastCompletedTrick(current, 'sueca');
    expect(current.currentTrick.map((card) => card.id)).toEqual(['c0', 'c1', 'c2', 'c3']);
    const read = readLastCompletedTrick(current.lastCompletedTrick);
    expect(read?.cards).toHaveLength(4);
    expect(read?.winnerSeat).toBe(1);
    if (read) read.cards[0].card.rank = '2';
    expect(current.lastCompletedTrick?.cards[0].card.rank).toBe('A');
  });

  it('rejects invalid data without throwing and a new hand drops the previous trick', () => {
    expect(readLastCompletedTrick('broken')).toBeNull();
    expect(readLastCompletedTrick({ cards: 'nope' })).toBeNull();
    const current = state('clockwise');
    captureLastCompletedTrick(current, 'clockwise');
    clearLastCompletedTrick(current);
    expect(current.lastCompletedTrick).toBeUndefined();
    expect(readLastCompletedTrick(current.lastCompletedTrick)).toBeNull();
  });

  it('restores the pinned trick for Sueca and for a 52-card game', () => {
    const sueca = state('sueca');
    captureLastCompletedTrick(sueca, 'sueca');
    pinGameSession(
      {
        playerNames: ['A', 'B', 'C', 'D'],
        aiDifficulty: 'medium',
        multiplayerEnabled: false,
        gameVariant: 'sueca',
        rulesPresetId: 'sueca-pt-normal'
      },
      sueca
    );
    const restoredSueca = loadPinnedSession('sueca');
    expect(restoredSueca?.state.lastCompletedTrick?.cards.map((entry) => entry.card.id)).toEqual([
      'c0',
      'c1',
      'c2',
      'c3'
    ]);
    expect(restoredSueca?.state.lastCompletedTrick?.winnerSeat).toBe(1);
    unpinGameSession('sueca');

    const hearts = state('clockwise');
    captureLastCompletedTrick(hearts, 'clockwise');
    pinGameSession(
      {
        playerNames: ['A', 'B', 'C', 'D'],
        aiDifficulty: 'medium',
        multiplayerEnabled: false,
        gameVariant: 'hearts',
        rulesPresetId: 'hearts-us-normal'
      },
      hearts
    );
    const restoredHearts = loadPinnedSession('hearts');
    expect(restoredHearts?.state.lastCompletedTrick?.cards.map((entry) => entry.seat)).toEqual([0, 1, 2, 3]);
    unpinGameSession('hearts');
  });

  it('keeps the Sueca award that was actually applied', () => {
    const current = state('sueca');
    current.suecaHandResult = {
      kind: 'two',
      points: { team1: 95, team2: 25 },
      gamesAwarded: { team1: 2, team2: 0 }
    };
    const kept = migrateSuecaPersistedState(current);
    expect(readSuecaHandResult(kept.state?.suecaHandResult)?.gamesAwarded.team1).toBe(2);
    current.suecaHandResult = { kind: 'two', points: { team1: 1, team2: 1 }, gamesAwarded: { team1: Number.NaN, team2: 0 } };
    expect(migrateSuecaPersistedState(current).state?.suecaHandResult).toBeUndefined();
  });
});
