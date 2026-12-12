import { KingPtGame, getKingPtState } from '../KingPtGame';
import { KingBid } from './kingContracts';
import { auctionBidderOrder, bidAbsoluteValue } from './kingAuction';
import { readKingRulesPresetId } from './kingSyntheticMode';

const NAMES = ['P0', 'P1', 'P2', 'P3'];
const PRESET = 'king-pt-synthetic';

function enterNegotiation(game: KingPtGame, bid: KingBid, owner = 0): void {
  game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0, rulesPresetId: PRESET });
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
  king.syntheticAllNegatives = false;
  internal.state.waitingForRoundStart = true;
  internal.state.players.forEach((player) => {
    player.type = 'human';
  });
  internal.state.variantState = { ...internal.state.variantState, kingPt: king, rulesPresetId: PRESET };
}

function enterHumanAuction(game: KingPtGame): void {
  game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0, rulesPresetId: PRESET });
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
  king.syntheticAllNegatives = false;
  internal.state.waitingForRoundStart = true;
  internal.state.players.forEach((player) => {
    player.type = 'human';
  });
  internal.state.variantState = { ...internal.state.variantState, kingPt: king, rulesPresetId: PRESET };
}

function snap(game: KingPtGame): string {
  return JSON.stringify(getKingPtState(game.getCurrentState()));
}

describe('F2.6B King Sintético B8 B9 B13', () => {
  it('B8 a refusal and a lower offer leave the standing offer', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 5 });
    game.requestHigherBid('positive', 7);
    game.respondToHigherBid(false);
    expect(getKingPtState(game.getCurrentState()).bestBid).toEqual({
      bidderIndex: 1,
      bidType: 'positive',
      amount: 5
    });
    expect(getKingPtState(game.getCurrentState()).requestedBid).toBeNull();

    const held = new KingPtGame();
    enterNegotiation(held, { bidderIndex: 1, bidType: 'positive', amount: 6 });
    const before = snap(held);
    held.requestHigherBid('positive', 5);
    held.respondToHigherBid(false);
    expect(snap(held)).toBe(before);
    expect(readKingRulesPresetId(held.getCurrentState())).toBe(PRESET);
  });

  it('B9 refusing 8 or nulls keeps the standing offer for a later accept', () => {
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
    game.acceptContract();
    const sold = getKingPtState(game.getCurrentState());
    expect(sold.activeContract?.amount).toBe(5);
    expect(sold.activeContract?.bidType).toBe('positive');
    expect(bidAbsoluteValue(sold.activeContract!)).toBe(125);
    expect(readKingRulesPresetId(game.getCurrentState())).toBe(PRESET);
  });

  it('B13 skips the standing leader and lets that player bid again after being overtaken', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    const order = getKingPtState(game.getCurrentState()).auctionOrder;
    const p1 = order[0];
    const p2 = order[1];
    const p3 = order[2];
    game.submitAuctionBid(p1, 'positive', 2);
    expect(getKingPtState(game.getCurrentState()).currentBidder).toBe(p2);
    expect(getKingPtState(game.getCurrentState()).currentBidder).not.toBe(p1);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p2, 'positive', 4);
    expect(getKingPtState(game.getCurrentState()).currentBidder).toBe(p3);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p3);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p1, 'positive', 5);
    const back = getKingPtState(game.getCurrentState());
    expect(back.bestBid).toEqual({ bidderIndex: p1, bidType: 'positive', amount: 5 });
    expect(back.currentBidder).not.toBe(p1);
    expect(back.auctionHistory.filter((entry) => entry.seat === p1 && entry.action === 'bid')).toHaveLength(2);
    expect(readKingRulesPresetId(game.getCurrentState())).toBe(PRESET);
  });
});
