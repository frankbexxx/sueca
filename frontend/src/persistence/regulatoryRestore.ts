import { Game } from '../models/Game';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingPtGame, getKingPtState } from '../models/games/KingPtGame';
import { SpadesGame, getSpadesState } from '../models/games/SpadesGame';
import { SuecaGame } from '../models/games/SuecaGame';
import { auctionBidderOrder } from '../models/games/king/kingAuction';
import type { GameState } from '../types/game';
import type { ModalityId } from './modality';
import { presetForModality } from './modality';
import {
  heartsPassSteps,
  kingRevealSteps,
  spadesBidSteps,
  suecaRegulatorySteps
} from './regulatoryDrive';

const NAMES = ['Ana', 'Bruno', 'Carla', 'Duarte'];

export interface RestoreScenario {
  id: string;
  modalityId: ModalityId;
  playable: boolean;
  state: GameState;
}

function options(modalityId: ModalityId) {
  return {
    playDirection: 'right' as const,
    aiDifficulty: 'medium' as const,
    rulesPresetId: presetForModality(modalityId)
  };
}

function playLegal(game: {
  getCurrentState(): GameState;
  canPlayCard(state: GameState, playerIndex: number, cardIndex: number): boolean;
  playCard(state: GameState, playerIndex: number, cardIndex: number): boolean;
}): boolean {
  const before = game.getCurrentState();
  const seat = before.currentPlayerIndex;
  const hand = before.players[seat]?.hand ?? [];
  for (let index = 0; index < hand.length; index += 1) {
    if (!game.canPlayCard(before, seat, index)) continue;
    if (game.playCard(before, seat, index)) return true;
  }
  return false;
}

function suecaTie(times: 1 | 2): GameState {
  const game = new Game(NAMES);
  game.startRound();
  const internal = game as unknown as { state: GameState; endRound: () => void };
  for (let index = 0; index < times; index += 1) {
    internal.state.waitingForRoundEnd = false;
    internal.state.scores = { team1: 60, team2: 60 };
    internal.endRound();
  }
  return game.getState();
}

function suecaMidTrick(): GameState {
  const game = new SuecaGame();
  const initial = game.initialize(NAMES, options('sueca'));
  game.startRound(initial);
  if (!playLegal(game) || !playLegal(game)) throw new Error('sueca mid-trick');
  return game.getCurrentState();
}

function heartsSelection(): GameState {
  const step = heartsPassSteps().find((item) => item.label === 'pass-selection');
  if (!step) throw new Error('hearts selection');
  return step.state;
}

function heartsConfirmed(): GameState {
  const step = heartsPassSteps().find((item) => item.label === 'pass-confirmed');
  if (!step) throw new Error('hearts confirmed');
  return step.state;
}

function heartsMidTrick(): GameState {
  const game = new HeartsGame();
  const initial = game.initialize(NAMES, options('hearts'));
  game.togglePassCard(0, 0);
  game.togglePassCard(1, 0);
  game.togglePassCard(2, 0);
  if (!game.confirmPass(0)) throw new Error('hearts pass');
  game.releasePassExchange();
  if (!playLegal(game) || !playLegal(game)) throw new Error('hearts mid-trick');
  return game.getCurrentState();
}

function heartsEnd(scores: number[], roundPoints: number[]): GameState {
  const game = new HeartsGame();
  game.initialize(NAMES, options('hearts'));
  const internal = game as unknown as {
    state: GameState;
    endRound: (s: GameState) => void;
  };
  const hearts = internal.state.variantState?.hearts as ReturnType<typeof getHeartsState>;
  hearts.playerScores = [...scores];
  hearts.roundPoints = [...roundPoints];
  hearts.waitingForPass = false;
  hearts.passExchangeUntilMs = null;
  internal.state.players.forEach((player) => {
    player.hand = [];
  });
  internal.state.currentTrick = [];
  internal.state.waitingForRoundStart = false;
  internal.endRound(internal.state);
  return game.getCurrentState();
}

function spadesAfterBids(modalityId: 'spades-normal' | 'spades-nil', bids: number): GameState {
  const steps = spadesBidSteps(modalityId).filter((step) => step.label === 'bid');
  const step = steps[bids - 1];
  if (!step) throw new Error(`${modalityId} bids ${bids}`);
  return step.state;
}

function spadesMidTrick(): GameState {
  const game = new SpadesGame();
  game.initialize(NAMES, options('spades-normal'));
  for (let guard = 0; guard < 4; guard += 1) {
    const spades = getSpadesState(game.getCurrentState());
    if (!spades.waitingForBids) break;
    const seat = spades.currentBidderIndex;
    if (!game.submitBid(seat, 1, 'normal')) throw new Error('spades bid');
  }
  if (!playLegal(game) || !playLegal(game)) throw new Error('spades mid-trick');
  return game.getCurrentState();
}

function spadesSettled(start: { team1: number; team2: number }, tricks: {
  team1Bid: number;
  team2Bid: number;
  team1Tricks: number;
  team2Tricks: number;
}): GameState {
  const game = new SpadesGame();
  game.initialize(NAMES, options('spades-normal'));
  const internal = game as unknown as {
    state: GameState;
    endRound: (s: GameState) => void;
  };
  internal.state.gameScore = { ...start };
  const spades = internal.state.variantState?.spades as ReturnType<typeof getSpadesState>;
  spades.team1Bid = tricks.team1Bid;
  spades.team2Bid = tricks.team2Bid;
  spades.team1Tricks = tricks.team1Tricks;
  spades.team2Tricks = tricks.team2Tricks;
  internal.endRound(internal.state);
  return game.getCurrentState();
}

function kingStep(modalityId: 'king-normal' | 'king-synthetic', label: string): GameState {
  const step = kingRevealSteps(modalityId).find((item) => item.label === label);
  if (!step) throw new Error(`${modalityId} ${label}`);
  return step.state;
}

function kingBase(): { game: KingPtGame; state: GameState } {
  const game = new KingPtGame();
  game.initialize(NAMES, { ...options('king-normal'), localPlayerIndex: 0, kohPlayerIndex: 0 });
  game.confirmKohReveal();
  const internal = game as unknown as { state: GameState };
  internal.state.players.forEach((player) => {
    player.type = 'human';
  });
  return { game, state: internal.state };
}

function writeKing(game: KingPtGame, mutate: (king: ReturnType<typeof getKingPtState>) => void): GameState {
  const internal = game as unknown as { state: GameState };
  const king = getKingPtState(internal.state);
  mutate(king);
  internal.state.variantState = { ...internal.state.variantState, kingPt: king };
  return game.getCurrentState();
}

function kingAuctionGame(): KingPtGame {
  const { game } = kingBase();
  writeKing(game, (king) => {
    const order = auctionBidderOrder(0);
    king.gameIndex = 6;
    king.phase = 'festa_setup';
    king.festaOwnerIndex = 0;
    king.festaPhase = 'auction';
    king.auctionOrder = order;
    king.activeBidders = [...order];
    king.passedBidders = [];
    king.currentBidder = order[0];
    king.auctionTurnIndex = 0;
    king.standingBid = null;
    king.bestBid = null;
    king.highestEquivalentValue = 0;
    king.auctionPlayerActions = {};
    king.auctionHistory = [];
    king.waitingForAuctionContinue = false;
    king.pauseFestaAiForDev = true;
    king.waitingForFestaSetup = false;
  });
  return game;
}

function kingAuction(): GameState {
  return kingAuctionGame().getCurrentState();
}

function kingStanding(): GameState {
  const game = kingAuctionGame();
  const bidder = getKingPtState(game.getCurrentState()).currentBidder;
  if (bidder == null) throw new Error('standing bid');
  game.submitAuctionBid(bidder, 'positive', 4);
  const bid = getKingPtState(game.getCurrentState());
  if (!bid.standingBid && !bid.bestBid) throw new Error('standing bid');
  game.confirmAuctionContinue();
  return game.getCurrentState();
}

function kingCounter(): GameState {
  const game = new KingPtGame();
  game.restoreState(kingStanding());
  const king = getKingPtState(game.getCurrentState());
  writeKing(game, (next) => {
    next.festaPhase = 'negotiation';
    next.bestBid = king.bestBid ?? king.standingBid;
    next.standingBid = king.standingBid ?? king.bestBid;
    next.pauseFestaAiForDev = true;
    next.waitingForAuctionContinue = false;
  });
  game.requestHigherBid('positive', 6);
  return game.getCurrentState();
}

function kingEight(): GameState {
  const game = new KingPtGame();
  game.restoreState(kingStanding());
  const king = getKingPtState(game.getCurrentState());
  writeKing(game, (next) => {
    next.festaPhase = 'negotiation';
    next.bestBid = { bidderIndex: 1, bidType: 'positive', amount: 4 };
    next.standingBid = { bidderIndex: 1, bidType: 'positive', amount: 4 };
    next.festaOwnerIndex = king.festaOwnerIndex;
    next.pauseFestaAiForDev = true;
  });
  game.declareEightOrNulls();
  return game.getCurrentState();
}

function kingSale(): GameState {
  const game = new KingPtGame();
  game.restoreState(kingEight());
  const target = getKingPtState(game.getCurrentState()).eightOrNullsTarget;
  if (target == null) throw new Error('sale');
  game.respondEightOrNulls(target, true);
  game.acceptContract();
  return game.getCurrentState();
}

function kingSetup(): GameState {
  const game = new KingPtGame();
  game.restoreState(kingStanding());
  writeKing(game, (king) => {
    king.festaPhase = 'negotiation';
    king.bestBid = { bidderIndex: 1, bidType: 'positive', amount: 3 };
    king.standingBid = { bidderIndex: 1, bidType: 'positive', amount: 3 };
    king.highestEquivalentValue = 3;
    king.pauseFestaAiForDev = true;
    king.activeContract = null;
    king.eightOrNullsPending = false;
  });
  game.rejectContract();
  game.chooseFallback('nulos');
  return game.getCurrentState();
}

function kingFour(): GameState {
  const game = new KingPtGame();
  game.restoreState(kingStanding());
  writeKing(game, (king) => {
    king.festaPhase = 'negotiation';
    king.bestBid = { bidderIndex: 1, bidType: 'positive', amount: 3 };
    king.standingBid = { bidderIndex: 1, bidType: 'positive', amount: 3 };
    king.highestEquivalentValue = 3;
    king.pauseFestaAiForDev = true;
    king.activeContract = null;
    king.eightOrNullsPending = false;
  });
  game.rejectContract();
  game.chooseFallback('four_by_three');
  return game.getCurrentState();
}

function kingSheet(): GameState {
  const game = new KingPtGame();
  game.initialize(NAMES, options('king-normal'));
  const internal = game as unknown as {
    state: GameState;
    advanceOrFinish: (king: ReturnType<typeof getKingPtState>) => void;
  };
  const king = getKingPtState(internal.state);
  king.gameIndex = 9;
  king.playerScores = [120, -40, 10, -90];
  internal.advanceOrFinish(king);
  return game.getCurrentState();
}

export function restoreScenarios(): RestoreScenario[] {
  const deal = suecaRegulatorySteps(1).find((step) => step.label === 'deal');
  if (!deal) throw new Error('sueca deal');
  return [
    { id: 'R01', modalityId: 'sueca', playable: true, state: suecaMidTrick() },
    { id: 'R02', modalityId: 'sueca', playable: true, state: deal.state },
    { id: 'R03', modalityId: 'sueca', playable: true, state: suecaTie(1) },
    { id: 'R04', modalityId: 'sueca', playable: true, state: suecaTie(2) },
    { id: 'R05', modalityId: 'hearts', playable: true, state: heartsSelection() },
    { id: 'R06', modalityId: 'hearts', playable: true, state: heartsConfirmed() },
    { id: 'R07', modalityId: 'hearts', playable: true, state: heartsMidTrick() },
    { id: 'R08', modalityId: 'hearts', playable: true, state: heartsEnd([40, 10, 20, 30], [26, 0, 0, 0]) },
    { id: 'R09', modalityId: 'hearts', playable: true, state: heartsEnd([50, 120, 50, 90], [0, 0, 0, 0]) },
    { id: 'R10', modalityId: 'spades-normal', playable: true, state: spadesAfterBids('spades-normal', 1) },
    { id: 'R11', modalityId: 'spades-nil', playable: true, state: spadesAfterBids('spades-nil', 2) },
    { id: 'R12', modalityId: 'spades-nil', playable: true, state: spadesAfterBids('spades-nil', 1) },
    { id: 'R13', modalityId: 'spades-normal', playable: true, state: spadesMidTrick() },
    {
      id: 'R14',
      modalityId: 'spades-normal',
      playable: true,
      state: spadesSettled(
        { team1: 0, team2: 0 },
        { team1Bid: 2, team2Bid: 3, team1Tricks: 5, team2Tricks: 3 }
      )
    },
    {
      id: 'R15',
      modalityId: 'spades-normal',
      playable: true,
      state: spadesSettled(
        { team1: 490, team2: 490 },
        { team1Bid: 2, team2Bid: 2, team1Tricks: 2, team2Tricks: 2 }
      )
    },
    { id: 'R16', modalityId: 'king-normal', playable: true, state: kingStep('king-normal', 'koh-step') },
    { id: 'R17', modalityId: 'king-normal', playable: true, state: kingStep('king-normal', 'negative') },
    { id: 'R18', modalityId: 'king-normal', playable: true, state: kingAuction() },
    { id: 'R19', modalityId: 'king-normal', playable: true, state: kingStanding() },
    { id: 'R20', modalityId: 'king-normal', playable: true, state: kingCounter() },
    { id: 'R21', modalityId: 'king-normal', playable: true, state: kingEight() },
    { id: 'R22', modalityId: 'king-normal', playable: true, state: kingSale() },
    { id: 'R23', modalityId: 'king-normal', playable: true, state: kingSetup() },
    { id: 'R24', modalityId: 'king-normal', playable: true, state: kingFour() },
    { id: 'R25', modalityId: 'king-synthetic', playable: true, state: kingStep('king-synthetic', 'synthetic-negatives') },
    { id: 'R26', modalityId: 'king-normal', playable: false, state: kingSheet() }
  ];
}
