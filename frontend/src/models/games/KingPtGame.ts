import { BaseGameAdapter } from './GameAdapter';
import { GameState, Player, Suit, AIDifficulty, Card } from '../../types/game';
import { chooseKingPtCard } from '../../ai/games/king/KingPlayStrategy';
import { runOneAiFestaStep, KingAuctionController } from '../../ai/games/king/KingAuctionStrategy';
import { Deck } from '../Deck';
import { individualMatchResult } from '../matchResult';
import { manualPauseBlocksMutation } from '../../utils/pauseGatedTimer';
import { asSeat, physicalLeftOf } from './suecaRules';
import { trickWinnerIndex } from './trickUtils';
import { captureLastCompletedTrick, clearLastCompletedTrick } from './lastCompletedTrick';
import {
  auctionBidderOrder,
  auctionTurnIndexForSeat,
  bidAbsoluteValue,
  bidEquivalentPositive,
  canUseFourThreeThree,
  classifyKingNegotiationProposal,
  compareKingOffers,
  isLegalBuyerModality,
  isLegalKingBidAmount,
  isMandatoryKingSale,
  minBidToBeat,
  nextActiveBidder
} from './king/kingAuction';
import {
  emptyBreakdown,
  KingKohRevealState,
  KingRoundBreakdown,
  KingRoundSummary
} from './king/kingBreakdown';
import {
  accumulateFestaTrickBreakdown,
  accumulateTrickBreakdown,
  accumulateSyntheticAllNegativesBreakdown,
  buildBreakdownLines,
  buildSyntheticBreakdownLines,
  initBreakdownForRound,
  nullAuctionStartNote
} from './king/kingBreakdownHelpers';
import {
  KING_NEGATIVE_CONTRACTS,
  KING_NEGATIVE_GAMES,
  KING_TOTAL_GAMES,
  KingActiveContract,
  KingBid,
  KingBidType,
  KingFallbackReason,
  KingFestaChoice,
  KingFestaMode,
  KingFestaPhase,
  KingNegativeContract,
  KingPhase,
  kingGameTitle,
  kingSyntheticGameTitle,
  kingSyntheticRoundLabel,
  KingAuctionHistoryEntry,
  KingNegotiationLine
} from './king/kingContracts';
import {
  isKingSyntheticPreset,
  KING_SCORE_POPUP_ROUND,
  KING_SCORE_POPUP_SYNTHETIC_COMPLETE
} from './king/kingSyntheticMode';
import { resolvePresetId, type RulesPresetId } from '../../constants/rulesPresets';
import {
  appendKingAuctionHistory,
  buildDevAuctionHistoryFromActions
} from './king/kingAuctionHistory';
import {
  negativeTrickPenalty,
  settleFourByThreeFesta,
  settlePlayedFesta,
  syntheticAllNegativesTrickPenalty
} from './king/kingScoring';
import { applyHandSortToState } from '../../utils/handSort';
import { canKingEndRoundEarly } from '../../utils/earlyRoundEnd';
import { createKingVariantFlow } from './variantFlowApi';

export interface KingPtVariantState {
  phase: KingPhase;
  gameIndex: number;
  kohPlayerIndex: number;
  contract: KingNegativeContract | null;
  playerScores: number[];
  lastRoundDeltas: number[];
  trickNumber: number;
  tricksWonThisGame: number[];
  festaOwnerIndex: number;
  festaMode: KingFestaMode | null;
  festaPhase: KingFestaPhase;
  auctionOrder: number[];
  auctionTurnIndex: number;
  /** Seats still allowed to bid/pass this festa auction. */
  activeBidders: number[];
  /** Seats that passed permanently this auction. */
  passedBidders: number[];
  /** Seat whose turn it is (synced with auctionTurnIndex). */
  currentBidder: number | null;
  /** Standing offer — same reference as bestBid during auction/negotiation. */
  standingBid: KingBid | null;
  /** Historical max equivalent positives (≥4 permanently blocks 4×3×3). */
  highestEquivalentValue: number;
  bestBid: KingBid | null;
  requestedBid: KingBid | null;
  activeContract: KingActiveContract | null;
  benefitOwnerIndex: number | null;
  eightOrNullsPending: boolean;
  eightOrNullsTarget: number | null;
  waitingForFallback: boolean;
  /** Why fallback opened — UI copy only; does not change rules. */
  fallbackReason: KingFallbackReason | null;
  waitingForFestaSetup: boolean;
  chosenTrump: Suit | null;
  noTrumpChosen: boolean;
  firstPlayerIndex: number | null;
  roundStartScores: number[];
  roundBreakdown: KingRoundBreakdown;
  gameHistory: KingRoundSummary[];
  kohReveal: KingKohRevealState | null;
  nullAuctionStartNote: string | null;
  showScorePopup: string | null;
  waitingForEarlyEnd: boolean;
  scoringFrozen: boolean;
  earlyEndOffered: boolean;
  auctionPlayerActions: Partial<Record<number, KingBid | 'pass'>>;
  /** Chronological auction log for UI — reset each festa auction. */
  auctionHistory: KingAuctionHistoryEntry[];
  /** Latest negotiation exchange, visible without opening the auction history. */
  negotiationLines: KingNegotiationLine[];
  /**
   * DEV ONLY — next scripted bidder replies, in order.
   * Used by the V02 validation scene. Normal play keeps the AI rates.
   */
  devNegotiationScript?: Array<'refuse-eight' | 'accept-request'>;
  /**
   * DEV ONLY — when true, runAiFestaSteps / tickFestaAi are no-ops so auction
   * entry stays observable. Never set in production paths.
   */
  pauseFestaAiForDev?: boolean;
  /**
   * King Sintético: all six negative objectives active in one round (game 1).
   * Cleared on Festa handoff; match identity continues via rulesPresetId.
   * Legacy sessions may still carry `devSyntheticAllNegatives`.
   */
  syntheticAllNegatives?: boolean;
  /** @deprecated Prefer syntheticAllNegatives — still read on restore. */
  devSyntheticAllNegatives?: boolean;
  /**
   * After each auction voice (bid/pass) or on auction_result: block auto-advance
   * until the human confirms via confirmAuctionContinue.
   */
  waitingForAuctionContinue: boolean;
}

function empty4(): number[] {
  return [0, 0, 0, 0];
}

function defaultKingState(): KingPtVariantState {
  return {
    phase: 'negative',
    gameIndex: 0,
    kohPlayerIndex: 0,
    contract: 'no_tricks',
    playerScores: empty4(),
    lastRoundDeltas: empty4(),
    trickNumber: 0,
    tricksWonThisGame: empty4(),
    festaOwnerIndex: 0,
    festaMode: null,
    festaPhase: null,
    auctionOrder: [],
    auctionTurnIndex: 0,
    activeBidders: [],
    passedBidders: [],
    currentBidder: null,
    standingBid: null,
    highestEquivalentValue: 0,
    bestBid: null,
    requestedBid: null,
    activeContract: null,
    benefitOwnerIndex: null,
    eightOrNullsPending: false,
    eightOrNullsTarget: null,
    waitingForFallback: false,
    fallbackReason: null,
    waitingForFestaSetup: false,
    chosenTrump: null,
    noTrumpChosen: false,
    firstPlayerIndex: null,
    roundStartScores: empty4(),
    roundBreakdown: emptyBreakdown(),
    gameHistory: [],
    kohReveal: null,
    nullAuctionStartNote: null,
    showScorePopup: null,
    waitingForEarlyEnd: false,
    scoringFrozen: false,
    earlyEndOffered: false,
    auctionPlayerActions: {},
    auctionHistory: [],
    negotiationLines: [],
    waitingForAuctionContinue: false
  };
}

export function getKingPtState(state: GameState): KingPtVariantState {
  const vs = state.variantState?.kingPt as KingPtVariantState | undefined;
  if (!vs) return defaultKingState();
  const legacyPopup = (vs as { showScorePopup?: string | boolean | null }).showScorePopup;
  const showScorePopup =
    legacyPopup === true || legacyPopup === 'round'
      ? 'round'
      : typeof legacyPopup === 'string'
        ? legacyPopup
        : null;
  return {
    ...defaultKingState(),
    ...vs,
    roundBreakdown: {
      ...emptyBreakdown(),
      ...vs.roundBreakdown,
      penaltyCardsTaken: vs.roundBreakdown?.penaltyCardsTaken ?? [[], [], [], []]
    },
    gameHistory: vs.gameHistory ?? [],
    auctionHistory: vs.auctionHistory ?? [],
    negotiationLines: vs.negotiationLines ?? [],
    waitingForAuctionContinue: Boolean(vs.waitingForAuctionContinue),
    activeBidders: Array.isArray(vs.activeBidders)
      ? [...vs.activeBidders]
      : vs.festaPhase === 'auction' && Array.isArray(vs.auctionOrder)
        ? [...vs.auctionOrder]
        : [],
    passedBidders: Array.isArray(vs.passedBidders) ? [...vs.passedBidders] : [],
    currentBidder:
      typeof vs.currentBidder === 'number'
        ? vs.currentBidder
        : vs.festaPhase === 'auction' && Array.isArray(vs.auctionOrder)
          ? (vs.auctionOrder[vs.auctionTurnIndex ?? 0] ?? null)
          : null,
    standingBid: vs.standingBid ?? vs.bestBid ?? null,
    highestEquivalentValue: Math.max(
      typeof vs.highestEquivalentValue === 'number' ? vs.highestEquivalentValue : 0,
      vs.bestBid ? bidEquivalentPositive(vs.bestBid) : 0,
      vs.standingBid ? bidEquivalentPositive(vs.standingBid) : 0
    ),
    bestBid: vs.bestBid ?? vs.standingBid ?? null,
    showScorePopup,
    syntheticAllNegatives: Boolean(
      vs.syntheticAllNegatives ?? vs.devSyntheticAllNegatives
    )
  };
}

/** Combined-all-negatives round active (King Sintético game 1). */
export function isSyntheticAllNegatives(king: KingPtVariantState): boolean {
  return Boolean(king.syntheticAllNegatives);
}

/** @deprecated Prefer isSyntheticAllNegatives */
export function isDevSyntheticAllNegatives(king: KingPtVariantState): boolean {
  return isSyntheticAllNegatives(king);
}

export function simulateKohDraw(startPlayerIndex?: number): KingKohRevealState {
  const deck = new Deck('standard52');
  const sequence: KingKohRevealState['sequence'] = [];
  const start = startPlayerIndex ?? Math.floor(Math.random() * 4);
  let player = start;
  while (deck.getRemaining() > 0) {
    const card = deck.deal(1)[0];
    if (!card) break;
    sequence.push({ card, playerIndex: player });
    if (card.rank === 'K' && card.suit === 'hearts') {
      return { sequence, winnerIndex: player, startPlayerIndex: start, step: 0 };
    }
    player = (player + 1) % 4;
  }
  return { sequence, winnerIndex: 0, startPlayerIndex: start, step: 0 };
}

export function festaOwner(koh: number, gameIndex: number): number {
  return (koh + (gameIndex - KING_NEGATIVE_GAMES)) % 4;
}

export function gameLeader(koh: number, gameIndex: number): number {
  return ((koh + 2) % 4 + gameIndex) % 4;
}

export function isMen(card: Card): boolean {
  return card.rank === 'K' || card.rank === 'J';
}

function heartsLeadForbidden(king: KingPtVariantState): boolean {
  if (king.gameIndex >= KING_NEGATIVE_GAMES) return false;
  if (isSyntheticAllNegatives(king)) return true;
  return king.contract === 'no_hearts' || king.contract === 'no_king_hearts';
}

export function mustPlayKingOfHearts(player: Player, ledSuit: Suit | null, king: KingPtVariantState): boolean {
  if (king.gameIndex >= KING_NEGATIVE_GAMES) return false;
  if (!isSyntheticAllNegatives(king) && king.contract !== 'no_king_hearts') return false;
  if (!player.hand.some((c) => c.rank === 'K' && c.suit === 'hearts')) return false;
  // Lead: first legal chance only when the hand is hearts-only (cannot open another suit).
  if (ledSuit === null) return !hasNonHeart(player);
  // Follow: dump when void in the led suit.
  if (player.hand.some((c) => c.suit === ledSuit)) return false;
  return true;
}

function hasNonHeart(player: Player): boolean {
  return player.hand.some((c) => c.suit !== 'hearts');
}

function isFestaFlowBlocking(king: KingPtVariantState): boolean {
  return (
    king.festaPhase === 'auction' ||
    king.festaPhase === 'auction_result' ||
    king.festaPhase === 'negotiation' ||
    king.festaPhase === 'negotiation_counter' ||
    king.festaPhase === 'modality' ||
    king.waitingForFallback ||
    king.waitingForFestaSetup ||
    king.eightOrNullsPending
  );
}

export class KingPtGame extends BaseGameAdapter {
  variant = 'king' as const;
  private state?: GameState;

  getVariantFlow() {
    return createKingVariantFlow(this, getKingPtState);
  }

  initialize(playerNames: string[], options?: Record<string, unknown>): GameState {
    this.state = this.buildState(playerNames, options, empty4(), 0, true);
    return this.cloneState(this.state);
  }

  getCurrentState(): GameState {
    if (!this.state) throw new Error('KingPtGame not initialized');
    return this.cloneState(this.state);
  }

  protected getMutableEngineState(): GameState | undefined {
    return this.state;
  }

  getCurrentAuctionPlayer(king: KingPtVariantState): number | null {
    if (king.festaPhase !== 'auction') return null;
    if (king.currentBidder !== null && king.activeBidders.includes(king.currentBidder)) {
      return king.currentBidder;
    }
    return king.auctionOrder[king.auctionTurnIndex] ?? null;
  }

  private setStandingBid(king: KingPtVariantState, bid: KingBid | null): void {
    king.standingBid = bid;
    king.bestBid = bid;
  }

  private bumpWatermark(king: KingPtVariantState, bid: KingBid): void {
    const eq = bidEquivalentPositive(bid);
    if (eq > king.highestEquivalentValue) {
      king.highestEquivalentValue = eq;
    }
  }

  private syncAuctionTurnPointer(king: KingPtVariantState, seat: number | null): void {
    king.currentBidder = seat;
    king.auctionTurnIndex = auctionTurnIndexForSeat(king.auctionOrder, seat);
  }

  advanceKohRevealStep(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.phase !== 'koh_reveal' || !king.kohReveal) return;
    if (king.kohReveal.step < king.kohReveal.sequence.length - 1) {
      king.kohReveal.step += 1;
    }
    this.syncKing(king);
  }

  confirmKohReveal(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.phase !== 'koh_reveal' || !king.kohReveal) return;
    king.phase = 'negative';
    king.kohReveal = null;
    king.roundBreakdown = initBreakdownForRound(
      king.gameIndex,
      king.contract,
      king.festaMode,
      king.activeContract
    );
    this.deal(this.state);
    this.state.waitingForRoundStart = false;
    if (isKingSyntheticPreset(this.readRulesPresetId())) {
      this.applySyntheticCombinedRound(king);
    }
    this.syncKing(king);
  }

  submitAuctionPass(playerIndex: number): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.festaPhase !== 'auction') return;
    if (king.waitingForAuctionContinue) return;
    if (this.getCurrentAuctionPlayer(king) !== playerIndex) return;
    if (!king.activeBidders.includes(playerIndex)) return;
    if (king.passedBidders.includes(playerIndex)) return;
    // B13 — the standing leader cannot pass the offer away.
    if (this.winningBid(king)?.bidderIndex === playerIndex) return;

    king.auctionPlayerActions[playerIndex] = 'pass';
    king.auctionHistory = appendKingAuctionHistory(king.auctionHistory, playerIndex, 'pass');
    king.activeBidders = king.activeBidders.filter((s) => s !== playerIndex);
    if (!king.passedBidders.includes(playerIndex)) {
      king.passedBidders = [...king.passedBidders, playerIndex];
    }

    this.continueAuctionAfterVoice(king, playerIndex);
    king.waitingForAuctionContinue = true;
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  submitAuctionBid(playerIndex: number, bidType: KingBidType, amount: number): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.festaPhase !== 'auction') return;
    if (king.waitingForAuctionContinue) return;
    if (this.getCurrentAuctionPlayer(king) !== playerIndex) return;
    if (!king.activeBidders.includes(playerIndex)) return;
    if (king.passedBidders.includes(playerIndex)) return;
    if (this.winningBid(king)?.bidderIndex === playerIndex) return;
    if (!isLegalKingBidAmount(bidType, amount)) return;

    const bid: KingBid = { bidderIndex: playerIndex, bidType, amount };
    const standing = this.winningBid(king);
    if (compareKingOffers(bid, standing, king.auctionOrder) !== 'beats') return;

    king.auctionPlayerActions[playerIndex] = bid;
    king.auctionHistory = appendKingAuctionHistory(king.auctionHistory, playerIndex, 'bid', bid);
    this.bumpWatermark(king, bid);
    this.setStandingBid(king, bid);

    this.continueAuctionAfterVoice(king, playerIndex);
    king.waitingForAuctionContinue = true;
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  /**
   * Manual auction step: after a voice is shown (or auction_result), advance
   * exactly one step — next AI voice, or negotiation/fallback from result.
   */
  confirmAuctionContinue(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (!king.waitingForAuctionContinue) return;

    if (king.festaPhase === 'auction_result') {
      king.waitingForAuctionContinue = false;
      this.resolveAuctionResultPresentation(king);
      this.syncKing(king);
      this.runAiFestaSteps();
      return;
    }

    if (king.festaPhase !== 'auction') {
      king.waitingForAuctionContinue = false;
      this.syncKing(king);
      return;
    }

    king.waitingForAuctionContinue = false;
    this.syncKing(king);
    if (king.pauseFestaAiForDev) return;
    const current = this.getCurrentAuctionPlayer(king);
    if (current !== null && this.state.players[current]?.type === 'ai') {
      this.runOneAiFestaStep(getKingPtState(this.state));
    }
  }

  acceptContract(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.festaPhase !== 'negotiation' || king.eightOrNullsPending) return;
    if (king.activeContract || king.waitingForFestaSetup) return;
    const standing = this.winningBid(king);
    if (!standing) return;
    if (king.requestedBid) {
      const kind = classifyKingNegotiationProposal(standing, king.requestedBid);
      if (kind !== 'conversion' && kind !== 'increase') return;
      this.bumpWatermark(king, king.requestedBid);
      this.setStandingBid(king, king.requestedBid);
      this.applyContractFromBid(king, king.requestedBid);
    } else {
      this.applyContractFromBid(king, standing);
    }
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  rejectContract(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.festaPhase !== 'negotiation' || king.eightOrNullsPending) return;
    if (king.activeContract || king.waitingForFestaSetup) return;
    const standing = this.winningBid(king);
    if (!standing) return;
    if (isMandatoryKingSale(standing)) return;
    this.enterFallback(king, 'negotiation_failed');
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  requestHigherBid(bidType: KingBidType, amount: number): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.festaPhase !== 'negotiation' || king.eightOrNullsPending) return;
    if (king.activeContract || king.waitingForFestaSetup) return;
    const standing = this.winningBid(king);
    if (!standing) return;
    if (!isLegalKingBidAmount(bidType, amount)) return;
    const requested: KingBid = { bidderIndex: standing.bidderIndex, bidType, amount };
    const kind = classifyKingNegotiationProposal(standing, requested);
    if (kind !== 'increase' && kind !== 'conversion') return;
    king.requestedBid = requested;
    king.festaPhase = 'negotiation_counter';
    this.replaceNegotiationLines(king, {
      seat: king.festaOwnerIndex,
      kind: 'ask',
      bidType,
      amount
    });
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  respondToHigherBid(raise: boolean, bidType?: KingBidType, amount?: number): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    const standing = this.winningBid(king);
    if (!standing) return;
    const inCounter = king.festaPhase === 'negotiation_counter' && !!king.requestedBid;
    const inEight =
      king.eightOrNullsPending && king.eightOrNullsTarget === standing.bidderIndex;
    const pendingConversion =
      king.festaPhase === 'negotiation' && !!king.requestedBid && !king.eightOrNullsPending;
    if (!inCounter && !inEight && !(pendingConversion && !raise)) return;
    if (king.activeContract || king.waitingForFestaSetup) return;

    if (!raise) {
      if (inCounter) {
        this.appendNegotiationLine(king, { seat: standing.bidderIndex, kind: 'refuses' });
      }
      this.clearNegotiationProposal(king);
      this.syncKing(king);
      this.runAiFestaSteps();
      return;
    }
    if (bidType === undefined || amount === undefined) return;
    const proposal: KingBid = { bidderIndex: standing.bidderIndex, bidType, amount };
    const kind = classifyKingNegotiationProposal(standing, proposal);
    if (kind === 'illegal' || kind === 'decrease') return;
    const matchesRequest =
      !!king.requestedBid &&
      king.requestedBid.bidType === proposal.bidType &&
      king.requestedBid.amount === proposal.amount;
    if (kind === 'increase' || kind === 'same' || (kind === 'conversion' && matchesRequest)) {
      if (kind !== 'same') {
        this.bumpWatermark(king, proposal);
        this.setStandingBid(king, proposal);
      }
      this.appendNegotiationLine(king, {
        seat: standing.bidderIndex,
        kind: matchesRequest ? 'accepts_request' : 'offers',
        bidType: proposal.bidType,
        amount: proposal.amount
      });
      this.clearNegotiationProposal(king);
      this.syncKing(king);
      this.runAiFestaSteps();
      return;
    }
    king.requestedBid = proposal;
    king.eightOrNullsPending = false;
    king.eightOrNullsTarget = null;
    king.festaPhase = 'negotiation';
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  declareEightOrNulls(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.festaPhase !== 'negotiation' || !this.winningBid(king) || king.eightOrNullsPending) return;
    if (king.activeContract || king.waitingForFestaSetup) return;
    const standing = this.winningBid(king);
    if (!standing) return;
    king.eightOrNullsPending = true;
    king.eightOrNullsTarget = standing.bidderIndex;
    this.replaceNegotiationLines(king, { seat: king.festaOwnerIndex, kind: 'eight_or_nulls' });
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  respondEightOrNulls(bidderIndex: number, offerEight: boolean): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (!king.eightOrNullsPending || king.eightOrNullsTarget !== bidderIndex) return;
    const standing = this.winningBid(king);
    if (!standing || standing.bidderIndex !== bidderIndex) return;
    if (!offerEight) {
      this.appendNegotiationLine(king, { seat: bidderIndex, kind: 'refuses' });
      this.clearNegotiationProposal(king);
      this.syncKing(king);
      this.runAiFestaSteps();
      return;
    }
    const proposal: KingBid = { bidderIndex, bidType: 'positive', amount: 8 };
    const kind = classifyKingNegotiationProposal(standing, proposal);
    if (kind === 'illegal' || kind === 'decrease') return;
    if (kind === 'increase') {
      this.bumpWatermark(king, proposal);
      this.setStandingBid(king, proposal);
    }
    this.appendNegotiationLine(king, {
      seat: bidderIndex,
      kind: 'offers',
      bidType: 'positive',
      amount: 8
    });
    this.clearNegotiationProposal(king);
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  chooseFallback(choice: KingFestaChoice): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.festaPhase === 'modality') {
      this.chooseBuyerModality(king, choice);
      return;
    }
    if (!king.waitingForFallback) return;

    if (choice === 'four_by_three') {
      if (!canUseFourThreeThree(king.bestBid, king.highestEquivalentValue)) return;
      king.waitingForFallback = false;
      king.fallbackReason = null;
      king.benefitOwnerIndex = king.festaOwnerIndex;
      this.completeFourByThree(king, king.festaOwnerIndex);
      return;
    }

    king.waitingForFallback = false;
    king.fallbackReason = null;
    king.benefitOwnerIndex = king.festaOwnerIndex;

    if (choice === 'nulos') {
      king.festaMode = 'negative_festa';
      king.festaPhase = 'setup';
      king.waitingForFestaSetup = true;
      king.noTrumpChosen = true;
      king.chosenTrump = null;
    } else {
      king.festaMode = 'positive';
      king.festaPhase = 'setup';
      king.waitingForFestaSetup = true;
      king.noTrumpChosen = choice === 'no_trump';
      if (choice === 'trump') {
        const suits: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];
        king.chosenTrump = suits[king.gameIndex % 4];
      }
    }
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  setupFesta(trump: Suit | null, noTrump: boolean, firstPlayerIndex: number): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (!king.waitingForFestaSetup) return;
    const forceNoTrump = king.festaMode === 'negative_festa';
    king.chosenTrump = forceNoTrump ? null : trump;
    king.noTrumpChosen = forceNoTrump || noTrump || trump === null;
    king.firstPlayerIndex = firstPlayerIndex;
    king.waitingForFestaSetup = false;
    this.startPlay(king);
    this.syncKing(king);
  }

  confirmFestaSetup(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (!king.waitingForFestaSetup) return;
    const owner = king.benefitOwnerIndex ?? king.festaOwnerIndex;
    if (king.festaMode === 'negative_festa') {
      king.noTrumpChosen = true;
      king.chosenTrump = null;
    }
    const suits: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];
    const trump = king.noTrumpChosen ? null : king.chosenTrump ?? suits[king.gameIndex % 4];
    const first = king.firstPlayerIndex ?? owner;
    this.setupFesta(trump, king.noTrumpChosen || trump === null, first);
  }

  dismissScorePopup(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    king.showScorePopup = null;
    this.syncKing(king);
  }

  /**
   * UX-ROUND-01 — promote synthetic completion cue → score sheet.
   * No-op unless `showScorePopup === synthetic_complete`.
   */
  promoteSyntheticRoundComplete(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (king.showScorePopup !== KING_SCORE_POPUP_SYNTHETIC_COMPLETE) return;
    king.showScorePopup = KING_SCORE_POPUP_ROUND;
    this.syncKing(king);
  }

  private applyContractFromBid(king: KingPtVariantState, bid: KingBid): void {
    king.activeContract = {
      bidType: bid.bidType,
      amount: bid.amount,
      bidderIndex: bid.bidderIndex,
      beneficiaryIndex: king.festaOwnerIndex
    };
    king.benefitOwnerIndex = bid.bidderIndex;
    king.festaMode = null;
    king.festaPhase = 'modality';
    king.waitingForFestaSetup = false;
    king.waitingForFallback = false;
    king.requestedBid = null;
    king.eightOrNullsPending = false;
    king.eightOrNullsTarget = null;
    king.negotiationLines = [];
    king.noTrumpChosen = false;
    king.chosenTrump = null;
  }

  /** Buyer chooses the modality. The accepted offer stays as it was. */
  private chooseBuyerModality(king: KingPtVariantState, choice: KingFestaChoice): void {
    const contract = king.activeContract;
    if (!this.state || king.festaPhase !== 'modality' || !contract) return;
    if (this.state.waitingForRoundEnd || this.state.isGameOver) return;
    if (!isLegalBuyerModality(contract, choice)) return;
    if (choice === 'four_by_three') {
      this.completeFourByThree(king, contract.bidderIndex);
      return;
    }
    king.festaMode = choice === 'nulos' ? 'negative_festa' : 'positive';
    king.festaPhase = 'setup';
    king.waitingForFestaSetup = true;
    king.noTrumpChosen = choice !== 'trump';
    king.chosenTrump = null;
    if (choice === 'trump') {
      const suits: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];
      king.chosenTrump = suits[king.gameIndex % 4];
    }
    this.syncKing(king);
    this.runAiFestaSteps();
  }

  /** 4×3×3 ends the festa. No tricks are played and the deal is left as it is. */
  private completeFourByThree(king: KingPtVariantState, chooser: number): void {
    if (!this.state) return;
    if (this.state.waitingForRoundEnd || this.state.isGameOver) return;
    const contract = king.activeContract;
    const settled = settleFourByThreeFesta(chooser, contract);
    king.tricksWonThisGame = settled.tricks;
    king.trickNumber = 13;
    king.festaMode = 'positive';
    king.festaPhase = null;
    king.waitingForFallback = false;
    king.waitingForFestaSetup = false;
    king.fallbackReason = null;
    king.chosenTrump = null;
    king.noTrumpChosen = true;
    king.firstPlayerIndex = null;
    this.state.trumpSuit = null;
    this.state.currentTrick = [];
    king.roundBreakdown = initBreakdownForRound(
      king.gameIndex,
      king.contract,
      king.festaMode,
      contract
    );
    king.roundBreakdown.tricksWon = [...settled.tricks];
    king.roundBreakdown.lines = contract
      ? [
          '4×3×3',
          `Transferência ${bidAbsoluteValue(contract)}`,
          'Quem escolhe +100',
          'Outros +75'
        ]
      : ['4×3×3', 'Dono +100', 'Outros +75 cada'];
    this.applyDeltas(king, settled.deltas);
    this.advanceOrFinish(king);
    this.syncKing(king);
  }

  private syncKing(king: KingPtVariantState): void {
    const rulesPresetId = this.readRulesPresetId();
    this.state!.variantState = { ...this.state!.variantState, kingPt: king, rulesPresetId };
  }

  private winningBid(king: KingPtVariantState): KingBid | null {
    return king.standingBid ?? king.bestBid;
  }

  /** Start a new exchange. The previous reply leaves the sheet. */
  private replaceNegotiationLines(king: KingPtVariantState, line: KingNegotiationLine): void {
    king.negotiationLines = [line];
  }

  /** Add the bidder's reply under the ask that is already on the sheet. */
  private appendNegotiationLine(king: KingPtVariantState, line: KingNegotiationLine): void {
    king.negotiationLines = [...(king.negotiationLines ?? []), line].slice(-4);
  }

  /**
   * DEV ONLY — V02 validation replies. Does not change the AI rates.
   * A step is consumed only when it matches the reply that is due.
   */
  private applyDevNegotiationScript(king: KingPtVariantState): boolean {
    if (process.env.NODE_ENV !== 'development') return false;
    const next = king.devNegotiationScript?.[0];
    if (!next) return false;
    if (next === 'refuse-eight' && king.eightOrNullsPending && king.eightOrNullsTarget != null) {
      const target = king.eightOrNullsTarget;
      king.devNegotiationScript = king.devNegotiationScript!.slice(1);
      this.syncKing(king);
      this.respondEightOrNulls(target, false);
      return true;
    }
    if (next === 'accept-request' && king.festaPhase === 'negotiation_counter' && king.requestedBid) {
      const request = king.requestedBid;
      king.devNegotiationScript = king.devNegotiationScript!.slice(1);
      this.syncKing(king);
      this.respondToHigherBid(true, request.bidType, request.amount);
      return true;
    }
    return false;
  }

  /** Drop a pending request or eight-or-nulls ask. The standing offer stays. */
  private clearNegotiationProposal(king: KingPtVariantState): void {
    king.requestedBid = null;
    king.eightOrNullsPending = false;
    king.eightOrNullsTarget = null;
    king.festaPhase = 'negotiation';
  }

  /**
   * After a legal voice: close when nobody else can change the winner.
   * Otherwise the next turn is a challenger, never the standing leader.
   */
  private continueAuctionAfterVoice(king: KingPtVariantState, fromSeat: number): void {
    const standing = this.winningBid(king);
    if (!standing) {
      if (king.activeBidders.length === 0) {
        this.finishAuction(king);
        return;
      }
      const next = nextActiveBidder(king.auctionOrder, king.activeBidders, fromSeat);
      this.syncAuctionTurnPointer(king, next);
      return;
    }

    const live = king.activeBidders.filter(
      (seat) =>
        seat !== standing.bidderIndex &&
        minBidToBeat(standing, king.auctionOrder, seat) !== null
    );
    if (live.length === 0) {
      this.finishAuction(king);
      return;
    }
    const next = nextActiveBidder(king.auctionOrder, live, fromSeat);
    this.syncAuctionTurnPointer(king, next);
  }

  private finishAuction(king: KingPtVariantState): void {
    const standing = this.winningBid(king);
    if (king.activeBidders.length === 1 && standing?.bidderIndex === king.activeBidders[0]) {
      this.syncAuctionTurnPointer(king, king.activeBidders[0]);
    } else {
      this.syncAuctionTurnPointer(king, null);
    }
    // Presentation pause — negotiation / fallback only after confirmAuctionContinue.
    king.festaPhase = 'auction_result';
    king.waitingForAuctionContinue = true;
  }

  /** Advance from auction result presentation to negotiation or no-bids fallback. */
  private resolveAuctionResultPresentation(king: KingPtVariantState): void {
    if (king.festaPhase !== 'auction_result') return;
    // Prefer standingBid; keep bestBid in sync for negotiation APIs.
    if (king.standingBid && !king.bestBid) {
      king.bestBid = king.standingBid;
    }
    if (king.bestBid && !king.standingBid) {
      king.standingBid = king.bestBid;
    }
    if (!king.bestBid) {
      this.enterFallback(king, 'no_bids');
      return;
    }
    king.festaPhase = 'negotiation';
  }

  private enterFallback(king: KingPtVariantState, reason: KingFallbackReason): void {
    king.festaPhase = 'fallback';
    king.waitingForFallback = true;
    king.fallbackReason = reason;
    king.eightOrNullsPending = false;
    king.requestedBid = null;
    king.negotiationLines = [];
  }

  private startAuction(king: KingPtVariantState): void {
    king.festaPhase = 'auction';
    king.auctionOrder = auctionBidderOrder(king.festaOwnerIndex);
    king.activeBidders = [...king.auctionOrder];
    king.passedBidders = [];
    king.highestEquivalentValue = 0;
    this.setStandingBid(king, null);
    king.requestedBid = null;
    king.activeContract = null;
    king.benefitOwnerIndex = null;
    king.eightOrNullsPending = false;
    king.eightOrNullsTarget = null;
    king.negotiationLines = [];
    king.waitingForFallback = false;
    king.fallbackReason = null;
    king.waitingForFestaSetup = false;
    king.nullAuctionStartNote = null;
    king.auctionPlayerActions = {};
    king.auctionHistory = [];
    king.waitingForAuctionContinue = false;
    this.syncAuctionTurnPointer(king, king.auctionOrder[0] ?? null);
  }

  /**
   * Drain AI festa steps for non-auction phases (negotiation / fallback / setup).
   * Auction pacing is host-driven via tickFestaAi — never drain auction here.
   */
  private runAiFestaSteps(): boolean {
    if (!this.state) return false;
    if (this.state.isPaused) return false;
    const king = getKingPtState(this.state);
    if (king.pauseFestaAiForDev) return false;
    if (king.festaPhase === 'auction' || king.festaPhase === 'auction_result') {
      return false;
    }
    let guard = 0;
    let any = false;
    while (guard++ < 24) {
      const acted = this.runOneAiFestaStep(getKingPtState(this.state));
      if (!acted) break;
      any = true;
    }
    return any;
  }

  /**
   * Host scheduler entry: at most one auction AI action per call when not
   * waiting for Continuar. auction_result never auto-advances (manual confirm).
   * Other phases may drain.
   */
  tickFestaAi(): boolean {
    if (!this.state) return false;
    if (this.state.isPaused) return false;
    const king = getKingPtState(this.state);
    if (king.pauseFestaAiForDev) return false;
    if (king.waitingForAuctionContinue) return false;
    if (king.festaPhase === 'auction_result') return false;
    if (king.festaPhase === 'auction') {
      return this.runOneAiFestaStep(king);
    }
    return this.runAiFestaSteps();
  }

  private runOneAiFestaStep(king: KingPtVariantState): boolean {
    if (this.applyDevNegotiationScript(king)) return true;
    const controller: KingAuctionController = {
      getCurrentAuctionPlayer: (k) => this.getCurrentAuctionPlayer(k),
      submitAuctionPass: (p) => this.submitAuctionPass(p),
      submitAuctionBid: (p, bt, amt) => this.submitAuctionBid(p, bt, amt),
      respondToHigherBid: (accept, bt, amt) => this.respondToHigherBid(accept, bt, amt),
      respondEightOrNulls: (target, accept) => this.respondEightOrNulls(target, accept),
      acceptContract: () => this.acceptContract(),
      chooseFallback: (type) => this.chooseFallback(type as Parameters<typeof this.chooseFallback>[0]),
      confirmFestaSetup: () => this.confirmFestaSetup(),
    };
    return runOneAiFestaStep(
      king,
      this.state!.players,
      controller,
      this.state!.aiDifficulty ?? 'medium'
    );
  }

  private buildState(
    playerNames: string[],
    options: Record<string, unknown> | undefined,
    scores: number[],
    gameIndex: number,
    withKohReveal: boolean
  ): GameState {
    const localPlayerIndex = options?.localPlayerIndex as number | undefined;
    const multiplayerSlots = options?.multiplayerSlots as Array<'human' | 'ai'> | undefined;
    const isFesta = gameIndex >= KING_NEGATIVE_GAMES;
    const kohReveal = withKohReveal ? simulateKohDraw() : null;

    const kohIndex = (options?.kohPlayerIndex as number | undefined) ?? kohReveal?.winnerIndex ?? 0;
    const pauseFestaAiForDev =
      process.env.NODE_ENV === 'development' && Boolean(options?.pauseFestaAiForDev);

    const king: KingPtVariantState = {
      ...defaultKingState(),
      phase: withKohReveal ? 'koh_reveal' : isFesta ? 'festa_setup' : 'negative',
      gameIndex,
      kohPlayerIndex: kohIndex,
      contract: isFesta ? null : KING_NEGATIVE_CONTRACTS[gameIndex].id,
      playerScores: [...scores],
      festaOwnerIndex: isFesta ? festaOwner(kohIndex, gameIndex) : kohIndex,
      roundStartScores: [...scores],
      kohReveal,
      gameHistory: (options?.gameHistory as KingRoundSummary[]) ?? [],
      ...(pauseFestaAiForDev ? { pauseFestaAiForDev: true } : {})
    };

    if (isFesta) this.startAuction(king);
    if (!withKohReveal && !isFesta) {
      king.roundBreakdown = initBreakdownForRound(
        king.gameIndex,
        king.contract,
        king.festaMode,
        king.activeContract
      );
    }

    const players = this.buildPlayers(playerNames, localPlayerIndex, multiplayerSlots);
    const leader = gameLeader(king.kohPlayerIndex, gameIndex);
    const rulesPresetId = resolvePresetId(
      'king',
      options?.rulesPresetId as string | undefined
    );

    const state: GameState = {
      variant: 'king',
      players,
      currentPlayerIndex: leader,
      dealerIndex: (leader + 3) % 4,
      trumpSuit: null,
      trumpCard: null,
      currentTrick: [],
      trickLeader: leader,
      scores: { team1: scores[0] + scores[2], team2: scores[1] + scores[3] },
      gameScore: { team1: 0, team2: 0 },
      completedPentes: [],
      round: gameIndex + 1,
      isGameOver: false,
      winner: null,
      matchResult: null,
      lastTrickWinner: null,
      waitingForTrickEnd: false,
      nextTrickLeader: null,
      isFirstTrick: true,
      dealingMethod: 'A',
      dealingDirection: 'left',
      playDirection: 'right',
      dealAlignment: 'same',
      waitingForRoundStart: withKohReveal || isFesta,
      waitingForRoundEnd: false,
      waitingForGameStart: false,
      playedCards: [],
      isPaused: false,
      playerName: players[0]?.name || 'Player 1',
      aiDifficulty: (options?.aiDifficulty as AIDifficulty) || 'medium',
      partnerSignals: [],
      variantState: { kingPt: king, rulesPresetId }
    };

    this.state = state;

    if (!withKohReveal && !isFesta) this.deal(state);
    if (isFesta) {
      this.deal(state);
      this.runAiFestaSteps();
    }
    return state;
  }

  /**
   * DEV fixture. Eleven legal voices: rising positives, one null preference,
   * then the two passes that close the auction. Not a rules change.
   */
  private seedDevAuctionChronicle(
    king: KingPtVariantState,
    phase: 'auction_result' | 'negotiation'
  ): void {
    const voices: Array<{
      seat: number;
      action: 'bid' | 'pass';
      bidType?: KingBidType;
      amount?: number;
    }> = [
      { seat: 1, action: 'bid', bidType: 'positive', amount: 1 },
      { seat: 2, action: 'bid', bidType: 'positive', amount: 2 },
      { seat: 3, action: 'bid', bidType: 'positive', amount: 3 },
      { seat: 1, action: 'bid', bidType: 'positive', amount: 4 },
      { seat: 2, action: 'bid', bidType: 'positive', amount: 5 },
      { seat: 3, action: 'bid', bidType: 'positive', amount: 6 },
      { seat: 1, action: 'bid', bidType: 'positive', amount: 7 },
      { seat: 2, action: 'bid', bidType: 'positive', amount: 8 },
      { seat: 3, action: 'bid', bidType: 'null', amount: 3 },
      { seat: 1, action: 'pass' },
      { seat: 2, action: 'pass' }
    ];
    let history: KingPtVariantState['auctionHistory'] = [];
    for (const voice of voices) {
      history = appendKingAuctionHistory(
        history,
        voice.seat,
        voice.action,
        voice.action === 'bid' && voice.bidType && voice.amount != null
          ? { bidType: voice.bidType, amount: voice.amount }
          : undefined
      );
    }
    const winning: KingBid = { bidderIndex: 3, bidType: 'null', amount: 3 };
    king.auctionHistory = history;
    king.auctionOrder = auctionBidderOrder(king.festaOwnerIndex);
    king.auctionPlayerActions = {
      1: 'pass',
      2: 'pass',
      3: winning
    };
    king.passedBidders = [1, 2];
    king.activeBidders = [3];
    king.currentBidder = null;
    king.auctionTurnIndex = king.auctionOrder.length;
    this.setStandingBid(king, winning);
    king.highestEquivalentValue = bidEquivalentPositive(winning);
    king.festaPhase = phase;
    king.waitingForAuctionContinue = false;
    king.festaMode = null;
    king.activeContract = null;
    king.negotiationLines = [];
    king.eightOrNullsPending = false;
    king.pauseFestaAiForDev = true;
  }

  /**
   * DEV ONLY — deterministic jump into festa games 7–10.
   * Outside development, falls back to a normal initialize (KOH).
   */
  applyDevFestaFixture(
    playerNames: string[],
    jump: {
      festaGameNumber: number;
      festaPhase?: KingFestaPhase | string | null;
      liveAuction?: boolean;
      devScene?: {
        id: string;
        bidType?: KingBidType;
        amount?: number;
        buyerLocal?: boolean;
        keptFesta?: boolean;
        zeroScores?: boolean;
        negotiationScript?: Array<'refuse-eight' | 'accept-request'>;
      };
    },
    options?: Record<string, unknown>
  ): GameState {
    if (process.env.NODE_ENV !== 'development') {
      return this.initialize(playerNames, options);
    }

    const n = jump.festaGameNumber;
    if (!Number.isInteger(n) || n < 7 || n > 10) {
      return this.initialize(playerNames, options);
    }

    const gameIndex = n - 1;
    const phaseRaw = jump.festaPhase ?? 'auction';
    const validPhases: KingFestaPhase[] = [
      'auction',
      'negotiation',
      'negotiation_counter',
      'fallback',
      'modality',
      'setup'
    ];
    const festaPhase: KingFestaPhase = validPhases.includes(phaseRaw as KingFestaPhase)
      ? (phaseRaw as KingFestaPhase)
      : 'auction';

    // Default auction jump stays paused for static observe; liveAuction enables pacing smoke.
    const pauseForAuction = festaPhase === 'auction' && !jump.liveAuction;
    const dummyScores = [-180, 60, -120, 240];
    this.state = this.buildState(
      playerNames,
      {
        ...options,
        kohPlayerIndex: (options?.kohPlayerIndex as number | undefined) ?? 0,
        pauseFestaAiForDev: pauseForAuction
      },
      [...dummyScores],
      gameIndex,
      false
    );

    const king = getKingPtState(this.state);
    if (jump.devScene) this.applyDevValidationScene(king, festaPhase, jump.devScene);
    else this.applyDevFestaPhaseFixture(king, festaPhase);
    if (jump.devScene?.id === 'v08' || jump.devScene?.id === 'v09') {
      this.seedDevAuctionChronicle(
        king,
        jump.devScene.id === 'v08' ? 'auction_result' : 'negotiation'
      );
    }
    this.syncKing(king);
    return this.getCurrentState();
  }

  /**
   * DEV ONLY — mid-round negative contract with sample captured cards / deltas.
   * Outside development, falls back to normal initialize.
   */
  applyDevNegativeFixture(
    playerNames: string[],
    contract: KingNegativeContract,
    options?: Record<string, unknown>
  ): GameState {
    if (process.env.NODE_ENV !== 'development') {
      return this.initialize(playerNames, options);
    }

    const gameIndex = KING_NEGATIVE_CONTRACTS.findIndex((c) => c.id === contract);
    if (gameIndex < 0) {
      return this.initialize(playerNames, options);
    }

    const roundStartScores =
      (options?.roundStartScores as number[] | undefined) ?? [-50, 20, -30, 60];
    const lastRoundDeltas =
      (options?.lastRoundDeltas as number[] | undefined) ?? [0, 0, 0, 0];
    const playerScores =
      (options?.playerScores as number[] | undefined) ??
      roundStartScores.map((s, i) => s + (lastRoundDeltas[i] ?? 0));
    const penaltyCardsTaken =
      (options?.penaltyCardsTaken as Card[][] | undefined) ?? [[], [], [], []];

    this.state = this.buildState(
      playerNames,
      {
        ...options,
        kohPlayerIndex: (options?.kohPlayerIndex as number | undefined) ?? 0
      },
      [...playerScores],
      gameIndex,
      false
    );

    const king = getKingPtState(this.state);
    king.phase = 'negative';
    king.contract = contract;
    king.gameIndex = gameIndex;
    king.roundStartScores = [...roundStartScores];
    king.lastRoundDeltas = [...lastRoundDeltas];
    king.playerScores = [...playerScores];
    king.trickNumber = 5;
    king.roundBreakdown = initBreakdownForRound(
      king.gameIndex,
      king.contract,
      king.festaMode,
      king.activeContract
    );
    king.roundBreakdown.penaltyCardsTaken = penaltyCardsTaken.map((row) => [...row]);
    this.state!.waitingForRoundStart = false;
    this.state!.waitingForRoundEnd = false;
    this.syncKing(king);
    return this.getCurrentState();
  }

  /**
   * DEV ONLY — land an author-validation scene on the real festa controls.
   * Auction scenes stay on the auction already started by buildState.
   */
  private applyDevValidationScene(
    king: KingPtVariantState,
    phase: KingFestaPhase,
    scene: {
      id: string;
      bidType?: KingBidType;
      amount?: number;
      buyerLocal?: boolean;
      keptFesta?: boolean;
      zeroScores?: boolean;
      negotiationScript?: Array<'refuse-eight' | 'accept-request'>;
    }
  ): void {
    if (phase === 'auction' || phase == null) return;
    const owner = king.festaOwnerIndex;
    const bidder = scene.buyerLocal ? 0 : (owner + 1) % 4;
    if (bidder === owner || !scene.bidType || !scene.amount) return;
    const bid: KingBid = { bidderIndex: bidder, bidType: scene.bidType, amount: scene.amount };
    king.auctionOrder = auctionBidderOrder(owner);
    king.auctionTurnIndex = king.auctionOrder.length;
    king.passedBidders = king.auctionOrder.filter((seat) => seat !== bidder);
    king.activeBidders = [bidder];
    king.currentBidder = bidder;
    king.auctionPlayerActions = { [bidder]: bid };
    king.passedBidders.forEach((seat) => {
      king.auctionPlayerActions[seat] = 'pass';
    });
    king.auctionHistory = buildDevAuctionHistoryFromActions(
      king.auctionOrder,
      king.auctionPlayerActions
    );
    king.pauseFestaAiForDev = false;
    this.setStandingBid(king, bid);
    king.highestEquivalentValue = bidEquivalentPositive(bid);

    if (scene.keptFesta) {
      king.activeContract = null;
      this.enterFallback(king, 'negotiation_failed');
      return;
    }

    if (phase === 'negotiation') {
      king.festaPhase = 'negotiation';
      king.activeContract = null;
      king.festaMode = null;
      king.negotiationLines = [];
      if (scene.negotiationScript) {
        king.devNegotiationScript = [...scene.negotiationScript];
      }
      return;
    }

    if (phase === 'modality') {
      this.applyContractFromBid(king, bid);
      if (scene.zeroScores) {
        king.playerScores = [0, 0, 0, 0];
        if (this.state) {
          this.state.scores = { team1: 0, team2: 0 };
        }
      }
    }
  }

  /** Advance a post-auction festa fixture to a valid later phase (DEV). */
  private applyDevFestaPhaseFixture(king: KingPtVariantState, phase: KingFestaPhase): void {
    if (phase === 'auction' || phase == null) return;

    const owner = king.festaOwnerIndex;
    const bidder = (owner + 1) % 4;
    const bid: KingBid = { bidderIndex: bidder, bidType: 'positive', amount: 5 };
    king.auctionOrder = auctionBidderOrder(owner);
    king.auctionTurnIndex = king.auctionOrder.length;
    king.auctionPlayerActions = {
      [bidder]: bid,
      [(owner + 2) % 4]: 'pass',
      [(owner + 3) % 4]: 'pass'
    };
    king.auctionHistory = buildDevAuctionHistoryFromActions(
      king.auctionOrder,
      king.auctionPlayerActions
    );
    king.pauseFestaAiForDev = false;

    if (phase === 'fallback') {
      this.setStandingBid(king, null);
      king.activeBidders = [];
      king.passedBidders = [...king.auctionOrder];
      king.currentBidder = null;
      king.highestEquivalentValue = 0;
      king.auctionPlayerActions = {
        [(owner + 1) % 4]: 'pass',
        [(owner + 2) % 4]: 'pass',
        [(owner + 3) % 4]: 'pass'
      };
      king.auctionHistory = buildDevAuctionHistoryFromActions(
        king.auctionOrder,
        king.auctionPlayerActions
      );
      this.enterFallback(king, 'no_bids');
      return;
    }

    this.setStandingBid(king, bid);
    king.highestEquivalentValue = Math.max(king.highestEquivalentValue, bidEquivalentPositive(bid));
    king.activeBidders = [bidder];
    king.passedBidders = king.auctionOrder.filter((s) => s !== bidder);
    king.currentBidder = bidder;

    if (phase === 'negotiation') {
      king.festaPhase = 'negotiation';
      return;
    }

    if (phase === 'negotiation_counter') {
      king.festaPhase = 'negotiation_counter';
      king.requestedBid = { bidderIndex: bidder, bidType: 'positive', amount: 6 };
      return;
    }

    if (phase === 'modality') {
      this.applyContractFromBid(king, bid);
    }

    if (phase === 'setup') {
      // DEV: local seat (0) configures so jump is interactive for UX smoke.
      const setupBid: KingBid = { bidderIndex: 0, bidType: 'positive', amount: 5 };
      this.setStandingBid(king, setupBid);
      king.highestEquivalentValue = Math.max(
        king.highestEquivalentValue,
        bidEquivalentPositive(setupBid)
      );
      king.activeBidders = [0];
      king.passedBidders = [1, 2, 3];
      king.currentBidder = 0;
      king.auctionPlayerActions = {
        0: setupBid,
        1: 'pass',
        2: 'pass',
        3: 'pass'
      };
      king.auctionHistory = buildDevAuctionHistoryFromActions(
        king.auctionOrder,
        king.auctionPlayerActions
      );
      this.applyContractFromBid(king, setupBid);
      // DEV jump named "setup" already has a modality. Product play stops on modality first.
      king.festaMode = 'positive';
      king.festaPhase = 'setup';
      king.waitingForFestaSetup = true;
      king.noTrumpChosen = false;
    }
  }

  private buildPlayers(
    names: string[],
    localPlayerIndex?: number,
    multiplayerSlots?: Array<'human' | 'ai'>
  ): Player[] {
    const humanIndex =
      localPlayerIndex !== undefined && localPlayerIndex >= 0 ? localPlayerIndex : 0;
    return names.slice(0, 4).map((name, index) => {
      const isHuman = index === humanIndex;
      const type = isHuman
        ? 'human'
        : multiplayerSlots !== undefined
          ? (multiplayerSlots[index] === 'ai' ? 'ai' : 'remote')
          : 'ai';
      return {
        id: `player_${index}`,
        name,
        hand: [],
        team: (index % 2 === 0 ? 1 : 2) as 1 | 2,
        type
      };
    });
  }

  private deal(state: GameState): void {
    const deck = new Deck('standard52');
    state.players.forEach((p) => {
      p.hand = [];
    });
    const firstDealt = physicalLeftOf(asSeat(state.dealerIndex));
    for (let n = 0; n < 52; n++) {
      const card = deck.deal(1)[0];
      if (card) state.players[asSeat(firstDealt + n)].hand.push(card);
    }
    applyHandSortToState(state);
  }

  private startPlay(king: KingPtVariantState): void {
    king.trickNumber = 0;
    king.tricksWonThisGame = empty4();
    king.lastRoundDeltas = empty4();
    king.roundStartScores = [...king.playerScores];
    king.festaPhase = null;
    king.scoringFrozen = false;
    king.earlyEndOffered = false;
    king.waitingForEarlyEnd = false;
    king.phase = king.gameIndex >= KING_NEGATIVE_GAMES ? 'festa_play' : 'negative';
    king.roundBreakdown = initBreakdownForRound(
      king.gameIndex,
      king.contract,
      king.festaMode,
      king.activeContract
    );

    if (king.activeContract) {
      const { beneficiaryIndex, bidderIndex, bidType, amount } = king.activeContract;
      const points = bidAbsoluteValue(king.activeContract);
      king.roundBreakdown.offerTransfer = {
        beneficiary: beneficiaryIndex,
        bidder: bidderIndex,
        points
      };
      if (bidType === 'null') {
        king.roundBreakdown.nullTransfer = {
          beneficiary: beneficiaryIndex,
          bidder: bidderIndex,
          amount
        };
      }
      if (king.festaMode === 'positive') {
        king.roundBreakdown.positiveTransfer = {
          beneficiary: beneficiaryIndex,
          bidder: bidderIndex,
          amount: points / 25
        };
      }
      king.nullAuctionStartNote =
        king.festaMode === 'negative_festa' && bidType === 'null'
          ? nullAuctionStartNote(beneficiaryIndex, bidderIndex, amount, 'pt')
          : null;
    } else {
      king.nullAuctionStartNote = null;
    }

    if (king.festaMode === 'negative_festa') {
      const start = settlePlayedFesta('negative_festa', empty4(), king.activeContract);
      for (let i = 0; i < 4; i++) {
        king.lastRoundDeltas[i] = start[i];
        king.playerScores[i] = king.roundStartScores[i] + start[i];
      }
    }

    const leader =
      king.firstPlayerIndex ??
      king.benefitOwnerIndex ??
      gameLeader(king.kohPlayerIndex, king.gameIndex);
    const trump = king.noTrumpChosen ? null : king.chosenTrump;
    this.state!.trumpSuit = trump;
    applyHandSortToState(this.state!);
    this.state!.trickLeader = leader;
    this.state!.currentPlayerIndex = leader;
    this.state!.waitingForRoundStart = false;
    this.state!.currentTrick = [];
    clearLastCompletedTrick(this.state!);
  }

  canPlayCard(_state: GameState, playerIndex: number, cardIndex: number): boolean {
    const s = this.state!;
    const king = getKingPtState(s);
    if (
      s.isGameOver ||
      s.waitingForRoundEnd ||
      s.waitingForGameStart ||
      s.waitingForRoundStart ||
      king.phase === 'koh_reveal' ||
      king.waitingForEarlyEnd ||
      isFestaFlowBlocking(king)
    ) {
      return false;
    }
    const player = s.players[playerIndex];
    if (!player || cardIndex < 0 || cardIndex >= player.hand.length) return false;
    if (playerIndex !== s.currentPlayerIndex || s.waitingForTrickEnd || s.isPaused) return false;

    const card = player.hand[cardIndex];

    if (s.currentTrick.length === 0) {
      if (heartsLeadForbidden(king) && card.suit === 'hearts' && hasNonHeart(player)) {
        return false;
      }
      if (mustPlayKingOfHearts(player, null, king)) {
        return card.rank === 'K' && card.suit === 'hearts';
      }
      return true;
    }

    const led = s.currentTrick[0].suit;
    const hasLed = player.hand.some((c) => c.suit === led);

    if (mustPlayKingOfHearts(player, led, king)) {
      return card.rank === 'K' && card.suit === 'hearts';
    }

    if (hasLed) return card.suit === led;
    return true;
  }

  playCard(_state: GameState, playerIndex: number, cardIndex: number): boolean {
    if (!this.canPlayCard(_state, playerIndex, cardIndex)) return false;
    const s = this.state!;
    const card = s.players[playerIndex].hand.splice(cardIndex, 1)[0];
    s.currentTrick.push(card);
    const king = getKingPtState(s);
    const useTrump =
      king.gameIndex >= KING_NEGATIVE_GAMES && king.festaMode === 'positive' && s.trumpSuit;

    if (s.currentTrick.length === 4) {
      const winner = trickWinnerIndex(s.currentTrick, s.trickLeader, useTrump ? s.trumpSuit : null);
      s.lastTrickWinner = winner;
      s.waitingForTrickEnd = true;
      s.nextTrickLeader = winner;
    } else {
      s.currentPlayerIndex = (s.currentPlayerIndex + 1) % 4;
    }
    return true;
  }

  finishTrick(_state: GameState): void {
    const s = this.state!;
    if (manualPauseBlocksMutation(s)) return;
    if (s.waitingForRoundEnd || s.isGameOver) return;
    if (!s.waitingForTrickEnd) return;
    const king = getKingPtState(s);
    const winner = s.nextTrickLeader ?? s.lastTrickWinner ?? 0;
    king.trickNumber += 1;
    king.tricksWonThisGame[winner] += 1;

    if (king.gameIndex < KING_NEGATIVE_GAMES && king.contract) {
      if (!king.scoringFrozen) {
        if (isSyntheticAllNegatives(king)) {
          accumulateSyntheticAllNegativesBreakdown(
            king.roundBreakdown,
            s.currentTrick,
            king.trickNumber,
            winner
          );
          const penalty = syntheticAllNegativesTrickPenalty(s.currentTrick, king.trickNumber);
          if (penalty > 0) {
            king.lastRoundDeltas[winner] -= penalty;
            king.playerScores[winner] -= penalty;
          }
        } else {
          accumulateTrickBreakdown(
            king.roundBreakdown,
            king.contract,
            s.currentTrick,
            king.trickNumber,
            winner
          );
          const penalty = negativeTrickPenalty(king.contract, s.currentTrick, king.trickNumber);
          if (penalty > 0) {
            king.lastRoundDeltas[winner] -= penalty;
            king.playerScores[winner] -= penalty;
          }
        }
      }
    } else if (king.gameIndex >= KING_NEGATIVE_GAMES) {
      accumulateFestaTrickBreakdown(king.roundBreakdown, s.currentTrick, winner);
    }

    if (
      !king.scoringFrozen &&
      king.gameIndex >= KING_NEGATIVE_GAMES &&
      (king.festaMode === 'positive' || king.festaMode === 'negative_festa')
    ) {
      const deltas = settlePlayedFesta(
        king.festaMode,
        king.tricksWonThisGame,
        king.activeContract
      );
      king.lastRoundDeltas = [...deltas];
      for (let i = 0; i < 4; i++) {
        king.playerScores[i] = king.roundStartScores[i] + deltas[i];
      }
    }

    captureLastCompletedTrick(s, 'clockwise');
    s.waitingForTrickEnd = false;
    s.currentTrick = [];
    s.trickLeader = winner;
    s.currentPlayerIndex = winner;
    this.syncKing(king);

    if (s.players[0].hand.length === 0) {
      this.endGame(king);
      return;
    }

    if (
      !isSyntheticAllNegatives(king) &&
      !king.scoringFrozen &&
      !king.earlyEndOffered &&
      canKingEndRoundEarly(king.gameIndex, king.contract, king.roundBreakdown)
    ) {
      king.earlyEndOffered = true;
      king.waitingForEarlyEnd = true;
      this.syncKing(king);
    }
  }

  acceptEarlyEnd(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (!king.waitingForEarlyEnd) return;
    king.waitingForEarlyEnd = false;
    this.endGame(king);
  }

  declineEarlyEnd(): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    const king = getKingPtState(this.state);
    if (!king.waitingForEarlyEnd) return;
    king.waitingForEarlyEnd = false;
    king.scoringFrozen = true;
    this.syncKing(king);
  }

  private endGame(king: KingPtVariantState): void {
    if (!this.state || this.state.waitingForRoundEnd || this.state.isGameOver) return;
    if (king.festaMode === 'positive' || king.festaMode === 'negative_festa') {
      const deltas = settlePlayedFesta(
        king.festaMode,
        king.tricksWonThisGame,
        king.activeContract
      );
      for (let i = 0; i < 4; i++) {
        king.playerScores[i] = king.roundStartScores[i] + deltas[i];
      }
      king.lastRoundDeltas = deltas;
    } else if (king.gameIndex < KING_NEGATIVE_GAMES) {
      for (let i = 0; i < 4; i++) {
        king.lastRoundDeltas[i] = king.playerScores[i] - king.roundStartScores[i];
      }
    }

    king.roundBreakdown.lines = isSyntheticAllNegatives(king)
      ? buildSyntheticBreakdownLines(king.roundBreakdown, 'pt')
      : buildBreakdownLines(king.roundBreakdown, king.contract, 'pt');
    this.appendHistory(king);

    king.showScorePopup = isSyntheticAllNegatives(king)
      ? KING_SCORE_POPUP_SYNTHETIC_COMPLETE
      : KING_SCORE_POPUP_ROUND;
    this.state!.scores = {
      team1: king.playerScores[0] + king.playerScores[2],
      team2: king.playerScores[1] + king.playerScores[3]
    };
    this.advanceOrFinish(king);
  }

  private appendHistory(king: KingPtVariantState): void {
    const ownerName = this.state!.players[king.festaOwnerIndex]?.name ?? '';
    const title = isSyntheticAllNegatives(king)
      ? kingSyntheticRoundLabel('pt')
      : isKingSyntheticPreset(this.readRulesPresetId())
        ? kingSyntheticGameTitle(king.gameIndex, ownerName, 'pt')
        : kingGameTitle(king.gameIndex, king.contract, king.gameIndex >= 6 ? ownerName : null, 'pt');
    king.gameHistory.push({
      gameIndex: king.gameIndex,
      title,
      deltas: [...king.lastRoundDeltas],
      scoresAfter: [...king.playerScores],
      breakdownLines: [...king.roundBreakdown.lines]
    });
  }

  private applyDeltas(king: KingPtVariantState, deltas: number[]): void {
    for (let i = 0; i < 4; i++) {
      king.lastRoundDeltas[i] = deltas[i];
      king.playerScores[i] += deltas[i];
    }
    this.appendHistory(king);
    king.showScorePopup = KING_SCORE_POPUP_ROUND;
    this.state!.scores = {
      team1: king.playerScores[0] + king.playerScores[2],
      team2: king.playerScores[1] + king.playerScores[3]
    };
  }

  private advanceOrFinish(king: KingPtVariantState): void {
    if (king.gameIndex + 1 >= KING_TOTAL_GAMES) {
      const max = Math.max(...king.playerScores);
      const winnerSeats = king.playerScores.flatMap((score, seat) =>
        score === max ? [seat] : []
      );
      this.state!.isGameOver = true;
      this.state!.matchResult = individualMatchResult(winnerSeats);
      this.state!.winner = null;
      this.state!.waitingForGameStart = true;
      king.phase = 'game_over';
    } else {
      this.state!.matchResult = null;
      this.state!.waitingForRoundEnd = true;
    }
    this.syncKing(king);
  }

  continueToNextRound(_state: GameState): void {
    const s = this.state!;
    if (manualPauseBlocksMutation(s)) return;
    if (!s.waitingForRoundEnd) return;
    const king = getKingPtState(s);
    const humanIndex = s.players.findIndex((p) => p.type === 'human');
    const presetId = this.readRulesPresetId();
    const nextIndex = isSyntheticAllNegatives(king)
      ? KING_NEGATIVE_GAMES
      : king.gameIndex + 1;
    this.state = this.buildState(
      s.players.map((p) => p.name),
      {
        aiDifficulty: s.aiDifficulty,
        localPlayerIndex: humanIndex >= 0 ? humanIndex : 0,
        gameHistory: king.gameHistory,
        kohPlayerIndex: king.kohPlayerIndex,
        rulesPresetId: presetId
      },
      [...king.playerScores],
      nextIndex,
      false
    );
    // Combined-round flag must not carry into Festa; preset keeps 5-game identity.
    const nextKing = getKingPtState(this.state);
    if (nextKing.syntheticAllNegatives) {
      nextKing.syntheticAllNegatives = false;
      this.syncKing(nextKing);
    }
  }

  /**
   * Enable combined-all-negatives on the current dealt negative round (King Sintético game 1).
   */
  enableSyntheticCombinedRound(): GameState {
    if (!this.state) {
      return this.getCurrentState();
    }
    if (manualPauseBlocksMutation(this.state)) return this.getCurrentState();
    const king = getKingPtState(this.state);
    if (king.phase === 'koh_reveal' || king.gameIndex >= KING_NEGATIVE_GAMES) {
      return this.getCurrentState();
    }
    this.applySyntheticCombinedRound(king);
    this.state.waitingForRoundStart = false;
    this.syncKing(king);
    return this.getCurrentState();
  }

  /** @deprecated Prefer enableSyntheticCombinedRound */
  enableDevSyntheticCombinedRound(): GameState {
    return this.enableSyntheticCombinedRound();
  }

  private applySyntheticCombinedRound(king: KingPtVariantState): void {
    king.syntheticAllNegatives = true;
    king.gameIndex = 0;
    king.contract = 'no_tricks';
    king.phase = 'negative';
    king.roundBreakdown = initBreakdownForRound(
      king.gameIndex,
      king.contract,
      king.festaMode,
      king.activeContract,
      'pt'
    );
    king.roundBreakdown.contractLabel = kingSyntheticRoundLabel('pt');
  }

  private readRulesPresetId(): RulesPresetId {
    return resolvePresetId(
      'king',
      this.state?.variantState?.rulesPresetId as string | undefined
    );
  }

  startRound(_state: GameState): void {
    if (!this.state || manualPauseBlocksMutation(this.state)) return;
    this.state.waitingForRoundStart = false;
  }

  restoreState(state: GameState): GameState {
    this.state = JSON.parse(JSON.stringify(state)) as GameState;
    return this.getCurrentState();
  }

  chooseAICard(state: GameState, playerIndex: number): number {
    return chooseKingPtCard(this, state, playerIndex, getKingPtState(this.state!), this.state!.aiDifficulty);
  }
}
