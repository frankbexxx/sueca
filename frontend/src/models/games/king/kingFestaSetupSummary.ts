import { Suit } from '../../../types/game';
import {
  KingActiveContract,
  KingBid,
  KingFestaMode,
  KingPhase,
  kingHudContractPrimary
} from './kingContracts';
import { bidAbsoluteValue, formatBid } from './kingAuction';

const SUIT_LABEL_PT: Record<Suit, string> = {
  clubs: 'Paus',
  diamonds: 'Ouros',
  hearts: 'Copas',
  spades: 'Espadas'
};

const SUIT_LABEL_EN: Record<Suit, string> = {
  clubs: 'Clubs',
  diamonds: 'Diamonds',
  hearts: 'Hearts',
  spades: 'Spades'
};

const SUIT_SYMBOL: Record<Suit, string> = {
  clubs: '♣',
  diamonds: '♦',
  hearts: '♥',
  spades: '♠'
};

export interface FestaSetupSummaryInput {
  winnerName: string;
  winnerIndex: number | null;
  localPlayerIndex: number;
  bid: KingBid | null;
  festaMode: KingFestaMode | null;
  noTrump: boolean;
  trump: Suit | null;
  firstPlayerName: string;
  firstPlayerIndex: number;
  locale?: 'pt' | 'en';
}

export interface FestaSetupSummaryLines {
  winnerLine: string;
  offerLine: string | null;
  contractLine: string;
  firstPlayerLine: string;
}

function youLabel(locale: 'pt' | 'en'): string {
  return locale === 'pt' ? 'Tu' : 'You';
}

function displaySeatName(
  name: string,
  seatIndex: number,
  localPlayerIndex: number,
  locale: 'pt' | 'en'
): string {
  if (seatIndex === localPlayerIndex) return youLabel(locale);
  return name;
}

/**
 * Presentation-only summary for festa setup confirm (no scoring / rules).
 */
export function formatFestaFinalContract(
  input: Pick<
    FestaSetupSummaryInput,
    'bid' | 'festaMode' | 'noTrump' | 'trump' | 'locale'
  >
): string {
  const locale = input.locale ?? 'pt';
  const suitLabels = locale === 'pt' ? SUIT_LABEL_PT : SUIT_LABEL_EN;

  if (input.festaMode === 'negative_festa') {
    return locale === 'pt' ? 'Nulos' : 'Nulls';
  }

  if (input.festaMode !== 'positive') {
    return input.bid ? formatBid(input.bid, locale) : locale === 'pt' ? 'Festa' : 'Festa';
  }

  if (input.noTrump || !input.trump) {
    if (!input.bid) return locale === 'pt' ? 'Sem trunfo' : 'No trump';
    return locale === 'pt' ? 'Positivas sem trunfo' : 'Positive no trump';
  }

  const suit = suitLabels[input.trump];
  return locale === 'pt' ? `Positivas com ${suit}` : `Positive with ${suit}`;
}

/**
 * Compact contract detail for the live CONTRATO HUD during festa_play.
 * Reuses bid / suit terminology; middle-dot layout matches play strip examples.
 */
export function formatFestaPlayHudDetail(
  input: Pick<
    FestaSetupSummaryInput,
    'bid' | 'festaMode' | 'noTrump' | 'trump' | 'locale'
  >
): string {
  const locale = input.locale ?? 'pt';
  const suitLabels = locale === 'pt' ? SUIT_LABEL_PT : SUIT_LABEL_EN;

  const modality =
    input.festaMode === 'negative_festa'
      ? locale === 'pt'
        ? 'Nulos'
        : 'Nulls'
      : input.noTrump || !input.trump
        ? locale === 'pt'
          ? 'Positivas · Sem trunfo'
          : 'Positive · No trump'
        : `${locale === 'pt' ? 'Positivas' : 'Positive'} · ${SUIT_SYMBOL[input.trump]} ${suitLabels[input.trump]}`;

  if (!input.bid) return modality;
  const price = bidAbsoluteValue(input.bid);
  return `${formatBid(input.bid, locale)} · ${price} · ${modality}`;
}

export interface KingHudFestaPlayLinesInput {
  gameIndex: number;
  phase: KingPhase;
  festaOwnerName: string;
  activeContract: KingActiveContract | null;
  bestBid: KingBid | null;
  festaMode: KingFestaMode | null;
  noTrumpChosen: boolean;
  chosenTrump: Suit | null;
  /** Fallback if chosenTrump is unset but game trump already applied. */
  trumpSuit?: Suit | null;
  firstPlayerIndex: number | null;
  firstPlayerName: string;
  locale?: 'pt' | 'en';
}

export interface KingHudFestaPlayLines {
  primary: string;
  /** Contract + trump line — only during festa_play. */
  detail: string | null;
  /** First-player line — only during festa_play when index is known. */
  firstPlayer: string | null;
}

function activeContractToBid(
  contract: KingActiveContract | null
): KingBid | null {
  if (!contract) return null;
  return {
    bidderIndex: contract.bidderIndex,
    bidType: contract.bidType,
    amount: contract.amount
  };
}

export interface EffectiveFestaPresentation {
  /** Seat that won the auction. Kept after a refusal. */
  auctionWinnerIndex: number | null;
  /** Winning auction offer. Not an accepted contract. */
  auctionOffer: KingBid | null;
  /** Offer the beneficiary accepted. Null when the festa was not sold. */
  acceptedOffer: KingBid | null;
  buyerIndex: number | null;
  beneficiaryIndex: number;
  sold: boolean;
}

/**
 * Presentation of the resolved festa. The auction winner stays in the history.
 * Buyer, price and accepted offer exist only after the beneficiary accepts.
 */
export function resolveEffectiveFestaPresentation(input: {
  festaOwnerIndex: number;
  bestBid: KingBid | null;
  activeContract: KingActiveContract | null;
}): EffectiveFestaPresentation {
  const auctionOffer = input.bestBid;
  const acceptedOffer = activeContractToBid(input.activeContract);
  return {
    auctionWinnerIndex: auctionOffer?.bidderIndex ?? null,
    auctionOffer,
    acceptedOffer,
    buyerIndex: acceptedOffer?.bidderIndex ?? null,
    beneficiaryIndex: input.activeContract?.beneficiaryIndex ?? input.festaOwnerIndex,
    sold: acceptedOffer != null
  };
}

/**
 * Persistent CONTRATO lines for festa_play (presentation only).
 * Outside festa_play, only the primary festa/negative title is returned.
 */
export function buildKingHudFestaPlayLines(
  input: KingHudFestaPlayLinesInput
): KingHudFestaPlayLines {
  const locale = input.locale ?? 'pt';
  const primary = kingHudContractPrimary(
    input.gameIndex,
    null,
    input.festaOwnerName || null,
    locale
  );

  if (input.phase !== 'festa_play') {
    return { primary, detail: null, firstPlayer: null };
  }

  const bid = resolveEffectiveFestaPresentation({
    festaOwnerIndex: 0,
    bestBid: input.bestBid,
    activeContract: input.activeContract
  }).acceptedOffer;
  const trump = input.noTrumpChosen
    ? null
    : input.chosenTrump ?? input.trumpSuit ?? null;

  const detail = formatFestaPlayHudDetail({
    bid,
    festaMode: input.festaMode,
    noTrump: input.noTrumpChosen || !trump,
    trump,
    locale
  });

  const firstPlayer =
    input.firstPlayerIndex == null
      ? null
      : locale === 'pt'
        ? `1.º jogador: ${input.firstPlayerName}`
        : `1st player: ${input.firstPlayerName}`;

  return { primary, detail, firstPlayer };
}

export function buildFestaSetupSummaryLines(
  input: FestaSetupSummaryInput
): FestaSetupSummaryLines {
  const locale = input.locale ?? 'pt';
  const winner =
    input.winnerIndex == null
      ? locale === 'pt'
        ? '—'
        : '—'
      : displaySeatName(
          input.winnerName,
          input.winnerIndex,
          input.localPlayerIndex,
          locale
        );
  const first = displaySeatName(
    input.firstPlayerName,
    input.firstPlayerIndex,
    input.localPlayerIndex,
    locale
  );

  const offerLine = input.bid
    ? locale === 'pt'
      ? `Oferta aceite: ${formatBid(input.bid, locale)} · ${bidAbsoluteValue(input.bid)}`
      : `Accepted offer: ${formatBid(input.bid, locale)} · ${bidAbsoluteValue(input.bid)}`
    : null;

  return {
    winnerLine: locale === 'pt' ? `Vencedor: ${winner}` : `Winner: ${winner}`,
    offerLine,
    contractLine:
      locale === 'pt'
        ? `Modalidade: ${formatFestaFinalContract(input)}`
        : `Modality: ${formatFestaFinalContract(input)}`,
    firstPlayerLine:
      locale === 'pt' ? `Primeiro jogador: ${first}` : `First player: ${first}`
  };
}
