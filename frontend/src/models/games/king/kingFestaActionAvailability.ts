import { KingBid, KingFestaPhase } from './kingContracts';
import {
  bidAbsoluteValue,
  canUseFourThreeThree,
  isLegalBuyerModality,
  isMandatoryKingSale,
  lowestNegotiationAmount
} from './kingAuction';

/** Minimal King festa fields needed for UI availability (no rules recompute). */
export interface KingFestaUiState {
  festaPhase: KingFestaPhase;
  festaOwnerIndex: number;
  benefitOwnerIndex: number | null;
  auctionOrder: number[];
  auctionTurnIndex: number;
  currentBidder?: number | null;
  activeBidders?: number[];
  bestBid: KingBid | null;
  requestedBid: KingBid | null;
  eightOrNullsPending: boolean;
  eightOrNullsTarget: number | null;
  waitingForFallback: boolean;
  waitingForFestaSetup: boolean;
  waitingForAuctionContinue?: boolean;
  highestEquivalentValue?: number;
}

export type KingFestaUiViewKind =
  | 'auction_turn'
  | 'auction_waiting'
  | 'auction_continue'
  | 'auction_result'
  | 'eight_respond'
  | 'eight_waiting'
  | 'counter_owner_waiting'
  | 'counter_bidder'
  | 'negotiation_owner'
  | 'fallback_owner'
  | 'modality_buyer'
  | 'setup_owner'
  | 'spectator_waiting'
  | 'none';

export interface KingFestaActionAvailability {
  enabled: boolean;
  /** Short hint when disabled; omit when enabled or hidden. */
  disabledReason?: string;
}

export interface KingFallbackActionsAvailability {
  trump: KingFestaActionAvailability;
  noTrump: KingFestaActionAvailability;
  nulos: KingFestaActionAvailability;
  fourByThree: KingFestaActionAvailability;
}

export interface KingNegotiationOwnerActionsAvailability {
  accept: KingFestaActionAvailability;
  askMore: KingFestaActionAvailability;
  reject: KingFestaActionAvailability;
  eightOrNulls: KingFestaActionAvailability;
}

/**
 * Which festa sheet the local player should see.
 * Mirrors engine phase gates — presentation only.
 */
export function resolveKingFestaUiView(
  king: KingFestaUiState,
  localPlayerIndex: number
): KingFestaUiViewKind {
  const currentAuctionPlayer =
    king.festaPhase === 'auction'
      ? (king.currentBidder ?? king.auctionOrder[king.auctionTurnIndex] ?? null)
      : null;

  if (king.festaPhase === 'auction' && king.waitingForAuctionContinue) {
    return 'auction_continue';
  }
  if (
    king.festaPhase === 'auction' &&
    currentAuctionPlayer === localPlayerIndex &&
    king.bestBid?.bidderIndex !== localPlayerIndex
  ) {
    return 'auction_turn';
  }
  if (king.festaPhase === 'auction') {
    return 'auction_waiting';
  }
  if (king.festaPhase === 'auction_result') {
    return 'auction_result';
  }

  if (king.eightOrNullsPending) {
    if (king.eightOrNullsTarget === localPlayerIndex) return 'eight_respond';
    return 'eight_waiting';
  }

  if (king.festaPhase === 'negotiation_counter' && king.bestBid && king.requestedBid) {
    if (king.festaOwnerIndex === localPlayerIndex) return 'counter_owner_waiting';
    if (king.bestBid.bidderIndex === localPlayerIndex) return 'counter_bidder';
  }

  if (
    king.festaPhase === 'negotiation' &&
    !king.eightOrNullsPending &&
    king.festaOwnerIndex === localPlayerIndex &&
    king.bestBid
  ) {
    return 'negotiation_owner';
  }

  if (king.festaPhase === 'modality') {
    if (king.benefitOwnerIndex === localPlayerIndex) return 'modality_buyer';
    return 'spectator_waiting';
  }

  if (king.waitingForFallback && king.festaOwnerIndex === localPlayerIndex) {
    return 'fallback_owner';
  }

  if (
    king.waitingForFestaSetup &&
    (king.benefitOwnerIndex ?? king.festaOwnerIndex) === localPlayerIndex
  ) {
    return 'setup_owner';
  }

  if (
    king.festaPhase === 'negotiation' ||
    king.festaPhase === 'negotiation_counter' ||
    king.waitingForFallback ||
    king.waitingForFestaSetup ||
    king.eightOrNullsPending
  ) {
    return 'spectator_waiting';
  }

  return 'none';
}

/** Phaser bottom-chrome density for the active Festa sheet (no DOM measure). */
export type FestaSheetChromeDensity = 'compact' | 'standard' | 'tall';

/**
 * Maps Festa UI view → table clearance band.
 * compact: auction / short docks · standard: negotiation/fallback · tall: setup choice.
 */
export function resolveFestaSheetChromeDensity(
  king: KingFestaUiState,
  localPlayerIndex: number
): FestaSheetChromeDensity | null {
  const view = resolveKingFestaUiView(king, localPlayerIndex);
  switch (view) {
    case 'none':
      return null;
    case 'setup_owner':
      return 'tall';
    case 'auction_turn':
    case 'auction_waiting':
    case 'auction_continue':
    case 'auction_result':
    case 'spectator_waiting':
      return 'compact';
    default:
      return 'standard';
  }
}

export function fourByThreeDisabledReason(locale: 'pt' | 'en' = 'pt'): string {
  return locale === 'pt'
    ? 'Indisponível: a oferta não é fraca o suficiente.'
    : 'Unavailable: the bid is not weak enough.';
}

/** Buyer modality. 4×3×3 is always legal. Nulls are illegal only after 8 positives. */
export function resolveBuyerModalityAvailability(
  contract: Pick<KingBid, 'bidType' | 'amount'>
): KingFallbackActionsAvailability {
  const nulls = isLegalBuyerModality(contract, 'nulos');
  return {
    trump: { enabled: true },
    noTrump: { enabled: true },
    nulos: {
      enabled: nulls,
      disabledReason: nulls ? undefined : 'Nulos não são permitidos após 8 positivas.'
    },
    fourByThree: { enabled: isLegalBuyerModality(contract, 'four_by_three') }
  };
}

export function acceptedOfferPrice(contract: Pick<KingBid, 'bidType' | 'amount'>): number {
  return bidAbsoluteValue(contract);
}

/** Fallback choices — 4×3×3 uses historical watermark when provided. */
export function resolveFallbackActionsAvailability(
  bestBid: KingBid | null,
  locale: 'pt' | 'en' = 'pt',
  highestEquivalentValue?: number
): KingFallbackActionsAvailability {
  const allow433 = canUseFourThreeThree(bestBid, highestEquivalentValue);
  return {
    trump: { enabled: true },
    noTrump: { enabled: true },
    nulos: { enabled: true },
    fourByThree: {
      enabled: allow433,
      disabledReason: allow433 ? undefined : fourByThreeDisabledReason(locale)
    }
  };
}

/**
 * Owner negotiation buttons.
 * When eight-or-nulls is pending, engine rejects these — keep disabled if mis-shown.
 */
export function resolveNegotiationOwnerActionsAvailability(
  eightOrNullsPending: boolean,
  standing?: Pick<KingBid, 'bidType' | 'amount'> | null
): KingNegotiationOwnerActionsAvailability {
  const waiting = eightOrNullsPending
    ? 'A aguardar resposta a «8 ou nulos».'
    : undefined;
  const open = !eightOrNullsPending;
  const canAsk =
    open &&
    (!standing ||
      lowestNegotiationAmount('positive', standing) != null ||
      lowestNegotiationAmount('null', standing) != null);
  const mandatory = isMandatoryKingSale(standing ?? null);
  return {
    accept: { enabled: open, disabledReason: waiting },
    askMore: {
      enabled: canAsk,
      disabledReason: waiting ?? (canAsk ? undefined : 'Não há oferta legal acima da vigente.')
    },
    reject: {
      enabled: open && !mandatory,
      disabledReason: waiting ?? (mandatory ? 'A venda de 8 positivas é obrigatória.' : undefined)
    },
    eightOrNulls: { enabled: open, disabledReason: waiting }
  };
}

/** Setup must not show negotiation / fallback / eight-or-nulls actions. */
export function setupShowsNegotiationActions(view: KingFestaUiViewKind): boolean {
  return view === 'negotiation_owner';
}
