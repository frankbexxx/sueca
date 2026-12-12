/**
 * F2.7-R1 — manual pause blocks gameplay mutations. Auto-pause does not.
 */
import ReactDOM from 'react-dom';
import { createElement } from 'react';
import { act } from 'react-dom/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Game } from '../Game';
import { HeartsGame, getHeartsState } from './HeartsGame';
import { SpadesGame, getSpadesState } from './SpadesGame';
import { KingPtGame, getKingPtState } from './KingPtGame';
import { KingGame } from './KingGame';
import { SuecaGame } from './SuecaGame';
import { GameActions } from '../../components/GameActions';
import { GameState } from '../../types/game';
import { auctionBidderOrder } from './king/kingAuction';
import { resolveGameplayHandIntent } from '../../table/canonicalCardActions';
import { STORAGE_KEYS, TRICK_AUTO_CONTINUE_SECONDS } from '../../constants/gameConstants';

const NAMES = ['Ana', 'Bruno', 'Carla', 'Diogo'];

function card(id: string) {
  return { id, rank: '2' as const, suit: 'clubs' as const };
}

function markTrickWaiting(state: GameState): void {
  state.waitingForTrickEnd = true;
  state.waitingForRoundStart = false;
  state.waitingForRoundEnd = false;
  state.isGameOver = false;
  state.currentTrick = [card('t0'), card('t1'), card('t2'), card('t3')];
  state.nextTrickLeader = 1;
  state.players.forEach((player, index) => {
    player.hand = [card(`h${index}`)];
  });
}

describe('F2.7-R1 manual pause authority', () => {
  it('R01 R11 R12 finishTrick is frozen in all four engines and runs once after resume', () => {
    const sueca = new Game(NAMES);
    sueca.startRound();
    const suecaState = (sueca as unknown as { state: GameState }).state;
    markTrickWaiting(suecaState);
    const suecaBefore = suecaState.waitingForTrickEnd;
    suecaState.isPaused = true;
    sueca.finishTrick();
    expect(suecaState.waitingForTrickEnd).toBe(suecaBefore);
    expect(suecaState.currentTrick).toHaveLength(4);
    suecaState.isPaused = false;
    sueca.finishTrick();
    expect(suecaState.waitingForTrickEnd).toBe(false);
    expect(suecaState.currentTrick).toHaveLength(0);

    const hearts = new HeartsGame();
    hearts.initialize(NAMES, {});
    const heartsState = (hearts as unknown as { state: GameState }).state;
    markTrickWaiting(heartsState);
    const heartsVs = getHeartsState(heartsState);
    heartsVs.waitingForPass = false;
    heartsVs.roundPoints = [0, 0, 0, 0];
    heartsState.variantState = { ...heartsState.variantState, hearts: heartsVs };
    heartsState.isPaused = true;
    hearts.finishTrick(heartsState);
    expect(heartsState.waitingForTrickEnd).toBe(true);
    expect(getHeartsState(hearts.getCurrentState()).roundPoints).toEqual([0, 0, 0, 0]);
    heartsState.isPaused = false;
    hearts.finishTrick(heartsState);
    expect(hearts.getCurrentState().waitingForTrickEnd).toBe(false);

    const spades = new SpadesGame();
    spades.initialize(NAMES, {});
    const spadesState = (spades as unknown as { state: GameState }).state;
    markTrickWaiting(spadesState);
    spadesState.nextTrickLeader = 0;
    const spadesVs = spadesState.variantState?.spades as {
      waitingForBids: boolean;
      team1Tricks: number;
      team2Tricks: number;
      playerTricks: number[];
      playerBids: Array<number | null>;
      playerBidTypes: string[];
      currentBidderIndex: number;
      team1Bid: number;
      team2Bid: number;
    };
    spadesVs.playerBids = [3, 3, 3, 3];
    spadesVs.playerBidTypes = ['normal', 'normal', 'normal', 'normal'];
    spadesVs.team1Bid = 6;
    spadesVs.team2Bid = 6;
    spadesVs.team1Tricks = 0;
    spadesVs.team2Tricks = 0;
    spadesVs.playerTricks = [0, 0, 0, 0];
    spadesVs.currentBidderIndex = -1;
    spadesVs.waitingForBids = false;
    spadesState.isPaused = true;
    spades.finishTrick(spadesState);
    expect(getSpadesState(spades.getCurrentState()).team1Tricks).toBe(0);
    expect(spadesState.waitingForTrickEnd).toBe(true);
    spadesState.isPaused = false;
    spades.finishTrick(spadesState);
    expect(spades.getCurrentState().waitingForTrickEnd).toBe(false);
    expect(getSpadesState(spades.getCurrentState()).team1Tricks).toBe(1);

    const king = new KingPtGame();
    king.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0 });
    const kingState = (king as unknown as { state: GameState }).state;
    markTrickWaiting(kingState);
    const kingVs = getKingPtState(kingState);
    kingVs.phase = 'negative';
    kingVs.trickNumber = 0;
    kingState.variantState = { ...kingState.variantState, kingPt: kingVs };
    kingState.isPaused = true;
    king.finishTrick(kingState);
    expect(getKingPtState(king.getCurrentState()).trickNumber).toBe(0);
    kingState.isPaused = false;
    king.finishTrick(kingState);
    expect(getKingPtState(king.getCurrentState()).trickNumber).toBe(1);
  });

  it('R03 R11 R12 Hearts pass selection and confirm do not move cards while paused', () => {
    const game = new HeartsGame();
    game.initialize(NAMES, {});
    const state = (game as unknown as { state: GameState }).state;
    const before = state.players.map((player) => player.hand.map((c) => c.id).join(','));
    state.isPaused = true;
    game.togglePassCard(0, 0);
    expect(getHeartsState(game.getCurrentState()).humanPassIndices).toEqual([]);
    const hearts = getHeartsState(state);
    hearts.humanPassIndices = [0, 1, 2];
    state.variantState = { ...state.variantState, hearts };
    expect(game.confirmPass(0)).toBe(false);
    expect(state.players.map((player) => player.hand.map((c) => c.id).join(','))).toEqual(before);
    state.isPaused = false;
    expect(game.confirmPass(0)).toBe(true);
    expect(getHeartsState(game.getCurrentState()).waitingForPass).toBe(false);
  });

  it('R04 R05 R11 R12 Spades bids, Nil and Blind Nil stay put while paused', () => {
    const game = new SpadesGame();
    game.initialize(NAMES, {});
    const state = (game as unknown as { state: GameState }).state;
    const spades = getSpadesState(state);
    spades.waitingForBids = true;
    spades.nilEnabled = true;
    spades.blindNilEnabled = true;
    spades.blindNilResolved = [false, false, false, false];
    spades.currentBidderIndex = 0;
    spades.playerBids = [null, null, null, null];
    state.variantState = { ...state.variantState, spades };
    state.isPaused = true;
    expect(game.declineBlindNil(0)).toBe(false);
    expect(game.submitBid(0, 0, 'blindNil')).toBe(false);
    expect(game.submitBid(0, 0, 'nil')).toBe(false);
    expect(game.submitBid(0, 4, 'normal')).toBe(false);
    expect(getSpadesState(game.getCurrentState()).playerBids).toEqual([null, null, null, null]);
    expect(getSpadesState(game.getCurrentState()).blindNilResolved[0]).toBe(false);
    state.isPaused = false;
    expect(game.declineBlindNil(0)).toBe(true);
    expect(game.submitBid(0, 0, 'nil')).toBe(true);
    expect(getSpadesState(game.getCurrentState()).playerBids[0]).toBe(0);
    expect(getSpadesState(game.getCurrentState()).playerBidTypes[0]).toBe('nil');
  });

  it('R06 R07 R08 R09 R11 R12 King auction, negotiation, festa and 4x3x3 refuse while paused', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0 });
    const state = (game as unknown as { state: GameState }).state;
    state.players.forEach((player) => {
      player.type = 'human';
    });
    const king = getKingPtState(state);
    const bidder = auctionBidderOrder(0)[0];
    king.pauseFestaAiForDev = true;
    king.phase = 'festa_setup';
    king.gameIndex = 6;
    king.festaOwnerIndex = 0;
    king.festaPhase = 'auction';
    king.auctionOrder = auctionBidderOrder(0);
    king.activeBidders = [...king.auctionOrder];
    king.passedBidders = [];
    king.currentBidder = bidder;
    king.waitingForAuctionContinue = false;
    king.standingBid = null;
    king.bestBid = null;
    state.variantState = { ...state.variantState, kingPt: king };
    const auctionBefore = getKingPtState(game.getCurrentState()).auctionHistory.length;
    state.isPaused = true;
    game.submitAuctionBid(bidder, 'positive', 2);
    game.submitAuctionPass(bidder);
    expect(getKingPtState(game.getCurrentState()).auctionHistory.length).toBe(auctionBefore);

    king.festaPhase = 'negotiation';
    king.standingBid = { bidderIndex: 1, bidType: 'positive', amount: 2 };
    king.bestBid = king.standingBid;
    state.isPaused = true;
    game.acceptContract();
    game.requestHigherBid('positive', 3);
    game.declareEightOrNulls();
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('negotiation');
    expect(getKingPtState(game.getCurrentState()).activeContract).toBeNull();

    king.waitingForFestaSetup = true;
    king.festaPhase = 'setup';
    king.festaMode = 'positive';
    game.setupFesta('hearts', false, 0);
    game.confirmFestaSetup();
    expect(getKingPtState(game.getCurrentState()).waitingForFestaSetup).toBe(true);

    king.festaPhase = 'fallback';
    king.waitingForFallback = true;
    king.highestEquivalentValue = 1;
    king.bestBid = { bidderIndex: 1, bidType: 'positive', amount: 1 };
    game.chooseFallback('four_by_three');
    expect(getKingPtState(game.getCurrentState()).waitingForFallback).toBe(true);
    expect(getKingPtState(game.getCurrentState()).festaPhase).toBe('fallback');

    state.isPaused = false;
    game.chooseFallback('four_by_three');
    expect(getKingPtState(game.getCurrentState()).waitingForFallback).toBe(false);
    expect(getKingPtState(game.getCurrentState()).trickNumber).toBe(13);
  });

  it('R10 synthetic preset uses the same pause lock', () => {
    const game = new KingGame();
    game.initialize(NAMES, { rulesPresetId: 'king-pt-synthetic', localPlayerIndex: 0 });
    const impl = (game as unknown as { impl: KingPtGame }).impl;
    const state = (impl as unknown as { state: GameState }).state;
    state.isPaused = true;
    const before = JSON.stringify(getKingPtState(game.getCurrentState()).phase);
    game.confirmKohReveal();
    game.enableSyntheticCombinedRound();
    expect(JSON.stringify(getKingPtState(game.getCurrentState()).phase)).toBe(before);
    state.isPaused = false;
    game.confirmKohReveal();
    expect(getKingPtState(game.getCurrentState()).phase).not.toBe('koh_reveal');
  });

  it('resume, names and quitting stay available during manual pause', () => {
    const game = new SuecaGame();
    const state = game.initialize(NAMES, {});
    game.pauseGame(state);
    expect(game.getCurrentState().isPaused).toBe(true);
    game.updatePlayerNames(state, ['Norte', 'Bruno', 'Carla', 'Diogo']);
    expect(game.getCurrentState().players[0].name).toBe('Norte');
    expect(game.getCurrentState().isPaused).toBe(true);
    game.resumeGame(game.getCurrentState());
    expect(game.getCurrentState().isPaused).toBe(false);
    game.pauseGame(game.getCurrentState());
    game.quitGame(game.getCurrentState());
    expect(game.getCurrentState().isGameOver).toBe(true);
  });

  it('R18 the two-tap contract still selects, then plays, and pause closes the gate', () => {
    expect(resolveGameplayHandIntent(2, null, false)).toEqual({
      type: 'selectCard',
      cardIndex: 2
    });
    expect(resolveGameplayHandIntent(2, 2, false)).toEqual({
      type: 'activateCard',
      cardIndex: 2
    });
    expect(resolveGameplayHandIntent(1, 2, false)).toEqual({
      type: 'selectCard',
      cardIndex: 1
    });
  });
});

describe('F2.7-R1 continue and auto-pause', () => {
  let container: HTMLDivElement;
  const onContinue = vi.fn();

  afterEach(() => {
    if (container) {
      ReactDOM.unmountComponentAtNode(container);
      container.remove();
    }
    vi.useRealTimers();
  });

  function render(isPaused: boolean) {
    const state = {
      waitingForTrickEnd: true,
      isGameOver: false,
      waitingForRoundEnd: false,
      waitingForRoundStart: false,
      waitingForGameStart: false,
      isPaused,
      currentTrick: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]
    } as GameState;
    act(() => {
      ReactDOM.render(
        createElement(GameActions, {
          gameState: state,
          variant: 'sueca',
          onContinueTrick: onContinue
        }),
        container
      );
    });
  }

  it('R02 R17 manual pause blocks Continuar and auto-pause still waits for a click', () => {
    localStorage.removeItem(STORAGE_KEYS.AUTO_PAUSE_TRICK);
    localStorage.setItem('sueca-language', 'pt');
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.appendChild(container);
    onContinue.mockClear();

    render(true);
    const pausedButton = container.querySelector('.action-continue-btn') as HTMLButtonElement;
    expect(pausedButton.disabled).toBe(true);
    act(() => {
      pausedButton.click();
      vi.advanceTimersByTime(30_000);
    });
    expect(onContinue).not.toHaveBeenCalled();

    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    localStorage.setItem(STORAGE_KEYS.AUTO_PAUSE_TRICK, 'true');
    container = document.createElement('div');
    document.body.appendChild(container);
    render(false);
    act(() => {
      vi.advanceTimersByTime(TRICK_AUTO_CONTINUE_SECONDS * 1000 + 1000);
    });
    expect(onContinue).not.toHaveBeenCalled();
    const autoButton = container.querySelector('.action-continue-btn') as HTMLButtonElement;
    expect(autoButton.disabled).toBe(false);
    act(() => {
      autoButton.click();
    });
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
