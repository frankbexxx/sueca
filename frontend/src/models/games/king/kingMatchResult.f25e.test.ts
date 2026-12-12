import { KingPtGame, getKingPtState } from '../KingPtGame';
import { KING_TOTAL_GAMES, KING_TOTAL_NEGATIVE, KING_TOTAL_POSITIVE } from './kingContracts';

const NAMES = ['P1', 'P2', 'P3', 'P4'];

function finishKing(scores: number[]) {
  const game = new KingPtGame();
  game.initialize(NAMES, { localPlayerIndex: 0 });
  const internal = game as unknown as {
    state: ReturnType<KingPtGame['getCurrentState']>;
    advanceOrFinish: (king: ReturnType<typeof getKingPtState>) => void;
  };
  const king = getKingPtState(internal.state);
  king.gameIndex = KING_TOTAL_GAMES - 1;
  king.playerScores = [...scores];
  internal.advanceOrFinish(king);
  return game;
}

function winnersOf(scores: number[]): number[] {
  const max = Math.max(...scores);
  return scores.flatMap((score, seat) => (score === max ? [seat] : []));
}

describe('F2.5E King individual result', () => {
  it('names every seat on the highest score and never a team', () => {
    const cases = [
      [10, 0, 0, 0],
      [8, 8, 1, 0],
      [4, 4, 4, 1],
      [0, 0, 0, 0],
      [9, 1, 1, 0]
    ];
    for (const scores of cases) {
      const game = finishKing(scores);
      const state = game.getCurrentState();
      expect(state.isGameOver).toBe(true);
      expect(state.winner).toBeNull();
      expect(state.matchResult).toEqual({
        kind: 'individual',
        winnerSeats: winnersOf(scores),
        draw: winnersOf(scores).length > 1
      });
      const frozen = [...scores];
      game.finishTrick(state);
      game.continueToNextRound(state);
      game.chooseFallback('four_by_three');
      expect(game.getCurrentState().isGameOver).toBe(true);
      expect(getKingPtState(game.getCurrentState()).playerScores).toEqual(frozen);
      expect(getKingPtState(game.getCurrentState()).gameHistory).toHaveLength(0);
      game.initialize(NAMES, { localPlayerIndex: 0 });
      expect(game.getCurrentState().isGameOver).toBe(false);
      expect(game.getCurrentState().matchResult).toBeNull();
      expect(game.getCurrentState().winner).toBeNull();
      expect(getKingPtState(game.getCurrentState()).playerScores).toEqual([0, 0, 0, 0]);
    }
  });

  it('plays 6 negatives and 4 festas, and the last festa is 4×3×3', () => {
    const restore = seedRandom(11);
    try {
      const game = new KingPtGame();
      game.initialize(NAMES, { localPlayerIndex: 0, rulesPresetId: 'king-pt-normal' });
      game.confirmKohReveal();
      for (let gameNumber = 0; gameNumber < 6; gameNumber += 1) {
        playOut(game);
        expect(getKingPtState(game.getCurrentState()).gameIndex).toBe(gameNumber);
        game.continueToNextRound(game.getCurrentState());
      }
      expect(sum(getKingPtState(game.getCurrentState()).playerScores)).toBe(-KING_TOTAL_NEGATIVE);
      expect(getKingPtState(game.getCurrentState()).gameIndex).toBe(6);

      for (let festa = 0; festa < 4; festa += 1) {
        humans(game);
        passAuction(game);
        expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('fallback');
        game.chooseFallback('four_by_three');
        const settled = getKingPtState(game.getCurrentState());
        expect(sum(settled.lastRoundDeltas)).toBe(325);
        expect(settled.phase).not.toBe('festa_play');
        if (festa < 3) game.continueToNextRound(game.getCurrentState());
      }

      const done = game.getCurrentState();
      const king = getKingPtState(done);
      expect(done.isGameOver).toBe(true);
      expect(done.winner).toBeNull();
      expect(king.gameHistory.map((row) => row.gameIndex)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      expect(sum(king.gameHistory.slice(0, 6).flatMap((row) => [sum(row.deltas)]))).toBe(
        -KING_TOTAL_NEGATIVE
      );
      expect(sum(king.gameHistory.slice(6).flatMap((row) => [sum(row.deltas)]))).toBe(
        KING_TOTAL_POSITIVE
      );
      expect(sum(king.playerScores)).toBe(0);
      const frozen = [...king.playerScores];
      game.finishTrick(done);
      game.continueToNextRound(done);
      game.chooseFallback('four_by_three');
      expect(game.getCurrentState().isGameOver).toBe(true);
      expect(getKingPtState(game.getCurrentState()).playerScores).toEqual(frozen);
      expect(getKingPtState(game.getCurrentState()).gameHistory).toHaveLength(10);
    } finally {
      restore();
    }
  });
});

function seedRandom(seed: number): () => void {
  const original = Math.random;
  let state = seed >>> 0;
  Math.random = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return () => {
    Math.random = original;
  };
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function humans(game: KingPtGame): void {
  const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
  internal.state.players.forEach((player) => {
    player.type = 'human';
  });
}

function releaseEarlyEnd(game: KingPtGame): void {
  const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
  const king = internal.state.variantState?.kingPt as { waitingForEarlyEnd?: boolean; earlyEndOffered?: boolean; scoringFrozen?: boolean };
  if (!king?.waitingForEarlyEnd) return;
  king.waitingForEarlyEnd = false;
  king.earlyEndOffered = true;
  king.scoringFrozen = false;
}

function playOut(game: KingPtGame): void {
  for (let guard = 0; guard < 120; guard += 1) {
    const state = game.getCurrentState();
    if (state.waitingForRoundEnd || state.isGameOver) return;
    if (getKingPtState(state).waitingForEarlyEnd) {
      releaseEarlyEnd(game);
      continue;
    }
    if (state.waitingForTrickEnd) {
      game.finishTrick(state);
      continue;
    }
    const seat = state.currentPlayerIndex;
    const hand = state.players[seat]?.hand ?? [];
    let played = false;
    for (let card = 0; card < hand.length; card += 1) {
      if (game.canPlayCard(state, seat, card) && game.playCard(state, seat, card)) {
        played = true;
        break;
      }
    }
    if (!played) throw new Error(`no legal card for seat ${seat}`);
  }
  throw new Error('play did not finish');
}

function passAuction(game: KingPtGame): void {
  humans(game);
  for (let guard = 0; guard < 16; guard += 1) {
    const king = getKingPtState(game.getCurrentState());
    if (king.festaPhase !== 'auction' && king.festaPhase !== 'auction_result') return;
    if (king.waitingForAuctionContinue) {
      game.confirmAuctionContinue();
      humans(game);
      continue;
    }
    const seat = game.getCurrentAuctionPlayer(king);
    if (seat == null) return;
    game.submitAuctionPass(seat);
  }
}
