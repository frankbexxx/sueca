import { KingPtGame, getKingPtState } from '../KingPtGame';
import { KingBid, KingFestaChoice } from './kingContracts';
import { auctionBidderOrder, bidAbsoluteValue, isLegalKingBidAmount } from './kingAuction';
import { resolveBuyerModalityAvailability, resolveKingFestaUiView } from './kingFestaActionAvailability';
import { sumScores } from './kingScoring';

const NAMES = ['P0', 'P1', 'P2', 'P3'];

function enterNegotiation(game: KingPtGame, bid: KingBid): void {
  game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0 });
  game.confirmKohReveal();
  const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
  const king = getKingPtState(internal.state);
  king.gameIndex = 6;
  king.phase = 'festa_setup';
  king.festaOwnerIndex = 0;
  king.festaPhase = 'negotiation';
  king.bestBid = { ...bid };
  king.standingBid = { ...bid };
  king.requestedBid = null;
  king.activeContract = null;
  king.eightOrNullsPending = false;
  king.waitingForFallback = false;
  king.waitingForFestaSetup = false;
  king.highestEquivalentValue = bidEquivalent(bid);
  king.pauseFestaAiForDev = true;
  king.playerScores = [0, 0, 0, 0];
  internal.state.waitingForRoundStart = true;
  internal.state.players.forEach((player) => {
    player.type = 'human';
  });
  internal.state.variantState = { ...internal.state.variantState, kingPt: king };
}

function bidEquivalent(bid: KingBid): number {
  return bid.bidType === 'positive' ? bid.amount : bid.amount * 3;
}

function accept(game: KingPtGame, bid: KingBid): void {
  enterNegotiation(game, bid);
  game.acceptContract();
}

function snap(game: KingPtGame): string {
  return JSON.stringify(getKingPtState(game.getCurrentState()));
}

function choose(game: KingPtGame, choice: KingFestaChoice): void {
  game.chooseFallback(choice);
}

function playOut(game: KingPtGame, tricks: number[]): void {
  const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
  const king = getKingPtState(internal.state);
  const winner = Math.max(0, tricks.findIndex((count) => count > 0));
  const staged = [...tricks];
  staged[winner] -= 1;
  king.tricksWonThisGame = staged;
  internal.state.players.forEach((player) => {
    player.hand = [];
  });
  internal.state.waitingForTrickEnd = true;
  internal.state.nextTrickLeader = winner;
  internal.state.currentTrick = [];
  internal.state.variantState = { ...internal.state.variantState, kingPt: king };
  game.finishTrick(internal.state);
}

function playModality(game: KingPtGame, choice: KingFestaChoice, tricks: number[]): number[] {
  choose(game, choice);
  if (choice === 'trump') game.setupFesta('hearts', false, 0);
  else if (choice === 'no_trump') game.setupFesta(null, true, 0);
  else if (choice === 'nulos') game.setupFesta(null, true, 0);
  playOut(game, tricks);
  return [...getKingPtState(game.getCurrentState()).lastRoundDeltas];
}

describe('F2.5C King festa modality and scoring', () => {
  it('C01 C07 keeps the accepted offer when the modality changes', () => {
    const game = new KingPtGame();
    accept(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    const sold = getKingPtState(game.getCurrentState());
    expect(sold.festaPhase).toBe('modality');
    expect(sold.festaMode).toBeNull();
    expect(sold.activeContract).toEqual({
      bidType: 'positive',
      amount: 5,
      bidderIndex: 1,
      beneficiaryIndex: 0
    });
    choose(game, 'nulos');
    const chosen = getKingPtState(game.getCurrentState());
    expect(chosen.festaMode).toBe('negative_festa');
    expect(chosen.activeContract?.bidType).toBe('positive');
    expect(chosen.activeContract?.amount).toBe(5);
    expect(bidAbsoluteValue(chosen.activeContract!)).toBe(125);
  });

  it('C02 C04 C05 C06 lists the legal modalities and rejects nulls after 8 positives', () => {
    const five = new KingPtGame();
    accept(five, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    choose(five, 'trump');
    expect(getKingPtState(five.getCurrentState()).festaMode).toBe('positive');
    expect(getKingPtState(five.getCurrentState()).noTrumpChosen).toBe(false);

    const open = new KingPtGame();
    accept(open, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    choose(open, 'no_trump');
    expect(getKingPtState(open.getCurrentState()).noTrumpChosen).toBe(true);

    const nulls = new KingPtGame();
    accept(nulls, { bidderIndex: 1, bidType: 'null', amount: 2 });
    choose(nulls, 'trump');
    expect(getKingPtState(nulls.getCurrentState()).festaMode).toBe('positive');
    expect(getKingPtState(nulls.getCurrentState()).activeContract?.bidType).toBe('null');

    const eight = new KingPtGame();
    accept(eight, { bidderIndex: 1, bidType: 'positive', amount: 8 });
    const before = snap(eight);
    choose(eight, 'nulos');
    expect(snap(eight)).toBe(before);
    choose(eight, 'four_by_three');
    expect(getKingPtState(eight.getCurrentState()).trickNumber).toBe(13);
    expect(getKingPtState(eight.getCurrentState()).activeContract?.amount).toBe(8);
  });

  it('C03 rejects nulls after 8 positives with no state change', () => {
    const game = new KingPtGame();
    accept(game, { bidderIndex: 1, bidType: 'positive', amount: 8 });
    const before = snap(game);
    choose(game, 'nulos');
    expect(snap(game)).toBe(before);
    expect(getKingPtState(game.getCurrentState()).playerScores).toEqual([0, 0, 0, 0]);
  });

  it('C08 C09 C10 C12 example A scores positives once and sums to 325', () => {
    const game = new KingPtGame();
    accept(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    const deltas = playModality(game, 'trump', [2, 3, 4, 4]);
    expect(deltas).toEqual([175, -50, 100, 100]);
    expect(sumScores(deltas)).toBe(325);
    expect(deltas[0] - 50).toBe(125);
    expect(deltas[1] - 75).toBe(-125);
    expect(deltas[2] + deltas[3] - 200).toBe(0);
    expect(getKingPtState(game.getCurrentState()).gameHistory).toHaveLength(1);
  });

  it('C11 example B scores nulls on a positive offer', () => {
    const game = new KingPtGame();
    accept(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    const deltas = playModality(game, 'nulos', [2, 3, 4, 4]);
    expect(deltas).toEqual([300, -25, 25, 25]);
    expect(sumScores(deltas)).toBe(325);
    expect(getKingPtState(game.getCurrentState()).activeContract?.amount).toBe(5);
  });

  it('C13 examples C, D, E and the unsold null table', () => {
    const positiveAfterNulls = new KingPtGame();
    accept(positiveAfterNulls, { bidderIndex: 1, bidType: 'null', amount: 2 });
    expect(playModality(positiveAfterNulls, 'trump', [2, 7, 2, 2])).toEqual([200, 25, 50, 50]);

    const nullsAfterNulls = new KingPtGame();
    accept(nullsAfterNulls, { bidderIndex: 1, bidType: 'null', amount: 2 });
    expect(playModality(nullsAfterNulls, 'nulos', [2, 7, 2, 2])).toEqual([325, -350, 175, 175]);

    const eight = new KingPtGame();
    accept(eight, { bidderIndex: 1, bidType: 'positive', amount: 8 });
    expect(playModality(eight, 'no_trump', [1, 8, 2, 2])).toEqual([225, 0, 50, 50]);

    const unsold = new KingPtGame();
    enterNegotiation(unsold, { bidderIndex: 1, bidType: 'positive', amount: 3 });
    unsold.rejectContract();
    unsold.chooseFallback('nulos');
    unsold.setupFesta(null, true, 0);
    playOut(unsold, [5, 4, 2, 2]);
    expect(getKingPtState(unsold.getCurrentState()).lastRoundDeltas).toEqual([-50, 25, 175, 175]);
    expect(sumScores(getKingPtState(unsold.getCurrentState()).lastRoundDeltas)).toBe(325);
  });

  it('C14 C15 C16 the beneficiary keeps 4×3×3 only below 100 points', () => {
    const quiet = new KingPtGame();
    quiet.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0 });
    quiet.confirmKohReveal();
    const internal = quiet as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
    const king = getKingPtState(internal.state);
    king.gameIndex = 6;
    king.phase = 'festa_setup';
    king.festaOwnerIndex = 0;
    king.festaPhase = 'auction';
    king.auctionOrder = auctionBidderOrder(0);
    king.activeBidders = [...king.auctionOrder];
    king.passedBidders = [];
    king.currentBidder = king.auctionOrder[0];
    king.auctionTurnIndex = 0;
    king.standingBid = null;
    king.bestBid = null;
    king.highestEquivalentValue = 0;
    king.pauseFestaAiForDev = true;
    king.playerScores = [0, 0, 0, 0];
    internal.state.players.forEach((player) => {
      player.type = 'human';
    });
    internal.state.variantState = { ...internal.state.variantState, kingPt: king };
    for (const seat of auctionBidderOrder(0)) {
      quiet.submitAuctionPass(seat);
      quiet.confirmAuctionContinue();
    }
    expect(getKingPtState(quiet.getCurrentState()).waitingForFallback).toBe(true);
    quiet.chooseFallback('four_by_three');
    expect(getKingPtState(quiet.getCurrentState()).playerScores).toEqual([100, 75, 75, 75]);

    const kept = new KingPtGame();
    enterNegotiation(kept, { bidderIndex: 1, bidType: 'positive', amount: 3 });
    kept.rejectContract();
    kept.chooseFallback('four_by_three');
    expect(getKingPtState(kept.getCurrentState()).playerScores).toEqual([100, 75, 75, 75]);

    const strong = new KingPtGame();
    enterNegotiation(strong, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    strong.rejectContract();
    const blocked = snap(strong);
    strong.chooseFallback('four_by_three');
    expect(snap(strong)).toBe(blocked);
  });

  it('C17 C18 C19 C20 example F lets the buyer finish 4×3×3 with the full transfer', () => {
    const game = new KingPtGame();
    accept(game, { bidderIndex: 1, bidType: 'null', amount: 3 });
    const hands = game.getCurrentState().players.map((player) => player.hand.length);
    choose(game, 'four_by_three');
    const done = getKingPtState(game.getCurrentState());
    const state = game.getCurrentState();
    expect(done.playerScores).toEqual([300, -125, 75, 75]);
    expect(sumScores(done.playerScores)).toBe(325);
    expect(done.tricksWonThisGame).toEqual([3, 4, 3, 3]);
    expect(done.tricksWonThisGame.reduce((sum, tricks) => sum + tricks, 0)).toBe(13);
    expect(done.phase).not.toBe('festa_play');
    expect(done.trickNumber).toBe(13);
    expect(state.currentTrick).toEqual([]);
    expect(state.trumpSuit).toBeNull();
    expect(state.players.map((player) => player.hand.length)).toEqual(hands);
    expect(game.canPlayCard(state, 0, 0)).toBe(false);
    expect(done.gameHistory).toHaveLength(1);
    expect(done.activeContract?.amount).toBe(3);
  });

  it('C21 C22 a second settlement and a second modality do nothing', () => {
    const played = new KingPtGame();
    accept(played, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    playModality(played, 'trump', [2, 3, 4, 4]);
    const after = snap(played);
    const internal = played as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
    internal.state.waitingForTrickEnd = true;
    played.finishTrick(internal.state);
    expect(snap(played)).toBe(after);
    expect(getKingPtState(played.getCurrentState()).gameHistory).toHaveLength(1);

    const modality = new KingPtGame();
    accept(modality, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    choose(modality, 'nulos');
    const chosen = snap(modality);
    choose(modality, 'trump');
    choose(modality, 'four_by_three');
    expect(snap(modality)).toBe(chosen);
  });

  it('C23 continues to the next festa once', () => {
    const game = new KingPtGame();
    accept(game, { bidderIndex: 1, bidType: 'null', amount: 3 });
    choose(game, 'four_by_three');
    expect(game.getCurrentState().waitingForRoundEnd).toBe(true);
    game.continueToNextRound(game.getCurrentState());
    const next = getKingPtState(game.getCurrentState());
    expect(next.gameIndex).toBe(7);
    expect(next.festaPhase).toBe('auction');
    expect(next.playerScores).toEqual([300, -125, 75, 75]);
    expect(next.activeContract).toBeNull();
  });

  it('C24 the buyer sheet matches the legal modalities', () => {
    const eight = resolveBuyerModalityAvailability({ bidType: 'positive', amount: 8 });
    expect(eight.trump.enabled).toBe(true);
    expect(eight.noTrump.enabled).toBe(true);
    expect(eight.fourByThree.enabled).toBe(true);
    expect(eight.nulos.enabled).toBe(false);
    const three = resolveBuyerModalityAvailability({ bidType: 'null', amount: 3 });
    expect(three.nulos.enabled).toBe(true);
    expect(
      resolveKingFestaUiView(
        {
          festaPhase: 'modality',
          festaOwnerIndex: 0,
          benefitOwnerIndex: 1,
          auctionOrder: [1, 2, 3],
          auctionTurnIndex: 0,
          bestBid: { bidderIndex: 1, bidType: 'positive', amount: 8 },
          requestedBid: null,
          eightOrNullsPending: false,
          eightOrNullsTarget: null,
          waitingForFallback: false,
          waitingForFestaSetup: false
        },
        1
      )
    ).toBe('modality_buyer');
  });

  it('C25 the buyer AI chooses a previously legal modality and reaches play', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 8 });
    const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
    const king = getKingPtState(internal.state);
    king.pauseFestaAiForDev = false;
    internal.state.players[1].type = 'ai';
    internal.state.variantState = { ...internal.state.variantState, kingPt: king };
    game.acceptContract();
    const played = getKingPtState(game.getCurrentState());
    expect(played.phase).toBe('festa_play');
    expect(played.festaMode).toBe('positive');
    expect(played.activeContract?.bidType).toBe('positive');
    expect(played.activeContract?.amount).toBe(8);
  });

  it('C26 C27 keeps the auction limits and does not start play on accept', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0 });
    game.confirmKohReveal();
    const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
    const king = getKingPtState(internal.state);
    king.gameIndex = 6;
    king.phase = 'festa_setup';
    king.festaOwnerIndex = 0;
    king.festaPhase = 'auction';
    king.auctionOrder = auctionBidderOrder(0);
    king.activeBidders = [...king.auctionOrder];
    king.passedBidders = [];
    king.currentBidder = 1;
    king.auctionTurnIndex = 0;
    king.standingBid = null;
    king.bestBid = null;
    king.highestEquivalentValue = 0;
    king.pauseFestaAiForDev = true;
    internal.state.players.forEach((player) => {
      player.type = 'human';
    });
    internal.state.variantState = { ...internal.state.variantState, kingPt: king };
    expect(isLegalKingBidAmount('null', 4)).toBe(false);
    const before = snap(game);
    game.submitAuctionBid(1, 'null', 4);
    expect(snap(game)).toBe(before);
    game.submitAuctionBid(1, 'null', 3);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('auction_result');

    const sold = new KingPtGame();
    accept(sold, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    expect(getKingPtState(sold.getCurrentState()).phase).toBe('festa_setup');
    expect(sold.getCurrentState().currentTrick).toEqual([]);
  });
});
