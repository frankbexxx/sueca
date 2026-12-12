import { vi } from 'vitest';
import { KingPtGame, getKingPtState } from '../KingPtGame';
import { KingBid } from './kingContracts';
import { auctionBidderOrder, bidAbsoluteValue, isLegalKingBidAmount } from './kingAuction';

const NAMES = ['P0', 'P1', 'P2', 'P3'];

function enterNegotiation(game: KingPtGame, bid: KingBid, owner = 0): void {
  game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0 });
  game.confirmKohReveal();
  const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
  const king = getKingPtState(internal.state);
  king.gameIndex = 6;
  king.phase = 'festa_setup';
  king.festaOwnerIndex = owner;
  king.festaPhase = 'negotiation';
  king.bestBid = { ...bid };
  king.standingBid = { ...bid };
  king.requestedBid = null;
  king.activeContract = null;
  king.eightOrNullsPending = false;
  king.eightOrNullsTarget = null;
  king.waitingForFallback = false;
  king.waitingForFestaSetup = false;
  king.highestEquivalentValue = bid.bidType === 'positive' ? bid.amount : bid.amount * 3;
  king.pauseFestaAiForDev = true;
  internal.state.waitingForRoundStart = true;
  internal.state.players.forEach((p) => {
    p.type = 'human';
  });
  internal.state.variantState = { ...internal.state.variantState, kingPt: king };
}

function enterHumanAuction(game: KingPtGame): void {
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
  king.currentBidder = king.auctionOrder[0];
  king.auctionTurnIndex = 0;
  king.standingBid = null;
  king.bestBid = null;
  king.highestEquivalentValue = 0;
  king.auctionHistory = [];
  king.waitingForAuctionContinue = false;
  king.pauseFestaAiForDev = true;
  internal.state.waitingForRoundStart = true;
  internal.state.players.forEach((p) => {
    p.type = 'human';
  });
  internal.state.variantState = { ...internal.state.variantState, kingPt: king };
}

function snap(game: KingPtGame): string {
  return JSON.stringify(getKingPtState(game.getCurrentState()));
}

function agree(game: KingPtGame, bidType: KingBid['bidType'], amount: number): void {
  game.respondToHigherBid(true, bidType, amount);
}

describe('F2.5B.2 King negotiation', () => {
  it('N01 accepts the standing offer once and opens the festa', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    game.acceptContract();
    const sold = getKingPtState(game.getCurrentState());
    expect(sold.activeContract).toEqual({
      bidType: 'positive',
      amount: 5,
      bidderIndex: 1,
      beneficiaryIndex: 0
    });
    expect(sold.festaPhase).toBe('modality');
    expect(sold.festaMode).toBeNull();
    expect(sold.waitingForFestaSetup).toBe(false);
    expect(sold.benefitOwnerIndex).toBe(1);
  });

  it('N02 N03 N10 refusal of 8-or-nulls keeps 5 positives for a later accept', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    game.declareEightOrNulls();
    const pending = snap(game);
    game.requestHigherBid('positive', 4);
    expect(snap(game)).toBe(pending);
    game.respondEightOrNulls(1, false);
    const kept = getKingPtState(game.getCurrentState());
    expect(kept.festaPhase).toBe('negotiation');
    expect(kept.bestBid).toEqual({ bidderIndex: 1, bidType: 'positive', amount: 5 });
    expect(kept.eightOrNullsPending).toBe(false);
    expect(kept.activeContract).toBeNull();
    game.acceptContract();
    const sold = getKingPtState(game.getCurrentState());
    expect(sold.activeContract?.amount).toBe(5);
    expect(sold.activeContract?.bidType).toBe('positive');
    expect(bidAbsoluteValue(sold.activeContract!)).toBe(125);
  });

  it('N04 N07 a refused raise leaves the standing offer, and an agreed raise replaces it', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    game.requestHigherBid('positive', 7);
    expect(getKingPtState(game.getCurrentState()).bestBid?.amount).toBe(5);
    game.respondToHigherBid(false);
    expect(getKingPtState(game.getCurrentState()).bestBid).toEqual({
      bidderIndex: 1,
      bidType: 'positive',
      amount: 5
    });
    expect(getKingPtState(game.getCurrentState()).requestedBid).toBeNull();
    game.requestHigherBid('positive', 7);
    agree(game, 'positive', 7);
    expect(getKingPtState(game.getCurrentState()).bestBid).toEqual({
      bidderIndex: 1,
      bidType: 'positive',
      amount: 7
    });
    game.acceptContract();
    expect(getKingPtState(game.getCurrentState()).activeContract?.amount).toBe(7);
  });

  it('N05 converts 3 positives and 1 null in both directions only by agreement', () => {
    const up = new KingPtGame();
    enterNegotiation(up, { bidderIndex: 1, bidType: 'positive', amount: 3 });
    up.requestHigherBid('null', 1);
    expect(getKingPtState(up.getCurrentState()).bestBid?.bidType).toBe('positive');
    agree(up, 'null', 1);
    expect(getKingPtState(up.getCurrentState()).bestBid).toEqual({
      bidderIndex: 1,
      bidType: 'null',
      amount: 1
    });

    const down = new KingPtGame();
    enterNegotiation(down, { bidderIndex: 1, bidType: 'null', amount: 1 });
    down.requestHigherBid('positive', 3);
    expect(getKingPtState(down.getCurrentState()).bestBid?.bidType).toBe('null');
    agree(down, 'positive', 3);
    expect(getKingPtState(down.getCurrentState()).bestBid).toEqual({
      bidderIndex: 1,
      bidType: 'positive',
      amount: 3
    });
  });

  it('N06 converts 6 positives and 2 nulls in both directions only by agreement', () => {
    const toNull = new KingPtGame();
    enterNegotiation(toNull, { bidderIndex: 1, bidType: 'positive', amount: 6 });
    toNull.requestHigherBid('null', 2);
    expect(getKingPtState(toNull.getCurrentState()).bestBid?.amount).toBe(6);
    agree(toNull, 'null', 2);
    expect(getKingPtState(toNull.getCurrentState()).bestBid).toEqual({
      bidderIndex: 1,
      bidType: 'null',
      amount: 2
    });

    const toPositive = new KingPtGame();
    enterNegotiation(toPositive, { bidderIndex: 1, bidType: 'null', amount: 2 });
    toPositive.requestHigherBid('positive', 6);
    agree(toPositive, 'positive', 6);
    expect(getKingPtState(toPositive.getCurrentState()).bestBid).toEqual({
      bidderIndex: 1,
      bidType: 'positive',
      amount: 6
    });
  });

  it('N08 N09 rejects a lower offer or a withdrawal without mutating state', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 6 });
    const before = snap(game);
    game.requestHigherBid('positive', 5);
    game.requestHigherBid('null', 1);
    game.respondToHigherBid(false);
    expect(snap(game)).toBe(before);

    game.requestHigherBid('positive', 8);
    const pending = snap(game);
    game.respondToHigherBid(true, 'positive', 5);
    game.respondToHigherBid(true, 'null', 1);
    expect(snap(game)).toBe(pending);
    game.respondToHigherBid(false);
    expect(getKingPtState(game.getCurrentState()).bestBid?.amount).toBe(6);
  });

  it('N11 a 7-positive counter can be accepted, and the festa can still be kept', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    game.declareEightOrNulls();
    game.respondToHigherBid(true, 'positive', 7);
    const raised = getKingPtState(game.getCurrentState());
    expect(raised.festaPhase).toBe('negotiation');
    expect(raised.bestBid).toEqual({ bidderIndex: 1, bidType: 'positive', amount: 7 });
    expect(raised.eightOrNullsPending).toBe(false);
    game.acceptContract();
    expect(getKingPtState(game.getCurrentState()).activeContract?.amount).toBe(7);

    const keep = new KingPtGame();
    enterNegotiation(keep, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    keep.declareEightOrNulls();
    keep.respondToHigherBid(true, 'positive', 7);
    keep.rejectContract();
    const kept = getKingPtState(keep.getCurrentState());
    expect(kept.waitingForFallback).toBe(true);
    expect(kept.activeContract).toBeNull();
    expect(kept.bestBid?.amount).toBe(7);
  });

  it('N12 an auction won at 8 positives cannot be refused', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    const [p1, p2, p3] = auctionBidderOrder(0);
    game.submitAuctionBid(p1, 'positive', 8);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p2);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p3);
    game.confirmAuctionContinue();
    const open = getKingPtState(game.getCurrentState());
    expect(open.festaPhase).toBe('negotiation');
    expect(open.bestBid).toEqual({ bidderIndex: p1, bidType: 'positive', amount: 8 });
    const before = snap(game);
    game.rejectContract();
    expect(snap(game)).toBe(before);
    game.acceptContract();
    expect(getKingPtState(game.getCurrentState()).activeContract?.amount).toBe(8);
  });

  it('N13 8 positives reached in negotiation force the sale', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    game.declareEightOrNulls();
    game.respondEightOrNulls(1, true);
    const standing = getKingPtState(game.getCurrentState());
    expect(standing.festaPhase).toBe('negotiation');
    expect(standing.bestBid?.amount).toBe(8);
    expect(standing.activeContract).toBeNull();
    const before = snap(game);
    game.rejectContract();
    expect(snap(game)).toBe(before);
    game.acceptContract();
    expect(getKingPtState(game.getCurrentState()).activeContract).toEqual({
      bidType: 'positive',
      amount: 8,
      bidderIndex: 1,
      beneficiaryIndex: 0
    });
  });

  it('N14 N15 3 nulls never force the sale, including after beating 8 positives', () => {
    const direct = new KingPtGame();
    enterNegotiation(direct, { bidderIndex: 1, bidType: 'null', amount: 3 });
    direct.rejectContract();
    expect(getKingPtState(direct.getCurrentState()).waitingForFallback).toBe(true);
    expect(getKingPtState(direct.getCurrentState()).activeContract).toBeNull();

    const game = new KingPtGame();
    enterHumanAuction(game);
    const [p1, p2, p3] = auctionBidderOrder(0);
    game.submitAuctionBid(p1, 'positive', 8);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p2);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p3, 'null', 3);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p1);
    game.confirmAuctionContinue();
    const negotiated = getKingPtState(game.getCurrentState());
    expect(negotiated.festaPhase).toBe('negotiation');
    expect(negotiated.bestBid).toEqual({ bidderIndex: p3, bidType: 'null', amount: 3 });
    game.rejectContract();
    expect(getKingPtState(game.getCurrentState()).waitingForFallback).toBe(true);
    expect(getKingPtState(game.getCurrentState()).activeContract).toBeNull();
  });

  it('N16 only the auction winner is the buyer', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    const [p1, p2, p3] = auctionBidderOrder(0);
    game.submitAuctionBid(p1, 'positive', 2);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p2, 'positive', 4);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p3);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p1);
    game.confirmAuctionContinue();
    game.acceptContract();
    const sold = getKingPtState(game.getCurrentState());
    expect(sold.activeContract?.bidderIndex).toBe(p2);
    expect(sold.activeContract?.amount).toBe(4);
    expect(sold.auctionHistory.some((entry) => entry.seat === p1 && entry.action === 'bid')).toBe(
      true
    );
  });

  it('N17 N18 a second accept and later negotiation calls do not change the contract', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    game.acceptContract();
    const sold = snap(game);
    game.acceptContract();
    game.rejectContract();
    game.requestHigherBid('positive', 6);
    game.declareEightOrNulls();
    game.respondEightOrNulls(1, true);
    game.respondToHigherBid(true, 'positive', 6);
    expect(snap(game)).toBe(sold);
    expect(getKingPtState(game.getCurrentState()).activeContract?.amount).toBe(4);
  });

  it('N19 the beneficiary may keep the festa when the sale is not mandatory', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 2, bidType: 'positive', amount: 4 });
    game.rejectContract();
    const kept = getKingPtState(game.getCurrentState());
    expect(kept.waitingForFallback).toBe(true);
    expect(kept.fallbackReason).toBe('negotiation_failed');
    expect(kept.activeContract).toBeNull();
    game.chooseFallback('trump');
    const setup = getKingPtState(game.getCurrentState());
    expect(setup.benefitOwnerIndex).toBe(0);
    expect(setup.festaMode).toBe('positive');
    expect(setup.waitingForFestaSetup).toBe(true);
  });

  it('N20 AI answers a counter once and does not raise the same request again', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
    const king = getKingPtState(internal.state);
    king.pauseFestaAiForDev = false;
    king.requestedBid = { bidderIndex: 1, bidType: 'positive', amount: 6 };
    king.festaPhase = 'negotiation_counter';
    internal.state.players[0].type = 'human';
    internal.state.players[1].type = 'ai';
    internal.state.variantState = { ...internal.state.variantState, kingPt: king };
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    game.tickFestaAi();
    random.mockRestore();
    const done = getKingPtState(game.getCurrentState());
    expect(done.festaPhase).toBe('negotiation');
    expect(done.requestedBid).toBeNull();
    expect(done.bestBid).toEqual({ bidderIndex: 1, bidType: 'positive', amount: 4 });
    expect(done.activeContract).toBeNull();
    const after = snap(game);
    game.tickFestaAi();
    expect(snap(game)).toBe(after);
  });

  it('N21 keeps the auction limits, the 3-null close, and the standing leader', () => {
    expect(isLegalKingBidAmount('null', 4)).toBe(false);
    const game = new KingPtGame();
    enterHumanAuction(game);
    const [p1, p2] = auctionBidderOrder(0);
    game.submitAuctionBid(p1, 'null', 3);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('auction_result');
    expect(getKingPtState(game.getCurrentState()).bestBid?.bidderIndex).toBe(p1);
    const before = snap(game);
    game.submitAuctionPass(p1);
    game.submitAuctionBid(p2, 'positive', 8);
    expect(snap(game)).toBe(before);
  });
});
