import { KingPtGame, getKingPtState } from '../KingPtGame';
import { KingBid } from './kingContracts';
import { auctionBidderOrder } from './kingAuction';
import {
  formatFestaPlayHudDetail,
  resolveEffectiveFestaPresentation
} from './kingFestaSetupSummary';
import { buildTableRenderModel } from '../../../table/buildTableRenderModel';
import { resolveGameBoardFlow } from '../../../utils/gameFlowOrchestrator';

const NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];

function engine(game: KingPtGame) {
  return game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
}

function enterNegotiation(game: KingPtGame, bid: KingBid, owner = 0): void {
  game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0, rulesPresetId: 'king-pt-normal' });
  game.confirmKohReveal();
  const king = getKingPtState(engine(game).state);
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
  king.auctionHistory = [
    { sequence: 1, seat: bid.bidderIndex, action: 'bid', bidType: bid.bidType, amount: bid.amount }
  ];
  engine(game).state.waitingForRoundStart = true;
  engine(game).state.players.forEach((player) => {
    player.type = 'human';
  });
  engine(game).state.variantState = { ...engine(game).state.variantState, kingPt: king };
}

function present(game: KingPtGame) {
  const king = getKingPtState(game.getCurrentState());
  return resolveEffectiveFestaPresentation({
    festaOwnerIndex: king.festaOwnerIndex,
    bestBid: king.bestBid,
    activeContract: king.activeContract
  });
}

function hud(game: KingPtGame): string {
  const state = game.getCurrentState();
  const king = getKingPtState(state);
  const view = present(game);
  return formatFestaPlayHudDetail({
    bid: view.acceptedOffer,
    festaMode: king.festaMode,
    noTrump: king.noTrumpChosen,
    trump: king.chosenTrump ?? state.trumpSuit,
    locale: 'pt'
  });
}

function buyerPill(game: KingPtGame): number | null {
  const state = game.getCurrentState();
  const model = buildTableRenderModel({
    gameState: state,
    variant: 'king',
    rulesPresetId: 'king-pt-normal',
    localPlayerIndex: 0,
    usTeam: 1,
    themTeam: 2,
    boardFlow: resolveGameBoardFlow({
      gameState: state,
      variant: 'king',
      rulesPresetId: 'king-pt-normal'
    }),
    kingPt: getKingPtState(state)
  });
  return model.variantUi.king?.bidderIndex ?? null;
}

describe('F4.2E.2 effective festa after negotiation', () => {
  it('an accepted offer names the buyer and keeps the price', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    game.acceptContract();
    game.chooseFallback('trump');
    game.setupFesta('hearts', false, 1);
    const view = present(game);
    expect(view.sold).toBe(true);
    expect(view.buyerIndex).toBe(1);
    expect(view.beneficiaryIndex).toBe(0);
    expect(view.acceptedOffer).toMatchObject({ bidType: 'positive', amount: 4 });
    expect(view.auctionWinnerIndex).toBe(1);
    expect(hud(game)).toBe('4 positivas · 100 · Positivas · ♥ Copas');
    expect(buyerPill(game)).toBe(1);
    expect(getKingPtState(game.getCurrentState()).roundBreakdown.offerTransfer?.points).toBe(100);
  });

  it('a refusal keeps the auction history and drops buyer, price and accepted offer', () => {
    const game = new KingPtGame();
    enterNegotiation(game, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    const before = getKingPtState(engine(game).state).auctionHistory.map((voice) => voice.sequence);
    game.rejectContract();
    game.chooseFallback('trump');
    game.setupFesta('hearts', false, 1);
    const king = getKingPtState(game.getCurrentState());
    const view = present(game);
    expect(king.fallbackReason).toBeNull();
    expect(king.festaOwnerIndex).toBe(0);
    expect(king.benefitOwnerIndex).toBe(0);
    expect(king.auctionHistory.map((voice) => voice.sequence)).toEqual(before);
    expect(king.bestBid).toEqual({ bidderIndex: 1, bidType: 'positive', amount: 4 });
    expect(view.sold).toBe(false);
    expect(view.buyerIndex).toBeNull();
    expect(view.acceptedOffer).toBeNull();
    expect(view.auctionWinnerIndex).toBe(1);
    expect(view.beneficiaryIndex).toBe(0);
    expect(hud(game)).toBe('Positivas · ♥ Copas');
    expect(buyerPill(game)).toBeNull();
    expect(king.roundBreakdown.offerTransfer).toBeNull();
  });

  it('Pedir mais keeps the standing offer until it is agreed and accepted', () => {
    const refused = new KingPtGame();
    enterNegotiation(refused, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    refused.requestHigherBid('positive', 6);
    refused.respondToHigherBid(false);
    expect(present(refused).sold).toBe(false);
    expect(present(refused).auctionOffer).toEqual({
      bidderIndex: 1,
      bidType: 'positive',
      amount: 4
    });
    expect(getKingPtState(refused.getCurrentState()).activeContract).toBeNull();

    const agreed = new KingPtGame();
    enterNegotiation(agreed, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    agreed.requestHigherBid('positive', 6);
    agreed.respondToHigherBid(true, 'positive', 6);
    expect(present(agreed).sold).toBe(false);
    agreed.acceptContract();
    agreed.chooseFallback('no_trump');
    agreed.setupFesta(null, true, 0);
    expect(present(agreed).acceptedOffer).toMatchObject({ amount: 6, bidType: 'positive' });
    expect(present(agreed).buyerIndex).toBe(1);
    expect(hud(agreed)).toBe('6 positivas · 150 · Positivas · Sem trunfo');
    expect(getKingPtState(agreed.getCurrentState()).roundBreakdown.offerTransfer?.points).toBe(150);
  });

  it('8 ou nulos stays unaccepted until the beneficiary takes the new offer', () => {
    const declined = new KingPtGame();
    enterNegotiation(declined, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    declined.declareEightOrNulls();
    declined.respondEightOrNulls(1, false);
    expect(present(declined).sold).toBe(false);
    expect(present(declined).auctionOffer).toEqual({
      bidderIndex: 1,
      bidType: 'positive',
      amount: 4
    });

    const raised = new KingPtGame();
    enterNegotiation(raised, { bidderIndex: 1, bidType: 'positive', amount: 4 });
    raised.declareEightOrNulls();
    raised.respondEightOrNulls(1, true);
    expect(present(raised).sold).toBe(false);
    expect(present(raised).auctionOffer?.amount).toBe(8);
    raised.acceptContract();
    expect(present(raised).sold).toBe(true);
    expect(present(raised).acceptedOffer).toMatchObject({ bidType: 'positive', amount: 8 });
    expect(present(raised).buyerIndex).toBe(1);
  });

  it('an auction without a bid has no buyer', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0, rulesPresetId: 'king-pt-normal' });
    game.confirmKohReveal();
    const king = getKingPtState(engine(game).state);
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
    king.auctionHistory = [];
    king.highestEquivalentValue = 0;
    king.waitingForAuctionContinue = false;
    king.pauseFestaAiForDev = true;
    engine(game).state.waitingForRoundStart = true;
    engine(game).state.players.forEach((player) => {
      player.type = 'human';
    });
    engine(game).state.variantState = { ...engine(game).state.variantState, kingPt: king };

    for (const seat of auctionBidderOrder(0)) {
      game.submitAuctionPass(seat);
      if (getKingPtState(game.getCurrentState()).waitingForAuctionContinue) {
        game.confirmAuctionContinue();
      }
    }
    if (getKingPtState(game.getCurrentState()).festaPhase === 'auction_result') {
      game.confirmAuctionContinue();
    }
    const done = getKingPtState(game.getCurrentState());
    expect(done.bestBid).toBeNull();
    expect(done.activeContract).toBeNull();
    expect(done.fallbackReason).toBe('no_bids');
    const view = present(game);
    expect(view.sold).toBe(false);
    expect(view.buyerIndex).toBeNull();
    expect(view.auctionOffer).toBeNull();
    expect(view.beneficiaryIndex).toBe(0);
  });
});
