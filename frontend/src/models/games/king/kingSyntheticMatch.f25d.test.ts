import { KingPtGame, festaOwner, gameLeader, getKingPtState } from '../KingPtGame';
import { isLegalKingBidAmount } from './kingAuction';
import { KING_TOTAL_NEGATIVE, KING_TOTAL_POSITIVE } from './kingContracts';
import { buildKingScoreSheet } from './kingScoreSheet';
import { isKingSyntheticPreset } from './kingSyntheticMode';
import {
  resolveBuyerModalityAvailability,
  resolveFallbackActionsAvailability
} from './kingFestaActionAvailability';

const NAMES = ['P1', 'P2', 'P3', 'P4'];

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

function playOut(game: KingPtGame): void {
  for (let guard = 0; guard < 80; guard++) {
    const state = game.getCurrentState();
    if (state.waitingForRoundEnd || state.isGameOver) return;
    if (state.waitingForTrickEnd) {
      game.finishTrick(state);
      continue;
    }
    const seat = state.currentPlayerIndex;
    const hand = state.players[seat]?.hand ?? [];
    let played = false;
    for (let card = 0; card < hand.length; card++) {
      if (game.canPlayCard(state, seat, card) && game.playCard(state, seat, card)) {
        played = true;
        break;
      }
    }
    if (!played) throw new Error(`no legal card for seat ${seat}`);
  }
  throw new Error('play did not finish');
}

function drainAuctionVoices(game: KingPtGame): void {
  humans(game);
  for (let guard = 0; guard < 16; guard++) {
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

function bidCurrent(game: KingPtGame, bidType: 'positive' | 'null', amount: number): boolean {
  humans(game);
  const king = getKingPtState(game.getCurrentState());
  const seat = game.getCurrentAuctionPlayer(king);
  if (seat == null || king.waitingForAuctionContinue) return false;
  const before = JSON.stringify(king.bestBid);
  game.submitAuctionBid(seat, bidType, amount);
  const after = getKingPtState(game.getCurrentState());
  return JSON.stringify(after.bestBid) !== before;
}

describe('F2.5D King Sintético match', () => {
  const restore = seedRandom(20261211);

  afterAll(() => {
    restore();
  });

  it('plays one negative hand and four festas to a zero sum', () => {
    const game = new KingPtGame();
    const opened = game.initialize(NAMES, {
      localPlayerIndex: 0,
      rulesPresetId: 'king-pt-synthetic'
    });
    const reveal = getKingPtState(opened);
    expect(reveal.phase).toBe('koh_reveal');
    expect(reveal.kohReveal?.sequence.some((step) => step.card.rank === 'K' && step.card.suit === 'hearts')).toBe(
      true
    );
    const kohCard = reveal.kohReveal!.sequence.find(
      (step) => step.card.rank === 'K' && step.card.suit === 'hearts'
    )!;
    expect(reveal.kohPlayerIndex).toBe(kohCard.playerIndex);

    game.confirmKohReveal();
    const dealt = game.getCurrentState();
    const king = getKingPtState(dealt);
    const koh = king.kohPlayerIndex;
    expect(isKingSyntheticPreset(dealt.variantState?.rulesPresetId as string)).toBe(true);
    expect(king.syntheticAllNegatives).toBe(true);
    expect(king.gameIndex).toBe(0);
    expect(dealt.dealerIndex).toBe((koh + 1) % 4);
    expect(dealt.currentPlayerIndex).toBe(gameLeader(koh, 0));
    expect(gameLeader(koh, 0)).toBe((koh + 2) % 4);
    const cards = dealt.players.flatMap((player) => player.hand);
    expect(cards).toHaveLength(52);
    expect(new Set(cards.map((card) => `${card.suit}${card.rank}`)).size).toBe(52);
    expect(dealt.players.every((player) => player.hand.length === 13)).toBe(true);

    const leader = dealt.players[dealt.currentPlayerIndex];
    if (leader.hand.some((card) => card.suit !== 'hearts')) {
      const heart = leader.hand.findIndex((card) => card.suit === 'hearts');
      if (heart >= 0) expect(game.canPlayCard(dealt, dealt.currentPlayerIndex, heart)).toBe(false);
    }

    playOut(game);
    const negatives = getKingPtState(game.getCurrentState());
    expect(negatives.trickNumber).toBe(13);
    expect(negatives.gameHistory).toHaveLength(1);
    expect(negatives.gameHistory[0].gameIndex).toBe(0);
    expect(negatives.showScorePopup).toBe('synthetic_complete');
    expect(sum(negatives.lastRoundDeltas)).toBe(-KING_TOTAL_NEGATIVE);
    expect(sum(negatives.playerScores)).toBe(-KING_TOTAL_NEGATIVE);
    const frozen = [...negatives.playerScores];
    game.finishTrick(game.getCurrentState());
    expect(getKingPtState(game.getCurrentState()).playerScores).toEqual(frozen);
    expect(getKingPtState(game.getCurrentState()).gameHistory).toHaveLength(1);

    game.promoteSyntheticRoundComplete();
    game.continueToNextRound(game.getCurrentState());
    const firstFesta = getKingPtState(game.getCurrentState());
    expect(firstFesta.gameIndex).toBe(6);
    expect(firstFesta.syntheticAllNegatives).toBe(false);
    expect(isKingSyntheticPreset(game.getCurrentState().variantState?.rulesPresetId as string)).toBe(true);
    expect(firstFesta.festaPhase).toBe('auction');
    expect(firstFesta.festaOwnerIndex).toBe(festaOwner(koh, 6));
    expect(game.getCurrentState().players.every((player) => player.hand.length === 13)).toBe(true);

    const indexes = [0];

    // Festa 1 — illegal 4 nulls, all pass, beneficiary 4×3×3.
    humans(game);
    const bidder = game.getCurrentAuctionPlayer(getKingPtState(game.getCurrentState()));
    expect(isLegalKingBidAmount('null', 4)).toBe(false);
    game.submitAuctionBid(bidder!, 'null', 4);
    expect(getKingPtState(game.getCurrentState()).bestBid).toBeNull();
    drainAuctionVoices(game);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('fallback');
    expect(
      resolveFallbackActionsAvailability(null, 'pt', getKingPtState(game.getCurrentState()).highestEquivalentValue)
        .fourByThree.enabled
    ).toBe(true);
    game.chooseFallback('four_by_three');
    let state = game.getCurrentState();
    let after = getKingPtState(state);
    expect(state.waitingForRoundEnd).toBe(true);
    expect(after.phase).not.toBe('festa_play');
    expect(sum(after.lastRoundDeltas)).toBe(325);
    const after433 = [...after.playerScores];
    game.chooseFallback('four_by_three');
    game.finishTrick(game.getCurrentState());
    expect(getKingPtState(game.getCurrentState()).playerScores).toEqual(after433);
    indexes.push(after.gameIndex);

    // Festa 2 — 5 positives, equal bid without preference rejected, played as nulls.
    game.continueToNextRound(game.getCurrentState());
    humans(game);
    expect(bidCurrent(game, 'positive', 5)).toBe(true);
    game.confirmAuctionContinue();
    humans(game);
    expect(bidCurrent(game, 'positive', 5)).toBe(false);
    expect(bidCurrent(game, 'positive', 6)).toBe(true);
    drainAuctionVoices(game);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('negotiation');
    game.acceptContract();
    humans(game);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('modality');
    expect(getKingPtState(game.getCurrentState()).activeContract).toMatchObject({
      bidType: 'positive',
      amount: 6
    });
    game.chooseFallback('nulos');
    game.confirmFestaSetup();
    playOut(game);
    after = getKingPtState(game.getCurrentState());
    expect(sum(after.lastRoundDeltas)).toBe(325);
    expect(after.gameHistory).toHaveLength(3);
    const played = [...after.playerScores];
    game.finishTrick(game.getCurrentState());
    expect(getKingPtState(game.getCurrentState()).playerScores).toEqual(played);
    indexes.push(after.gameIndex);

    // Festa 3 — 3 nulls beat 8 positives; buyer 4×3×3 keeps the transfer.
    game.continueToNextRound(game.getCurrentState());
    humans(game);
    expect(bidCurrent(game, 'positive', 8)).toBe(true);
    game.confirmAuctionContinue();
    humans(game);
    expect(bidCurrent(game, 'null', 3)).toBe(true);
    drainAuctionVoices(game);
    const standing = getKingPtState(game.getCurrentState()).bestBid;
    expect(standing).toMatchObject({ bidType: 'null', amount: 3 });
    game.acceptContract();
    humans(game);
    const contract = getKingPtState(game.getCurrentState()).activeContract!;
    expect(resolveBuyerModalityAvailability(contract).fourByThree.enabled).toBe(true);
    expect(resolveBuyerModalityAvailability(contract).nulos.enabled).toBe(true);
    game.chooseFallback('four_by_three');
    after = getKingPtState(game.getCurrentState());
    expect(sum(after.lastRoundDeltas)).toBe(325);
    expect(after.lastRoundDeltas[contract.beneficiaryIndex] - 75).toBe(225);
    expect(after.lastRoundDeltas[contract.bidderIndex] - 100).toBe(-225);
    indexes.push(after.gameIndex);

    // Festa 4 — 8 positives force the sale and forbid nulls.
    game.continueToNextRound(game.getCurrentState());
    humans(game);
    expect(bidCurrent(game, 'positive', 8)).toBe(true);
    drainAuctionVoices(game);
    expect(getKingPtState(game.getCurrentState()).bestBid).toMatchObject({
      bidType: 'positive',
      amount: 8
    });
    const beforeReject = getKingPtState(game.getCurrentState()).festaPhase;
    game.rejectContract();
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe(beforeReject);
    game.acceptContract();
    humans(game);
    const forced = getKingPtState(game.getCurrentState()).activeContract!;
    expect(resolveBuyerModalityAvailability(forced).nulos.enabled).toBe(false);
    game.chooseFallback('nulos');
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('modality');
    game.chooseFallback('trump');
    game.confirmFestaSetup();
    playOut(game);
    after = getKingPtState(game.getCurrentState());
    expect(sum(after.lastRoundDeltas)).toBe(325);
    expect(after.gameHistory.map((row) => row.gameIndex)).toEqual([0, 6, 7, 8, 9]);
    expect(indexes).toEqual([0, 6, 7, 8]);
    expect(game.getCurrentState().isGameOver).toBe(true);
    expect(game.getCurrentState().winner).toBeNull();
    const matchResult = game.getCurrentState().matchResult;
    expect(matchResult?.kind).toBe('individual');
    if (matchResult?.kind === 'individual') {
      const max = Math.max(...after.playerScores);
      expect(matchResult.winnerSeats).toEqual(
        after.playerScores.flatMap((score, seat) => (score === max ? [seat] : []))
      );
    }
    const frozenScores = [...after.playerScores];
    game.finishTrick(game.getCurrentState());
    game.continueToNextRound(game.getCurrentState());
    game.chooseFallback('four_by_three');
    expect(game.getCurrentState().isGameOver).toBe(true);
    expect(getKingPtState(game.getCurrentState()).playerScores).toEqual(frozenScores);
    expect(getKingPtState(game.getCurrentState()).gameHistory).toHaveLength(5);
    expect(sum(after.playerScores)).toBe(0);
    const festaDeltas = after.gameHistory.slice(1).reduce((total, row) => total + sum(row.deltas), 0);
    expect(festaDeltas).toBe(KING_TOTAL_POSITIVE);
    expect(sum(after.gameHistory[0].deltas)).toBe(-KING_TOTAL_NEGATIVE);

    const sheet = buildKingScoreSheet(game.getCurrentState(), 'pt');
    expect(sheet.rows.map((row) => row.gameIndex)).toEqual([0, 6, 7, 8, 9]);
    expect(sheet.rows.every((row) => row.isCompleted)).toBe(true);
    expect(sheet.rows[0].label).toContain('Sintético');
    expect(sheet.rows[1].label).toContain('2/5');
    expect(sheet.rows[4].label).toContain('5/5');
    expect(sheet.rows.some((row) => row.label.includes('/10'))).toBe(false);
    expect(sheet.totals).toEqual(after.playerScores);
    expect(sum(sheet.totals)).toBe(0);
  });
});
