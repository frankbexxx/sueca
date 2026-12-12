import { Game } from '../Game';
import { GameState } from '../../types/game';
import { HeartsGame, getHeartsState } from './HeartsGame';
import { SpadesGame, getSpadesState, isBlindNilDecisionPending } from './SpadesGame';
import { KingPtGame, getKingPtState } from './KingPtGame';

const NAMES = ['South', 'West', 'North', 'East'];

/**
 * Engine authority for F2.3. These calls bypass the 180 ms Phaser lock
 * and the React controls. A second call must not play, score, or bid again.
 */
describe('F2.3 engine rejects invalid and repeated actions', () => {
  it('F2.3-02 F2.3-03 F2.3-04 Sueca rejects an illegal suit, the wrong seat, and a missing index', () => {
    const game = new Game(NAMES);
    game.startRound();
    const leader = game.getState().currentPlayerIndex;
    expect(game.playCard(leader, 0)).toBe(true);
    const next = game.getState().currentPlayerIndex;
    const hand = game.getState().players[next].hand;
    const led = game.getState().currentTrick[0].suit;
    const off = hand.findIndex((card) => card.suit !== led);
    const on = hand.findIndex((card) => card.suit === led);
    if (off >= 0 && on >= 0) {
      expect(game.canPlayCard(next, off)).toBe(false);
      expect(game.playCard(next, off)).toBe(false);
    }
    expect(game.playCard(leader, 0)).toBe(false);
    expect(game.playCard(next, -1)).toBe(false);
    expect(game.playCard(next, 99)).toBe(false);
    expect(game.getState().currentTrick).toHaveLength(1);
  });

  it('F2.3-05 F2.3-08 a second play of the same seat does not reuse the card', () => {
    const game = new Game(NAMES);
    game.startRound();
    const leader = game.getState().currentPlayerIndex;
    const playedId = game.getState().players[leader].hand[0].id;
    expect(game.playCard(leader, 0)).toBe(true);
    expect(game.playCard(leader, 0)).toBe(false);
    const trick = game.getState().currentTrick;
    expect(trick).toHaveLength(1);
    expect(trick[0].id).toBe(playedId);
    expect(game.getState().playedCards.filter((card) => card.id === playedId)).toHaveLength(1);
  });

  it('F2.3-12 F2.3-13 F2.3-16 Sueca refuses pause, a closed round, and a finished match', () => {
    const game = new Game(NAMES);
    game.startRound();
    const seat = game.getState().currentPlayerIndex;
    const internal = game as unknown as { state: GameState };

    internal.state.isPaused = true;
    expect(game.canPlayCard(seat, 0)).toBe(false);
    expect(game.playCard(seat, 0)).toBe(false);
    internal.state.isPaused = false;

    internal.state.waitingForRoundStart = true;
    expect(game.playCard(seat, 0)).toBe(false);
    internal.state.waitingForRoundStart = false;

    internal.state.isGameOver = true;
    internal.state.waitingForGameStart = true;
    expect(game.playCard(seat, 0)).toBe(false);
    expect(game.getState().currentTrick).toHaveLength(0);
    expect(game.getState().players[seat].hand.length).toBeGreaterThan(0);
  });

  it('F2.3-18 a second finishTrick does not score again', () => {
    const game = new Game(NAMES);
    game.startRound();
    const internal = game as unknown as { state: GameState };
    internal.state.trumpSuit = 'hearts';
    internal.state.currentPlayerIndex = 0;
    internal.state.trickLeader = 0;
    internal.state.currentTrick = [];
    internal.state.waitingForTrickEnd = false;
    internal.state.scores = { team1: 0, team2: 0 };
    internal.state.players[0].hand = [{ id: 'c2', suit: 'clubs', rank: '2' }];
    internal.state.players[3].hand = [{ id: 'c3', suit: 'clubs', rank: '3' }];
    internal.state.players[2].hand = [{ id: 'c4', suit: 'clubs', rank: '4' }];
    internal.state.players[1].hand = [{ id: 'cA', suit: 'clubs', rank: 'A' }, { id: 'd2', suit: 'diamonds', rank: '2' }];
    expect(game.playCard(0, 0)).toBe(true);
    expect(game.playCard(3, 0)).toBe(true);
    expect(game.playCard(2, 0)).toBe(true);
    expect(game.playCard(1, 0)).toBe(true);
    const scored = game.getState().scores.team2;
    expect(scored).toBeGreaterThan(0);
    game.finishTrick();
    game.finishTrick();
    expect(game.getState().scores.team2).toBe(scored);
    expect(game.getState().waitingForTrickEnd).toBe(false);
  });

  it('F2.3-19 a second Hearts pass confirmation does not move cards again', () => {
    const game = new HeartsGame();
    game.initialize(NAMES, {});
    game.togglePassCard(0, 0);
    game.togglePassCard(1, 0);
    game.togglePassCard(2, 0);
    expect(game.confirmPass(0)).toBe(true);
    const ids = game.getCurrentState().players.map((player) => player.hand.map((card) => card.id));
    expect(game.confirmPass(0)).toBe(false);
    expect(game.getCurrentState().players.map((player) => player.hand.map((card) => card.id))).toEqual(ids);
    expect(getHeartsState(game.getCurrentState()).waitingForPass).toBe(false);
  });

  it('F2.3-16 Hearts, Spades, and King refuse a card after the match is over', () => {
    const hearts = new HeartsGame();
    hearts.initialize(NAMES, {});
    const heartsState = (hearts as unknown as { state: GameState }).state;
    const heartsVariant = getHeartsState(heartsState);
    heartsVariant.waitingForPass = false;
    heartsVariant.passExchangeUntilMs = null;
    heartsVariant.heartsBroken = true;
    heartsState.variantState = { ...heartsState.variantState, hearts: heartsVariant };
    heartsState.waitingForRoundStart = false;
    heartsState.isFirstTrick = false;
    heartsState.currentTrick = [];
    heartsState.currentPlayerIndex = 0;
    heartsState.isPaused = false;
    heartsState.waitingForTrickEnd = false;
    const heartsCard = heartsState.players[0].hand.find((card) => card.suit !== 'hearts') ?? heartsState.players[0].hand[0];
    heartsState.players[0].hand = [heartsCard];
    expect(hearts.canPlayCard(heartsState, 0, 0)).toBe(true);
    heartsState.isGameOver = true;
    heartsState.waitingForGameStart = true;
    expect(hearts.canPlayCard(heartsState, 0, 0)).toBe(false);
    expect(hearts.playCard(heartsState, 0, 0)).toBe(false);
    expect(heartsState.players[0].hand).toHaveLength(1);

    const spades = new SpadesGame();
    spades.initialize(NAMES, {});
    const spadesState = (spades as unknown as { state: GameState }).state;
    const spadesVariant = getSpadesState(spadesState);
    spadesVariant.waitingForBids = false;
    spadesVariant.playerBids = [1, 1, 1, 1];
    spadesVariant.playerBidTypes = ['normal', 'normal', 'normal', 'normal'];
    spadesVariant.spadesBroken = true;
    spadesState.variantState = { ...spadesState.variantState, spades: spadesVariant };
    spadesState.waitingForRoundStart = false;
    spadesState.currentTrick = [];
    spadesState.currentPlayerIndex = 0;
    spadesState.isPaused = false;
    spadesState.waitingForTrickEnd = false;
    spadesState.players[0].hand = [spadesState.players[0].hand[0]];
    expect(spades.canPlayCard(spadesState, 0, 0)).toBe(true);
    spadesState.isGameOver = true;
    spadesState.waitingForGameStart = true;
    expect(spades.canPlayCard(spadesState, 0, 0)).toBe(false);
    expect(spades.playCard(spadesState, 0, 0)).toBe(false);
    expect(spadesState.players[0].hand).toHaveLength(1);

    const king = new KingPtGame();
    king.initialize(NAMES, {});
    const kingState = (king as unknown as { state: GameState }).state;
    const kingVariant = getKingPtState(kingState);
    kingVariant.phase = 'negative';
    kingState.variantState = { ...kingState.variantState, kingPt: kingVariant };
    kingState.waitingForRoundStart = false;
    kingState.currentTrick = [];
    kingState.currentPlayerIndex = 0;
    kingState.isPaused = false;
    kingState.waitingForTrickEnd = false;
    const kingCard = kingState.players[0].hand.find((card) => card.suit !== 'hearts') ?? kingState.players[0].hand[0];
    kingState.players[0].hand = [kingCard];
    expect(king.canPlayCard(kingState, 0, 0)).toBe(true);
    kingState.isGameOver = true;
    kingState.waitingForGameStart = true;
    expect(king.canPlayCard(kingState, 0, 0)).toBe(false);
    expect(king.playCard(kingState, 0, 0)).toBe(false);
    expect(kingState.players[0].hand).toHaveLength(1);
  });

  it('F2.3-20 F2.3-21 Spades accepts one bid and rejects the repeat, including Nil after Blind Nil', () => {
    const plain = new SpadesGame();
    plain.initialize(NAMES, {});
    const plainBidder = getSpadesState(plain.getCurrentState()).currentBidderIndex;
    expect(plain.submitBid(plainBidder, 3, 'normal')).toBe(true);
    expect(plain.submitBid(plainBidder, 3, 'normal')).toBe(false);
    expect(plain.submitBid(plainBidder, 0, 'nil')).toBe(false);
    expect(getSpadesState(plain.getCurrentState()).playerBids[plainBidder]).toBe(3);

    const game = new SpadesGame();
    game.initialize(NAMES, { rulesPresetId: 'spades-pt-nil' });
    const bidder = getSpadesState(game.getCurrentState()).currentBidderIndex;
    expect(isBlindNilDecisionPending(getSpadesState(game.getCurrentState()), bidder)).toBe(true);
    expect(game.submitBid(bidder, 1, 'normal')).toBe(false);
    expect(game.declineBlindNil(bidder)).toBe(true);
    expect(game.declineBlindNil(bidder)).toBe(false);
    expect(game.submitBid(bidder, 0, 'nil')).toBe(true);
    expect(game.submitBid(bidder, 0, 'nil')).toBe(false);
    expect(game.submitBid(bidder, 3, 'normal')).toBe(false);
    expect(getSpadesState(game.getCurrentState()).playerBids[bidder]).toBe(0);
    expect(getSpadesState(game.getCurrentState()).playerBidTypes[bidder]).toBe('nil');
  });

  it('F2.3-22 F2.3-26 a repeated King pass and a repeated 4×3×3 apply once', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, {});
    const state = (game as unknown as { state: GameState }).state;
    const king = getKingPtState(state);
    king.festaPhase = 'auction';
    king.currentBidder = 0;
    king.activeBidders = [0, 1, 2, 3];
    king.auctionOrder = [0, 1, 2, 3];
    king.auctionTurnIndex = 0;
    king.waitingForAuctionContinue = false;
    king.passedBidders = [];
    king.auctionHistory = [];
    state.variantState = { ...state.variantState, kingPt: king };
    state.players.forEach((player) => {
      player.type = 'human';
    });
    game.submitAuctionPass(0);
    game.submitAuctionPass(0);
    const afterPass = getKingPtState(state);
    expect(afterPass.auctionHistory).toHaveLength(1);
    expect(afterPass.passedBidders.filter((seat) => seat === 0)).toHaveLength(1);
    expect(afterPass.waitingForAuctionContinue).toBe(true);

    const open = getKingPtState(state);
    const scores = [...open.playerScores];
    open.waitingForFallback = true;
    open.festaOwnerIndex = 0;
    open.highestEquivalentValue = 0;
    open.bestBid = { bidderIndex: 1, bidType: 'positive', amount: 1 };
    state.variantState = { ...state.variantState, kingPt: open };
    game.chooseFallback('four_by_three');
    const once = [...getKingPtState(state).playerScores];
    expect(once).not.toEqual(scores);
    game.chooseFallback('four_by_three');
    expect(getKingPtState(state).playerScores).toEqual(once);
    expect(getKingPtState(state).waitingForFallback).toBe(false);
  });

  it('F2.3-23 F2.3-24 F2.3-25 King negotiation, eight-or-nulls, and festa confirm apply once', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, {});
    const state = (game as unknown as { state: GameState }).state;
    state.players.forEach((player) => {
      player.type = 'human';
    });
    const king = getKingPtState(state);
    king.pauseFestaAiForDev = true;
    king.festaPhase = 'negotiation';
    king.bestBid = { bidderIndex: 1, bidType: 'positive', amount: 4 };
    king.eightOrNullsPending = false;
    king.festaOwnerIndex = 0;
    state.variantState = { ...state.variantState, kingPt: king };

    game.declareEightOrNulls();
    game.declareEightOrNulls();
    expect(getKingPtState(state).eightOrNullsPending).toBe(true);
    expect(getKingPtState(state).eightOrNullsTarget).toBe(1);

    game.respondEightOrNulls(1, false);
    const afterDecline = getKingPtState(state).festaPhase;
    game.respondEightOrNulls(1, true);
    expect(getKingPtState(state).eightOrNullsPending).toBe(false);
    expect(getKingPtState(state).festaPhase).toBe(afterDecline);

    const again = getKingPtState(state);
    again.festaPhase = 'negotiation';
    again.bestBid = { bidderIndex: 1, bidType: 'positive', amount: 5 };
    again.standingBid = { bidderIndex: 1, bidType: 'positive', amount: 5 };
    again.eightOrNullsPending = false;
    again.waitingForFestaSetup = false;
    state.variantState = { ...state.variantState, kingPt: again };
    game.acceptContract();
    game.acceptContract();
    expect(getKingPtState(state).activeContract?.amount).toBe(5);
    expect(getKingPtState(state).festaPhase).toBe('modality');
    game.chooseFallback('trump');
    expect(getKingPtState(state).festaPhase).toBe('setup');
    expect(getKingPtState(state).waitingForFestaSetup).toBe(true);

    const hands = state.players.map((player) => player.hand.map((card) => card.id));
    game.confirmFestaSetup();
    game.confirmFestaSetup();
    expect(getKingPtState(state).waitingForFestaSetup).toBe(false);
    expect(state.players.map((player) => player.hand.map((card) => card.id))).toEqual(hands);
  });
});
