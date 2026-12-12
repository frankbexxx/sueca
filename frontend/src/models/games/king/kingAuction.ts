import { KingBid, KingBidType, KingFestaChoice } from './kingContracts';

export const POSITIVE_TRICK_VALUE = 25;
export const NULL_TRICK_VALUE = 75;
export const POSITIVE_TO_NULL_RATIO = 3;
export const WEAK_BID_POSITIVE_THRESHOLD = 4;
export const MAX_POSITIVE_BID = 8;
export const MAX_NULL_BID = 3;

/** UX-FESTA-02 — product defaults when choosing bid type. */
export function defaultBidAmountForType(bidType: KingBidType): number {
  return bidType === 'positive' ? 3 : 1;
}

export function maxBidAmountForType(bidType: KingBidType): number {
  return bidType === 'positive' ? MAX_POSITIVE_BID : MAX_NULL_BID;
}

/**
 * Clamp a bid amount into the legal UI range for its type.
 * `floor` may be raised by auction state (must beat standing bid).
 */
export function clampBidAmountForType(
  bidType: KingBidType,
  amount: number,
  floor = 1
): number {
  const min = Math.max(1, Math.min(maxBidAmountForType(bidType), Math.floor(floor)));
  const max = maxBidAmountForType(bidType);
  const n = Number.isFinite(amount) ? Math.floor(amount) : min;
  return Math.min(max, Math.max(min, n));
}

/** Amount after switching bid type (default, then legal floor). */
export function amountAfterBidTypeChange(
  bidType: KingBidType,
  floor = 1
): number {
  return clampBidAmountForType(bidType, defaultBidAmountForType(bidType), floor);
}

/** Absolute point value of a bid (3 positive = 1 null). */
export function bidAbsoluteValue(bid: Pick<KingBid, 'bidType' | 'amount'>): number {
  return bid.bidType === 'positive'
    ? bid.amount * POSITIVE_TRICK_VALUE
    : bid.amount * NULL_TRICK_VALUE;
}

/** Equivalent positive tricks for comparison (1 nulo = 3V, 2 nulos = 6V, …). */
export function bidEquivalentPositive(bid: Pick<KingBid, 'bidType' | 'amount'>): number {
  return bid.bidType === 'positive'
    ? bid.amount
    : bid.amount * POSITIVE_TO_NULL_RATIO;
}

export function auctionBidderOrder(beneficiaryIndex: number): number[] {
  return [
    (beneficiaryIndex + 1) % 4,
    (beneficiaryIndex + 2) % 4,
    (beneficiaryIndex + 3) % 4
  ];
}

/** Earlier bidders in order have preference on equal value (lower rank = better). */
export function bidderPreferenceRank(bidderIndex: number, order: number[]): number {
  return order.indexOf(bidderIndex);
}

export type KingOfferCompareResult = 'beats' | 'loses' | 'equal_no_preference';

/**
 * Compare candidate vs standing offer: equivalent value first, then preference.
 * `beats` ⇒ candidate may become the new standing leader.
 */
export function compareKingOffers(
  candidate: KingBid,
  standing: KingBid | null,
  preferenceOrder: number[]
): KingOfferCompareResult {
  if (!standing) return 'beats';
  const candVal = bidEquivalentPositive(candidate);
  const standVal = bidEquivalentPositive(standing);
  if (candVal > standVal) return 'beats';
  if (candVal < standVal) return 'loses';
  const candPref = bidderPreferenceRank(candidate.bidderIndex, preferenceOrder);
  const standPref = bidderPreferenceRank(standing.bidderIndex, preferenceOrder);
  if (candPref >= 0 && standPref >= 0 && candPref < standPref) return 'beats';
  return 'equal_no_preference';
}

/** @deprecated Prefer compareKingOffers — kept for call-site compatibility. */
export function canBeatBid(
  current: KingBid | null,
  challenger: KingBid,
  order: number[]
): boolean {
  return compareKingOffers(challenger, current, order) === 'beats';
}

export function isWeakBid(best: KingBid | null): boolean {
  if (!best) return true;
  return bidEquivalentPositive(best) < WEAK_BID_POSITIVE_THRESHOLD;
}

/**
 * 4×3×3 allowed only if historical watermark &lt; 4 equivalent positives.
 * Pass `highestEquivalentValue` when available; otherwise fall back to standing bid.
 */
export function canUseFourThreeThree(
  best: KingBid | null,
  highestEquivalentValue?: number
): boolean {
  if (typeof highestEquivalentValue === 'number') {
    return highestEquivalentValue < WEAK_BID_POSITIVE_THRESHOLD;
  }
  return isWeakBid(best);
}

export function formatBid(bid: KingBid, locale: 'pt' | 'en' = 'pt'): string {
  if (bid.bidType === 'positive') {
    return locale === 'pt' ? `${bid.amount} positivas` : `${bid.amount} positive`;
  }
  return locale === 'pt' ? `${bid.amount} nulos` : `${bid.amount} nulls`;
}

export function formatAuctionActionShort(
  action: KingBid | 'pass',
  locale: 'pt' | 'en' = 'pt'
): string {
  if (action === 'pass') {
    return locale === 'pt' ? 'Passou' : 'Pass';
  }
  if (action.bidType === 'positive') {
    return locale === 'pt' ? `${action.amount} pos.` : `${action.amount} pos.`;
  }
  return locale === 'pt' ? `${action.amount} nul.` : `${action.amount} null`;
}

export function clampBid(bidType: KingBidType, amount: number): number {
  if (bidType === 'positive') {
    return Math.max(1, Math.min(MAX_POSITIVE_BID, Math.round(amount)));
  }
  return Math.max(1, Math.min(MAX_NULL_BID, Math.round(amount)));
}

/** 8 positives force the sale. No null offer does. */
export function isMandatoryKingSale(bid: Pick<KingBid, 'bidType' | 'amount'> | null): boolean {
  return bid?.bidType === 'positive' && bid.amount === MAX_POSITIVE_BID;
}

/** 8 positives cannot be played as nulls. Every other accepted offer can. */
export function isLegalBuyerModality(
  contract: Pick<KingBid, 'bidType' | 'amount'>,
  choice: KingFestaChoice
): boolean {
  if (choice === 'nulos') return !isMandatoryKingSale(contract);
  return choice === 'trump' || choice === 'no_trump' || choice === 'four_by_three';
}

export type KingNegotiationProposal =
  | 'increase'
  | 'conversion'
  | 'same'
  | 'decrease'
  | 'illegal';

/** Equal value with a different type is a conversion. A lower value is illegal. */
export function classifyKingNegotiationProposal(
  standing: Pick<KingBid, 'bidType' | 'amount'>,
  proposal: Pick<KingBid, 'bidType' | 'amount'>
): KingNegotiationProposal {
  if (!isLegalKingBidAmount(proposal.bidType, proposal.amount)) return 'illegal';
  if (!isLegalKingBidAmount(standing.bidType, standing.amount)) return 'illegal';
  const next = bidAbsoluteValue(proposal);
  const current = bidAbsoluteValue(standing);
  if (next > current) return 'increase';
  if (next < current) return 'decrease';
  if (proposal.bidType !== standing.bidType) return 'conversion';
  return 'same';
}

/** Smallest amount of `bidType` that may be proposed against the standing offer. */
export function lowestNegotiationAmount(
  bidType: KingBidType,
  standing: Pick<KingBid, 'bidType' | 'amount'> | null
): number | null {
  if (!standing) return 1;
  const max = maxBidAmountForType(bidType);
  for (let amount = 1; amount <= max; amount++) {
    const kind = classifyKingNegotiationProposal(standing, { bidType, amount });
    if (kind === 'increase' || kind === 'conversion') return amount;
  }
  return null;
}

/** Auction amounts are exact integers. Invalid values are rejected, not clamped. */
export function isLegalKingBidAmount(bidType: KingBidType, amount: number): boolean {
  if (typeof amount !== 'number' || !Number.isInteger(amount)) return false;
  if (bidType === 'positive') return amount >= 1 && amount <= MAX_POSITIVE_BID;
  if (bidType === 'null') return amount >= 1 && amount <= MAX_NULL_BID;
  return false;
}

/**
 * Smallest legal amount of `bidType` that changes the standing winner.
 * Null when that type cannot.
 */
export function lowestBeatingAmount(
  bidType: KingBidType,
  standing: KingBid | null,
  order: number[],
  bidderIndex: number
): number | null {
  const max = maxBidAmountForType(bidType);
  for (let amount = 1; amount <= max; amount++) {
    if (!isLegalKingBidAmount(bidType, amount)) continue;
    const candidate: KingBid = { bidderIndex, bidType, amount };
    if (compareKingOffers(candidate, standing, order) === 'beats') return amount;
  }
  return null;
}

/** Next active seat after `fromSeat` in preference/table order (wraps). */
export function nextActiveBidder(
  order: number[],
  activeBidders: number[],
  fromSeat: number,
  options?: { skipSeat?: number | null }
): number | null {
  if (activeBidders.length === 0) return null;
  const active = new Set(activeBidders);
  const skip = options?.skipSeat;
  const start = order.indexOf(fromSeat);
  if (start < 0) {
    return activeBidders.find((s) => s !== skip) ?? activeBidders[0] ?? null;
  }
  for (let step = 1; step <= order.length; step++) {
    const seat = order[(start + step) % order.length];
    if (!active.has(seat)) continue;
    if (skip != null && seat === skip && activeBidders.length > 1) continue;
    return seat;
  }
  return activeBidders.find((s) => s !== skip) ?? activeBidders[0] ?? null;
}

/** Sync auctionTurnIndex with currentBidder for legacy UI. */
export function auctionTurnIndexForSeat(order: number[], seat: number | null): number {
  if (seat === null) return Math.max(0, order.length);
  const idx = order.indexOf(seat);
  return idx >= 0 ? idx : 0;
}

/**
 * Cheapest legal bid that changes the winner.
 * On a value tie, the positive form is the hint. 3 nulls beat 8 positives.
 */
export function minBidToBeat(
  current: KingBid | null,
  order: number[],
  bidderIndex: number
): KingBid | null {
  if (!current) {
    return { bidderIndex, bidType: 'positive', amount: 1 };
  }
  let best: KingBid | null = null;
  for (const bidType of ['positive', 'null'] as const) {
    const amount = lowestBeatingAmount(bidType, current, order, bidderIndex);
    if (amount == null) continue;
    const candidate: KingBid = { bidderIndex, bidType, amount };
    if (!best || bidAbsoluteValue(candidate) < bidAbsoluteValue(best)) {
      best = candidate;
    }
  }
  return best;
}
