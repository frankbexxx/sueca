import { KingPtGame, getKingPtState } from '../KingPtGame';
import {
  auctionBidderOrder,
  isLegalKingBidAmount,
  minBidToBeat
} from './kingAuction';

const NAMES = ['P0', 'P1', 'P2', 'P3'];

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
  king.auctionPlayerActions = {};
  king.auctionHistory = [];
  king.waitingForAuctionContinue = false;
  king.pauseFestaAiForDev = false;
  internal.state.waitingForRoundStart = true;
  internal.state.players.forEach((p) => {
    p.type = 'human';
  });
  internal.state.variantState = { ...internal.state.variantState, kingPt: king };
}

function snap(game: KingPtGame): string {
  return JSON.stringify(getKingPtState(game.getCurrentState()));
}

describe('F2.5B.1 King auction engine', () => {
  const order = auctionBidderOrder(0);
  const [p1, p2, p3] = order;

  it('accepts only integer positives 1–8 and nulls 1–3', () => {
    for (let n = 1; n <= 8; n++) expect(isLegalKingBidAmount('positive', n)).toBe(true);
    for (let n = 1; n <= 3; n++) expect(isLegalKingBidAmount('null', n)).toBe(true);
    expect(isLegalKingBidAmount('positive', 0)).toBe(false);
    expect(isLegalKingBidAmount('positive', 9)).toBe(false);
    expect(isLegalKingBidAmount('null', 0)).toBe(false);
    expect(isLegalKingBidAmount('null', 4)).toBe(false);
    expect(isLegalKingBidAmount('positive', 1.5)).toBe(false);
    expect(isLegalKingBidAmount('null', Number.NaN)).toBe(false);
  });

  it('lets 3 nulls beat 8 positives, including the minimum hint', () => {
    const standing = { bidderIndex: p1, bidType: 'positive' as const, amount: 8 };
    expect(minBidToBeat(standing, order, p2)).toEqual({
      bidderIndex: p2,
      bidType: 'null',
      amount: 3
    });
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 8);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('auction');
    game.confirmAuctionContinue();
    game.submitAuctionBid(p2, 'null', 3);
    const won = getKingPtState(game.getCurrentState());
    expect(won.bestBid).toEqual({ bidderIndex: p2, bidType: 'null', amount: 3 });
    expect(won.festaPhase).toBe('auction');
    expect(won.currentBidder).toBe(p1);
  });

  it('lets superior preference match or convert, and rejects an equal bid without it', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 1);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p2, 'positive', 3);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p3);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p1, 'null', 1);
    expect(getKingPtState(game.getCurrentState()).bestBid).toEqual({
      bidderIndex: p1,
      bidType: 'null',
      amount: 1
    });

    const game6 = new KingPtGame();
    enterHumanAuction(game6);
    game6.submitAuctionBid(p1, 'positive', 1);
    game6.confirmAuctionContinue();
    game6.submitAuctionBid(p2, 'positive', 6);
    game6.confirmAuctionContinue();
    game6.submitAuctionPass(p3);
    game6.confirmAuctionContinue();
    game6.submitAuctionBid(p1, 'null', 2);
    expect(getKingPtState(game6.getCurrentState()).bestBid).toEqual({
      bidderIndex: p1,
      bidType: 'null',
      amount: 2
    });

    const gameNo = new KingPtGame();
    enterHumanAuction(gameNo);
    gameNo.submitAuctionBid(p1, 'positive', 3);
    gameNo.confirmAuctionContinue();
    const before = snap(gameNo);
    gameNo.submitAuctionBid(p2, 'null', 1);
    expect(snap(gameNo)).toBe(before);
    expect(getKingPtState(gameNo.getCurrentState()).highestEquivalentValue).toBe(3);
    expect(getKingPtState(gameNo.getCurrentState()).auctionHistory).toHaveLength(1);
  });

  it('rejects an invalid bid without mutating history, watermark, turn or leader', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 4);
    game.confirmAuctionContinue();
    const before = snap(game);
    game.submitAuctionBid(p2, 'null', 4);
    game.submitAuctionBid(p2, 'positive', 0);
    game.submitAuctionBid(p2, 'positive', 9);
    game.submitAuctionBid(p2, 'positive', 2.5);
    expect(snap(game)).toBe(before);
  });

  it('a pass is final and a passed player cannot bid or use preference later', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionPass(p1);
    game.confirmAuctionContinue();
    const afterPass = snap(game);
    game.submitAuctionBid(p1, 'positive', 8);
    game.submitAuctionPass(p1);
    expect(snap(game)).toBe(afterPass);

    game.submitAuctionPass(p2);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p3, 'null', 3);
    const done = getKingPtState(game.getCurrentState());
    expect(done.festaPhase).toBe('auction_result');
    expect(done.bestBid?.bidderIndex).toBe(p3);
    expect(done.passedBidders).toEqual(expect.arrayContaining([p1, p2]));
  });

  it('rejects a pass or bid that would withdraw the standing offer', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 4);
    const internal = game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
    const king = getKingPtState(internal.state);
    king.currentBidder = p1;
    king.waitingForAuctionContinue = false;
    internal.state.variantState = { ...internal.state.variantState, kingPt: king };
    const before = snap(game);
    game.submitAuctionPass(p1);
    game.submitAuctionBid(p1, 'positive', 5);
    expect(snap(game)).toBe(before);
    expect(getKingPtState(game.getCurrentState()).bestBid?.bidderIndex).toBe(p1);
    expect(getKingPtState(game.getCurrentState()).passedBidders).not.toContain(p1);
  });

  it('skips the standing leader and lets that player bid again after being overtaken', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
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
    expect(back.auctionHistory.filter((e) => e.seat === p1 && e.action === 'bid')).toHaveLength(2);
  });

  it('closes immediately when first preference bids 3 nulls', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'null', 3);
    const done = getKingPtState(game.getCurrentState());
    expect(done.festaPhase).toBe('auction_result');
    expect(done.bestBid).toEqual({ bidderIndex: p1, bidType: 'null', amount: 3 });
    expect(done.auctionHistory).toHaveLength(1);
    expect(done.passedBidders).toEqual([]);
  });

  it('keeps the auction open when third preference bids 3 nulls and better preference remains', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 1);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p2, 'positive', 2);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p3, 'null', 3);
    const open = getKingPtState(game.getCurrentState());
    expect(open.festaPhase).toBe('auction');
    expect(open.bestBid?.bidderIndex).toBe(p3);
    expect(open.currentBidder).toBe(p1);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p1, 'null', 3);
    const taken = getKingPtState(game.getCurrentState());
    expect(taken.bestBid).toEqual({ bidderIndex: p1, bidType: 'null', amount: 3 });
    expect(taken.festaPhase).toBe('auction_result');
  });

  it('keeps 8 positives open so an active rival can bid 3 nulls', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 8);
    const open = getKingPtState(game.getCurrentState());
    expect(open.festaPhase).toBe('auction');
    expect(open.currentBidder).toBe(p2);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p2, 'null', 3);
    expect(getKingPtState(game.getCurrentState()).bestBid?.bidderIndex).toBe(p2);
  });

  it('all pass with no bids still reaches the no-buyer fallback', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionPass(p1);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p2);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p3);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('auction_result');
    expect(getKingPtState(game.getCurrentState()).bestBid).toBeNull();
    game.confirmAuctionContinue();
    expect(getKingPtState(game.getCurrentState()).fallbackReason).toBe('no_bids');
  });

  it('closes on the standing offer when every rival passes', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 2);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p2);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p3);
    const done = getKingPtState(game.getCurrentState());
    expect(done.festaPhase).toBe('auction_result');
    expect(done.bestBid).toEqual({ bidderIndex: p1, bidType: 'positive', amount: 2 });
    expect(done.passedBidders).not.toContain(p1);
    game.confirmAuctionContinue();
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('negotiation');
    expect(getKingPtState(game.getCurrentState()).bestBid?.bidderIndex).toBe(p1);
  });

  it('keeps one winner and the history of earlier legal bids', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 2);
    game.confirmAuctionContinue();
    game.submitAuctionBid(p2, 'positive', 5);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p3);
    game.confirmAuctionContinue();
    game.submitAuctionPass(p1);
    const done = getKingPtState(game.getCurrentState());
    expect(done.bestBid).toEqual({ bidderIndex: p2, bidType: 'positive', amount: 5 });
    expect(done.standingBid).toEqual(done.bestBid);
    expect(done.auctionHistory.map((e) => e.seat)).toEqual([p1, p2, p3, p1]);
    expect(done.highestEquivalentValue).toBe(5);
    game.confirmAuctionContinue();
    expect(getKingPtState(game.getCurrentState()).bestBid?.bidderIndex).toBe(p2);
  });

  it('ignores a duplicate bid while the previous voice is still waiting', () => {
    const game = new KingPtGame();
    enterHumanAuction(game);
    game.submitAuctionBid(p1, 'positive', 3);
    const before = snap(game);
    game.submitAuctionBid(p1, 'positive', 4);
    game.submitAuctionBid(p2, 'positive', 4);
    expect(snap(game)).toBe(before);
    expect(getKingPtState(game.getCurrentState()).auctionHistory).toHaveLength(1);
  });
});
