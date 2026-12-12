/**
 * DEV ONLY — land the real engines on the F2.6B author screens.
 * Production builds ignore `?devFinal=vf01` … `vf09`.
 * The scenes call the game adapters. They do not draw a separate result screen.
 */

import type { GameAdapter } from '../models/games/GameAdapter';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingGame } from '../models/games/KingGame';
import { getKingPtState, type KingPtVariantState } from '../models/games/KingPtGame';
import { SpadesGame, getSpadesState, isBlindNilDecisionPending } from '../models/games/SpadesGame';
import { SuecaGame } from '../models/games/SuecaGame';
import { standard52RankValue } from '../models/games/trickUtils';
import type { Card, GameState, GameVariant, Rank, Suit } from '../types/game';
export const DEV_FINAL_SCENES = [
  'vf01',
  'vf02',
  'vf03',
  'vf04',
  'vf05',
  'vf06',
  'vf07',
  'vf08',
  'vf09'
] as const;

export type DevFinalSceneId = (typeof DEV_FINAL_SCENES)[number];

export interface DevFinalJump {
  id: DevFinalSceneId;
  variant: GameVariant;
  /** King scenes pin the preset. Other games keep the solo default. */
  rulesPresetId?: 'king-pt-normal' | 'king-pt-synthetic';
}

const SCENES: Record<DevFinalSceneId, DevFinalJump> = {
  vf01: { id: 'vf01', variant: 'king', rulesPresetId: 'king-pt-synthetic' },
  vf02: { id: 'vf02', variant: 'king', rulesPresetId: 'king-pt-normal' },
  vf03: { id: 'vf03', variant: 'king', rulesPresetId: 'king-pt-normal' },
  vf04: { id: 'vf04', variant: 'king', rulesPresetId: 'king-pt-synthetic' },
  vf05: { id: 'vf05', variant: 'hearts' },
  vf06: { id: 'vf06', variant: 'hearts' },
  vf07: { id: 'vf07', variant: 'spades' },
  vf08: { id: 'vf08', variant: 'spades' },
  vf09: { id: 'vf09', variant: 'sueca' }
};

export function isDevFinalJumpEnabled(): boolean {
  return process.env.NODE_ENV === 'development';
}

export function parseDevFinalParams(search: string): DevFinalJump | null {
  if (!isDevFinalJumpEnabled()) return null;
  const raw = search.startsWith('?') ? search.slice(1) : search;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw);
  } catch {
    return null;
  }
  const id = params.get('devFinal');
  if (!id || !Object.prototype.hasOwnProperty.call(SCENES, id)) return null;
  return SCENES[id as DevFinalSceneId];
}

export function formatDevFinalBadge(jump: DevFinalJump): string {
  return `DEV · ${jump.id.toUpperCase()}`;
}

export function applyDevFinalFixture(
  adapter: GameAdapter,
  playerNames: string[],
  jump: DevFinalJump,
  options?: Record<string, unknown>
): GameState | null {
  if (!isDevFinalJumpEnabled()) return null;
  if (jump.variant === 'king' && adapter instanceof KingGame) {
    return landKing(adapter, playerNames, jump, options);
  }
  if (jump.variant === 'hearts' && adapter instanceof HeartsGame) {
    return landHearts(adapter, playerNames, jump, options);
  }
  if (jump.variant === 'spades' && adapter instanceof SpadesGame) {
    return landSpades(adapter, playerNames, jump, options);
  }
  if (jump.variant === 'sueca' && adapter instanceof SuecaGame) {
    return landSueca(adapter, playerNames, jump, options);
  }
  return null;
}

function landKing(
  adapter: KingGame,
  playerNames: string[],
  jump: DevFinalJump,
  options?: Record<string, unknown>
): GameState {
  if (jump.id === 'vf01' || jump.id === 'vf04') {
    playSyntheticMatch(adapter, playerNames, options);
    if (jump.id === 'vf04') adapter.dismissScorePopup();
    return adapter.getCurrentState();
  }
  if (jump.id !== 'vf02' && jump.id !== 'vf03') {
    throw new Error(`unsupported king scene ${jump.id}`);
  }
  return playKingIndividualMatch(adapter, playerNames, jump.id, options);
}

function landHearts(
  adapter: HeartsGame,
  playerNames: string[],
  jump: DevFinalJump,
  options?: Record<string, unknown>
): GameState {
  const prior = jump.id === 'vf05' ? [74, 0, 0, 50] : [74, 0, 8, 40];
  return playHeartsMoon(adapter, playerNames, prior, options);
}

function landSpades(
  adapter: SpadesGame,
  playerNames: string[],
  jump: DevFinalJump,
  options?: Record<string, unknown>
): GameState {
  const prior = jump.id === 'vf07'
    ? { team1: 450, team2: 440 }
    : { team1: 450, team2: 350 };
  return playSpadesContract(adapter, playerNames, prior, options);
}

function landSueca(
  adapter: SuecaGame,
  playerNames: string[],
  _jump: DevFinalJump,
  options?: Record<string, unknown>
): GameState {
  return playSuecaCapote(adapter, playerNames, options);
}

const VF02_SCORES = [300, 100, -150, -250];
const VF03_SCORES = [250, 250, -175, -325];

/**
 * Normal King match driven by the engine.
 * Seat 3 takes every negative. Four festas then produce the author vectors.
 * K♥ is seat 0, so festa owners are seats 0, 1, 2 and 3.
 */
function playKingIndividualMatch(
  adapter: KingGame,
  playerNames: string[],
  scene: 'vf02' | 'vf03',
  options?: Record<string, unknown>
): GameState {
  adapter.initialize(playerNames, {
    ...options,
    localPlayerIndex: 0,
    rulesPresetId: 'king-pt-normal',
    kohPlayerIndex: 0
  });
  adapter.confirmKohReveal();
  for (let gameNumber = 0; gameNumber < 6; gameNumber += 1) {
    assignSweepHands(liveState(adapter), 3);
    playUntilRoundEnds(adapter, () => playSweepCard(adapter, 3));
    if (gameNumber < 5) continueKingRound(adapter);
  }
  expectScores(adapter, [0, 0, 0, -1300], 'negatives');
  continueKingRound(adapter);

  if (scene === 'vf02') {
    buyFesta(adapter, 2, { bidType: 'null', amount: 3 }, 'four_by_three');
    continueKingRound(adapter);
    buyFesta(adapter, 2, { bidType: 'positive', amount: 1 }, 'no_trump');
    assignSweepHands(liveState(adapter), 3);
    playUntilRoundEnds(adapter, () => playSweepCard(adapter, 3));
    continueKingRound(adapter);
    playPassedPositiveSweep(adapter);
    continueKingRound(adapter);
    playPassedPositiveSweep(adapter);
    expectScores(adapter, VF02_SCORES, 'vf02');
  } else {
    buyFesta(adapter, 2, { bidType: 'positive', amount: 7 }, 'no_trump');
    playScript(adapter, VF03_FESTA_SCRIPT);
    continueKingRound(adapter);
    playPassedPositiveSweep(adapter);
    continueKingRound(adapter);
    playPassedPositiveSweep(adapter);
    continueKingRound(adapter);
    playPassedPositiveSweep(adapter);
    expectScores(adapter, VF03_SCORES, 'vf03');
  }

  adapter.dismissScorePopup();
  return adapter.getCurrentState();
}

function playPassedPositiveSweep(adapter: KingGame): void {
  passToPositive(adapter);
  assignSweepHands(liveState(adapter), 3);
  playUntilRoundEnds(adapter, () => playSweepCard(adapter, 3));
}

function expectScores(adapter: KingGame, expected: number[], label: string): void {
  const scores = getKingPtState(adapter.getCurrentState()).playerScores;
  if (scores.some((score, index) => score !== expected[index])) {
    throw new Error(`${label}: ${scores.join(',')} !== ${expected.join(',')}`);
  }
}

function continueKingRound(adapter: KingGame): void {
  const live = liveState(adapter);
  if (live.isGameOver) return;
  adapter.continueToNextRound(live);
  holdFestaAi(adapter);
}

function holdFestaAi(adapter: KingGame): void {
  const king = liveState(adapter).variantState?.kingPt as KingPtVariantState | undefined;
  if (king) king.pauseFestaAiForDev = true;
  humans(adapter);
}

function buyFesta(
  adapter: KingGame,
  bidder: number,
  bid: { bidType: 'positive' | 'null'; amount: number },
  choice: 'four_by_three' | 'no_trump'
): void {
  holdFestaAi(adapter);
  speakAuction(adapter, (seat) => (seat === bidder ? bid : null));
  const standing = getKingPtState(adapter.getCurrentState()).standingBid;
  if (
    !standing ||
    standing.bidderIndex !== bidder ||
    standing.bidType !== bid.bidType ||
    standing.amount !== bid.amount
  ) {
    throw new Error(`standing offer ${JSON.stringify(standing)}`);
  }
  if (getKingPtState(adapter.getCurrentState()).festaPhase !== 'negotiation') {
    throw new Error(`expected negotiation, got ${getKingPtState(adapter.getCurrentState()).festaPhase}`);
  }
  holdFestaAi(adapter);
  adapter.acceptContract();
  holdFestaAi(adapter);
  adapter.chooseFallback(choice);
  if (choice === 'no_trump') adapter.confirmFestaSetup();
}

function passToPositive(adapter: KingGame): void {
  holdFestaAi(adapter);
  speakAuction(adapter, () => null);
  if (getKingPtState(adapter.getCurrentState()).festaPhase !== 'fallback') {
    throw new Error(`expected fallback, got ${getKingPtState(adapter.getCurrentState()).festaPhase}`);
  }
  holdFestaAi(adapter);
  adapter.chooseFallback('no_trump');
  adapter.confirmFestaSetup();
}

function speakAuction(
  adapter: KingGame,
  bidFor: (seat: number) => { bidType: 'positive' | 'null'; amount: number } | null
): void {
  for (let guard = 0; guard < 16; guard += 1) {
    holdFestaAi(adapter);
    const king = getKingPtState(adapter.getCurrentState());
    if (king.festaPhase !== 'auction' && king.festaPhase !== 'auction_result') return;
    if (king.waitingForAuctionContinue) {
      adapter.confirmAuctionContinue();
      continue;
    }
    const seat = currentBidder(adapter);
    if (seat == null) return;
    const bid = bidFor(seat);
    if (!bid) {
      adapter.submitAuctionPass(seat);
      continue;
    }
    const before = JSON.stringify(getKingPtState(adapter.getCurrentState()).standingBid);
    adapter.submitAuctionBid(seat, bid.bidType, bid.amount);
    if (JSON.stringify(getKingPtState(adapter.getCurrentState()).standingBid) === before) {
      throw new Error(`bid rejected for seat ${seat}`);
    }
  }
  throw new Error('auction did not finish');
}

const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUITS: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];

function freshDeck(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank, id: `${suit}-${rank}` })));
}

function takeCard(deck: Card[], suit: Suit, rank: Rank): Card {
  const index = deck.findIndex((card) => card.suit === suit && card.rank === rank);
  if (index < 0) throw new Error(`missing ${rank} of ${suit}`);
  return deck.splice(index, 1)[0];
}

/** One seat wins every trick: they hold the hearts, and the opening lead cannot beat A♣. */
function assignSweepHands(state: GameState, winner: number): void {
  const deck = freshDeck();
  const hands: Card[][] = [[], [], [], []];
  const leader = state.trickLeader ?? state.currentPlayerIndex;
  if (leader === winner) {
    for (const rank of RANKS) hands[winner].push(takeCard(deck, 'hearts', rank));
  } else {
    hands[winner].push(takeCard(deck, 'clubs', 'A'));
    for (const rank of RANKS) {
      if (rank === '2') continue;
      hands[winner].push(takeCard(deck, 'hearts', rank));
    }
    hands[leader].push(takeCard(deck, 'clubs', '2'));
  }
  let seat = 0;
  while (deck.length > 0) {
    if (hands[seat].length < 13) hands[seat].push(deck.pop() as Card);
    seat = (seat + 1) % 4;
  }
  hands.forEach((hand, index) => {
    if (hand.length !== 13) throw new Error(`seat ${index} has ${hand.length} cards`);
    state.players[index].hand = hand;
  });
}

function playSweepCard(adapter: KingGame, winner: number): void {
  const live = liveState(adapter);
  const seat = live.currentPlayerIndex;
  const leading = live.currentTrick.length === 0;
  if (seat === winner && leading) {
    const hearts = live.players[seat].hand.filter((card) => card.suit === 'hearts');
    const king = hearts.find((card) => card.rank === 'K');
    if (king && playIdentified(adapter, 'hearts', 'K')) return;
    const best = [...hearts].sort((a, b) => standard52RankValue(b.rank) - standard52RankValue(a.rank))[0];
    if (best && playIdentified(adapter, 'hearts', best.rank)) return;
    if (playIdentified(adapter, 'clubs', 'A')) return;
  } else if (seat === winner) {
    if (playIdentified(adapter, 'clubs', 'A')) return;
    const led = live.currentTrick[0]?.suit;
    if (led) {
      const follow = live.players[seat].hand
        .filter((card) => card.suit === led)
        .sort((a, b) => standard52RankValue(b.rank) - standard52RankValue(a.rank));
      if (follow[0] && playIdentified(adapter, led, follow[0].rank)) return;
    }
  } else if (leading) {
    if (playIdentified(adapter, 'clubs', '2')) return;
    const clubs = live.players[seat].hand
      .filter((card) => card.suit === 'clubs')
      .sort((a, b) => standard52RankValue(a.rank) - standard52RankValue(b.rank));
    if (clubs[0] && playIdentified(adapter, 'clubs', clubs[0].rank)) return;
  }
  playAnyLegal(adapter);
}

function playUntilRoundEnds(adapter: KingGame, playOne: () => void): void {
  for (let guard = 0; guard < 90; guard += 1) {
    const live = liveState(adapter);
    if (live.waitingForRoundEnd || live.isGameOver) return;
    const king = live.variantState?.kingPt as KingPtVariantState | undefined;
    if (king?.waitingForEarlyEnd) {
      adapter.acceptEarlyEnd();
      return;
    }
    if (live.waitingForTrickEnd) {
      adapter.finishTrick(live);
      continue;
    }
    playOne();
  }
  throw new Error('play did not finish');
}

function playIdentified(adapter: KingGame, suit: Suit, rank: Rank): boolean {
  const live = liveState(adapter);
  const seat = live.currentPlayerIndex;
  const index = live.players[seat].hand.findIndex((card) => card.suit === suit && card.rank === rank);
  if (index < 0) return false;
  return adapter.playCard(live, seat, index);
}

function playAnyLegal(adapter: KingGame): void {
  const live = liveState(adapter);
  const seat = live.currentPlayerIndex;
  const hand = live.players[seat].hand;
  for (let index = 0; index < hand.length; index += 1) {
    if (adapter.canPlayCard(live, seat, index) && adapter.playCard(live, seat, index)) return;
  }
  throw new Error(`no legal card for seat ${seat}`);
}

/** Owner 0 wins 3 club tricks, then seat 1 wins the other 10. Seat 2 paid 7 positives. */
const VF03_FESTA_SCRIPT: Array<Array<{ suit: Suit; rank: Rank }>> = [
  [
    { suit: 'clubs', rank: 'A' },
    { suit: 'clubs', rank: 'K' },
    { suit: 'clubs', rank: 'Q' },
    { suit: 'diamonds', rank: '2' },
    { suit: 'spades', rank: '5' },
    { suit: 'spades', rank: '4' },
    { suit: 'spades', rank: '3' },
    { suit: 'spades', rank: '2' },
    { suit: 'diamonds', rank: '3' },
    { suit: 'diamonds', rank: '4' },
    { suit: 'diamonds', rank: '5' },
    { suit: 'diamonds', rank: '6' },
    { suit: 'diamonds', rank: '7' }
  ],
  [
    { suit: 'clubs', rank: '2' },
    { suit: 'clubs', rank: '3' },
    { suit: 'clubs', rank: '4' },
    { suit: 'diamonds', rank: 'A' },
    { suit: 'spades', rank: 'A' },
    { suit: 'spades', rank: 'K' },
    { suit: 'spades', rank: 'Q' },
    { suit: 'spades', rank: 'J' },
    { suit: 'spades', rank: '10' },
    { suit: 'spades', rank: '9' },
    { suit: 'spades', rank: '8' },
    { suit: 'spades', rank: '7' },
    { suit: 'spades', rank: '6' }
  ],
  [
    { suit: 'clubs', rank: '5' },
    { suit: 'clubs', rank: '6' },
    { suit: 'clubs', rank: '7' },
    { suit: 'diamonds', rank: '8' },
    { suit: 'clubs', rank: '8' },
    { suit: 'diamonds', rank: '9' },
    { suit: 'diamonds', rank: '10' },
    { suit: 'diamonds', rank: 'J' },
    { suit: 'diamonds', rank: 'Q' },
    { suit: 'diamonds', rank: 'K' },
    { suit: 'hearts', rank: '3' },
    { suit: 'hearts', rank: '4' },
    { suit: 'hearts', rank: '5' }
  ],
  [
    { suit: 'clubs', rank: '9' },
    { suit: 'clubs', rank: '10' },
    { suit: 'clubs', rank: 'J' },
    { suit: 'hearts', rank: '2' },
    { suit: 'hearts', rank: '6' },
    { suit: 'hearts', rank: '7' },
    { suit: 'hearts', rank: '8' },
    { suit: 'hearts', rank: '9' },
    { suit: 'hearts', rank: '10' },
    { suit: 'hearts', rank: 'J' },
    { suit: 'hearts', rank: 'Q' },
    { suit: 'hearts', rank: 'K' },
    { suit: 'hearts', rank: 'A' }
  ]
];

function playScript(adapter: KingGame, script: Array<Array<{ suit: Suit; rank: Rank }>>): void {
  const live = liveState(adapter);
  const queues = script.map((cards) => [...cards]);
  live.players.forEach((player, seat) => {
    player.hand = queues[seat].map((card) => ({ ...card, id: `${card.suit}-${card.rank}` }));
  });
  playUntilRoundEnds(adapter, () => {
    const seat = liveState(adapter).currentPlayerIndex;
    const card = queues[seat].shift();
    if (!card || !playIdentified(adapter, card.suit, card.rank)) {
      throw new Error(`script missed ${card?.rank ?? '?'} of ${card?.suit ?? '?'} for seat ${seat}`);
    }
  });
}

/**
 * One Hearts hand played through the engine.
 * Seat 3 takes every penalty (moon). The prior totals make VF05 a shared low
 * and VF06 a unique low, both at 100 or more.
 */
function playHeartsMoon(
  adapter: HeartsGame,
  playerNames: string[],
  prior: number[],
  options?: Record<string, unknown>
): GameState {
  adapter.initialize(playerNames, options);
  const live = variantLive(adapter);
  live.players.forEach((player) => {
    player.type = 'human';
  });
  const hearts = live.variantState?.hearts as {
    playerScores: number[];
    roundPoints: number[];
    waitingForPass: boolean;
    heartsBroken: boolean;
    waitingForEarlyEnd: boolean;
    scoringFrozen: boolean;
    earlyEndOffered: boolean;
    passExchangeUntilMs: number | null;
  };
  hearts.playerScores = [...prior];
  hearts.roundPoints = [0, 0, 0, 0];
  hearts.waitingForPass = false;
  hearts.heartsBroken = false;
  hearts.waitingForEarlyEnd = false;
  hearts.scoringFrozen = false;
  hearts.earlyEndOffered = false;
  hearts.passExchangeUntilMs = null;
  installHeartsMoonHands(live);
  playVariantHand(adapter, () => playHeartsCard(adapter), () => releaseHeartsEarlyEnd(variantLive(adapter)));
  const done = getHeartsState(adapter.getCurrentState());
  if (done.roundPoints.reduce((sum, value) => sum + value, 0) !== 26) {
    throw new Error(`hearts round ${done.roundPoints.join(',')}`);
  }
  if (done.lastRoundDeltas.join(',') !== '26,26,26,0') {
    throw new Error(`hearts deltas ${done.lastRoundDeltas.join(',')}`);
  }
  return adapter.getCurrentState();
}

function installHeartsMoonHands(state: GameState): void {
  const deck = freshDeck();
  const hands: Card[][] = [[], [], [], []];
  hands[3].push(takeCard(deck, 'clubs', 'A'));
  for (const rank of RANKS) {
    if (rank === '2') continue;
    hands[3].push(takeCard(deck, 'hearts', rank));
  }
  hands[0].push(takeCard(deck, 'clubs', '2'));
  hands[1].push(takeCard(deck, 'clubs', '3'));
  hands[2].push(takeCard(deck, 'clubs', '4'));
  let seat = 0;
  while (deck.length > 0) {
    if (hands[seat].length < 13) hands[seat].push(deck.pop() as Card);
    seat = (seat + 1) % 4;
  }
  hands.forEach((hand, index) => {
    if (hand.length !== 13) throw new Error(`hearts seat ${index} has ${hand.length}`);
    state.players[index].hand = hand;
  });
  state.currentPlayerIndex = 0;
  state.trickLeader = 0;
  state.currentTrick = [];
  state.isFirstTrick = true;
  state.waitingForRoundStart = false;
  state.playedCards = [];
}

function playHeartsCard(adapter: HeartsGame): void {
  const live = variantLive(adapter);
  const seat = live.currentPlayerIndex;
  const hand = live.players[seat].hand;
  const leading = live.currentTrick.length === 0;
  if (leading && hand.some((card) => card.rank === '2' && card.suit === 'clubs')) {
    if (playNamed(adapter, 'clubs', '2', true)) return;
  }
  if (seat === 3 && leading) {
    const heart = [...hand]
      .filter((card) => card.suit === 'hearts')
      .sort((a, b) => standard52RankValue(b.rank) - standard52RankValue(a.rank))[0];
    if (heart && playNamed(adapter, 'hearts', heart.rank, true)) return;
  }
  if (seat === 3 && live.currentTrick[0]?.suit === 'clubs' && playNamed(adapter, 'clubs', 'A', true)) {
    return;
  }
  playFirstLegal(adapter);
}

function releaseHeartsEarlyEnd(state: GameState): boolean {
  const hearts = state.variantState?.hearts as {
    waitingForEarlyEnd?: boolean;
    earlyEndOffered?: boolean;
    scoringFrozen?: boolean;
  } | undefined;
  if (!hearts?.waitingForEarlyEnd) return false;
  hearts.waitingForEarlyEnd = false;
  hearts.earlyEndOffered = true;
  hearts.scoringFrozen = false;
  return true;
}

/**
 * One Spades hand. Bids 3/4/3/3, six tricks for NÓS and seven for ELES.
 * The prior match score lands on a 510 tie or on 510–420.
 */
function playSpadesContract(
  adapter: SpadesGame,
  playerNames: string[],
  prior: { team1: number; team2: number },
  options?: Record<string, unknown>
): GameState {
  adapter.initialize(playerNames, options);
  const bids = [3, 4, 3, 3];
  for (let guard = 0; guard < 8; guard += 1) {
    const spades = getSpadesState(adapter.getCurrentState());
    if (!spades.waitingForBids) break;
    const seat = spades.currentBidderIndex;
    variantLive(adapter).players[seat].type = 'human';
    if (isBlindNilDecisionPending(spades, seat)) adapter.declineBlindNil(seat);
    if (!adapter.submitBid(seat, bids[seat], 'normal')) {
      throw new Error(`spades bid rejected for seat ${seat}`);
    }
  }
  const live = variantLive(adapter);
  live.gameScore = { ...prior };
  const leader = getSpadesState(adapter.getCurrentState()).bidLeaderIndex;
  installSpadesDeal(live, leader);
  playVariantHand(adapter, () => playQueuedCard(adapter, liveSpadesQueues), () => false);
  const done = getSpadesState(adapter.getCurrentState());
  if (done.team1Bid !== 6 || done.team2Bid !== 7 || done.team1Tricks !== 6 || done.team2Tricks !== 7) {
    throw new Error(`spades contract ${done.team1Bid}/${done.team1Tricks} ${done.team2Bid}/${done.team2Tricks}`);
  }
  return adapter.getCurrentState();
}

const liveSpadesQueues: Card[][] = [[], [], [], []];

function installSpadesDeal(state: GameState, openingLeader: number): void {
  const pools = new Map<Suit, Rank[]>(SUITS.map((suit) => [suit, [...RANKS]]));
  const take = (suit: Suit, high: boolean): Rank => {
    const pool = pools.get(suit);
    const rank = high ? pool?.pop() : pool?.shift();
    if (!pool || !rank) throw new Error(`empty ${suit}`);
    return rank;
  };
  const queues: Card[][] = [[], [], [], []];
  const seatsFrom = (leader: number) => [0, 1, 2, 3].map((step) => (leader + step) % 4);
  const sideSuits: Suit[] = ['clubs', 'clubs', 'clubs', 'diamonds', 'diamonds', 'hearts', 'hearts'];
  let leader = openingLeader;
  sideSuits.forEach((suit, index) => {
    const winningTeam: 1 | 2 = index < 6 ? 1 : 2;
    const winner = teamOf(leader) === winningTeam ? leader : winningTeam === 1 ? 0 : 1;
    const order = seatsFrom(leader);
    const high = take(suit, true);
    const lows = [take(suit, false), take(suit, false), take(suit, false)];
    order.forEach((seat) => {
      queues[seat].push(cardOf(suit, seat === winner ? high : (lows.pop() as Rank)));
    });
    leader = winner;
  });
  if (teamOf(leader) !== 2) throw new Error(`spade lead left team ${teamOf(leader)}`);

  const discards: Card[] = [];
  (['clubs', 'diamonds', 'hearts'] as Suit[]).forEach((suit) => {
    const pool = pools.get(suit) ?? [];
    while (pool.length > 0) discards.push(cardOf(suit, pool.shift() as Rank));
  });
  const partner = (leader + 2) % 4;
  let discardAt = 0;
  for (let trick = 0; trick < 6; trick += 1) {
    const order = seatsFrom(leader);
    order.forEach((seat) => {
      if (seat === leader) {
        queues[seat].push(cardOf('spades', take('spades', true)));
        return;
      }
      if (seat === partner || (trick === 0 && seat === 0)) {
        queues[seat].push(cardOf('spades', take('spades', false)));
        return;
      }
      const discard = discards[discardAt];
      discardAt += 1;
      if (!discard) throw new Error('spades discards ran out');
      queues[seat].push(discard);
    });
  }
  if ((pools.get('spades') ?? []).length !== 0 || discardAt !== discards.length) {
    throw new Error(`spades pack ${pools.get('spades')?.length}/${discardAt}/${discards.length}`);
  }
  queues.forEach((hand, seat) => {
    if (hand.length !== 13) throw new Error(`spades seat ${seat} has ${hand.length}`);
    state.players[seat].hand = hand;
    liveSpadesQueues[seat] = [...hand];
  });
  state.currentPlayerIndex = openingLeader;
  state.trickLeader = openingLeader;
  state.currentTrick = [];
  state.playedCards = [];
}

function teamOf(seat: number): 1 | 2 {
  return seat % 2 === 0 ? 1 : 2;
}

/** Team 1 leads every heart. The engine records the 120–0 capote. */
function playSuecaCapote(
  adapter: SuecaGame,
  playerNames: string[],
  options?: Record<string, unknown>
): GameState {
  adapter.initialize(playerNames, options);
  adapter.startRound(adapter.getCurrentState());
  const live = suecaLive(adapter);
  const ranks: Rank[] = ['2', '3', '4', '5', '6', 'Q', 'J', 'K', '7', 'A'];
  const hearts = ranks.map((rank) => cardOf('hearts', rank));
  const others: Card[] = [];
  (['clubs', 'diamonds', 'spades'] as Suit[]).forEach((suit) => {
    ranks.forEach((rank) => others.push(cardOf(suit, rank)));
  });
  live.players[0].hand = hearts;
  for (let seat = 1; seat < 4; seat += 1) {
    live.players[seat].hand = others.splice(0, 10);
  }
  live.trumpSuit = 'hearts';
  live.trumpCard = hearts[0];
  live.currentPlayerIndex = 0;
  live.trickLeader = 0;
  live.currentTrick = [];
  live.isFirstTrick = true;
  live.waitingForRoundStart = false;
  live.playedCards = [];
  const queues = [
    [...hearts],
    [...live.players[1].hand],
    [...live.players[2].hand],
    [...live.players[3].hand]
  ];
  for (let guard = 0; guard < 50; guard += 1) {
    if (live.isGameOver || live.waitingForRoundEnd) break;
    if (live.waitingForTrickEnd) {
      adapter.finishTrick(live);
      continue;
    }
    const seat = live.currentPlayerIndex;
    const card = queues[seat].shift();
    const index = card
      ? live.players[seat].hand.findIndex((held) => held.suit === card.suit && held.rank === card.rank)
      : -1;
    if (!card || index < 0 || !adapter.playCard(live, seat, index)) {
      throw new Error(`sueca missed ${card?.rank ?? '?'} of ${card?.suit ?? '?'} for seat ${seat}`);
    }
  }
  if (!live.isGameOver || live.scores.team1 !== 120 || live.playedCards.length !== 40) {
    throw new Error(`sueca capote ${live.scores.team1}/${live.playedCards.length}`);
  }
  if (live.players.some((player) => player.hand.length !== 0)) {
    throw new Error('sueca hands were not empty');
  }
  return adapter.getCurrentState();
}

function playQueuedCard(adapter: SpadesGame, queues: Card[][]): void {
  const live = variantLive(adapter);
  const seat = live.currentPlayerIndex;
  const card = queues[seat].shift();
  if (!card || !playNamed(adapter, card.suit, card.rank, true)) {
    throw new Error(`spades missed ${card?.rank ?? '?'} of ${card?.suit ?? '?'} for seat ${seat}`);
  }
}

function playVariantHand(
  adapter: HeartsGame | SpadesGame,
  playOne: () => void,
  releaseEarlyEnd: () => boolean
): void {
  for (let guard = 0; guard < 90; guard += 1) {
    const live = variantLive(adapter);
    if (live.waitingForRoundEnd || live.isGameOver) {
      if (live.players.some((player) => player.hand.length !== 0)) {
        throw new Error('hands were not empty');
      }
      if (live.playedCards.length !== 52) {
        throw new Error(`played ${live.playedCards.length}`);
      }
      return;
    }
    if (releaseEarlyEnd()) continue;
    if (live.waitingForTrickEnd) {
      adapter.finishTrick(live);
      continue;
    }
    playOne();
  }
  throw new Error('play did not finish');
}

function playNamed(
  adapter: HeartsGame | SpadesGame,
  suit: Suit,
  rank: Rank,
  record: boolean
): boolean {
  const live = variantLive(adapter);
  const seat = live.currentPlayerIndex;
  const index = live.players[seat].hand.findIndex((card) => card.suit === suit && card.rank === rank);
  if (index < 0 || !adapter.playCard(live, seat, index)) return false;
  if (record) {
    const played = live.currentTrick[live.currentTrick.length - 1];
    if (played) live.playedCards.push(played);
  }
  return true;
}

function playFirstLegal(adapter: HeartsGame | SpadesGame): void {
  const live = variantLive(adapter);
  const seat = live.currentPlayerIndex;
  const hand = live.players[seat].hand;
  for (let index = 0; index < hand.length; index += 1) {
    const card = hand[index];
    if (playNamed(adapter, card.suit, card.rank, true)) return;
  }
  throw new Error(`no legal card for seat ${seat}`);
}

function cardOf(suit: Suit, rank: Rank): Card {
  return { suit, rank, id: `${suit}-${rank}` };
}

function variantLive(adapter: HeartsGame | SpadesGame): GameState {
  const state = (adapter as unknown as { state?: GameState }).state;
  if (!state) throw new Error('engine is not initialized');
  return state;
}

function suecaLive(adapter: SuecaGame): GameState {
  const state = (adapter as unknown as { game?: { state?: GameState } }).game?.state;
  if (!state) throw new Error('Sueca engine is not initialized');
  return state;
}

function liveState(adapter: KingGame): GameState {
  const impl = (adapter as unknown as { impl?: { state?: GameState } }).impl;
  if (!impl?.state) throw new Error('King engine is not initialized');
  return impl.state;
}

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

function humans(adapter: KingGame): void {
  liveState(adapter).players.forEach((player) => {
    player.type = 'human';
  });
}

function currentBidder(adapter: KingGame): number | null {
  const king = getKingPtState(adapter.getCurrentState());
  if (king.festaPhase !== 'auction') return null;
  if (king.currentBidder !== null && king.activeBidders.includes(king.currentBidder)) {
    return king.currentBidder;
  }
  return king.auctionOrder[king.auctionTurnIndex] ?? null;
}

function playOut(adapter: KingGame): void {
  for (let guard = 0; guard < 80; guard++) {
    const state = adapter.getCurrentState();
    if (state.waitingForRoundEnd || state.isGameOver) return;
    if (state.waitingForTrickEnd) {
      adapter.finishTrick(state);
      continue;
    }
    const seat = state.currentPlayerIndex;
    const hand = state.players[seat]?.hand ?? [];
    let played = false;
    for (let card = 0; card < hand.length; card++) {
      if (adapter.canPlayCard(state, seat, card) && adapter.playCard(state, seat, card)) {
        played = true;
        break;
      }
    }
    if (!played) throw new Error(`no legal card for seat ${seat}`);
  }
  throw new Error('play did not finish');
}

function drainAuction(adapter: KingGame): void {
  humans(adapter);
  for (let guard = 0; guard < 16; guard++) {
    const king = getKingPtState(adapter.getCurrentState());
    if (king.festaPhase !== 'auction' && king.festaPhase !== 'auction_result') return;
    if (king.waitingForAuctionContinue) {
      adapter.confirmAuctionContinue();
      humans(adapter);
      continue;
    }
    const seat = currentBidder(adapter);
    if (seat == null) return;
    adapter.submitAuctionPass(seat);
  }
}

function bidCurrent(adapter: KingGame, bidType: 'positive' | 'null', amount: number): boolean {
  humans(adapter);
  const before = JSON.stringify(getKingPtState(adapter.getCurrentState()).bestBid);
  const seat = currentBidder(adapter);
  const king = getKingPtState(adapter.getCurrentState());
  if (seat == null || king.waitingForAuctionContinue) return false;
  adapter.submitAuctionBid(seat, bidType, amount);
  return JSON.stringify(getKingPtState(adapter.getCurrentState()).bestBid) !== before;
}

/** Same seeded match as the synthetic engine test. Seed is restored afterwards. */
function playSyntheticMatch(
  adapter: KingGame,
  playerNames: string[],
  options?: Record<string, unknown>
): GameState {
  const restore = seedRandom(20261211);
  try {
    adapter.initialize(playerNames, {
      ...options,
      localPlayerIndex: 0,
      rulesPresetId: 'king-pt-synthetic'
    });
    adapter.confirmKohReveal();
    humans(adapter);
    playOut(adapter);
    adapter.promoteSyntheticRoundComplete();
    adapter.continueToNextRound(adapter.getCurrentState());

    humans(adapter);
    drainAuction(adapter);
    adapter.chooseFallback('four_by_three');

    adapter.continueToNextRound(adapter.getCurrentState());
    humans(adapter);
    bidCurrent(adapter, 'positive', 5);
    adapter.confirmAuctionContinue();
    humans(adapter);
    bidCurrent(adapter, 'positive', 6);
    drainAuction(adapter);
    adapter.acceptContract();
    humans(adapter);
    adapter.chooseFallback('nulos');
    adapter.confirmFestaSetup();
    playOut(adapter);

    adapter.continueToNextRound(adapter.getCurrentState());
    humans(adapter);
    bidCurrent(adapter, 'positive', 8);
    adapter.confirmAuctionContinue();
    humans(adapter);
    bidCurrent(adapter, 'null', 3);
    drainAuction(adapter);
    adapter.acceptContract();
    humans(adapter);
    adapter.chooseFallback('four_by_three');

    adapter.continueToNextRound(adapter.getCurrentState());
    humans(adapter);
    bidCurrent(adapter, 'positive', 8);
    drainAuction(adapter);
    adapter.rejectContract();
    adapter.acceptContract();
    humans(adapter);
    adapter.chooseFallback('trump');
    adapter.confirmFestaSetup();
    playOut(adapter);
    return adapter.getCurrentState();
  } finally {
    restore();
  }
}
