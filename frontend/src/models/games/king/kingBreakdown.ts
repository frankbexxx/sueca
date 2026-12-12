import { Card } from '../../../types/game';
import { KingFestaMode } from './kingContracts';

export type KingFestaPhase =
  | 'auction'
  | 'negotiation'
  | 'negotiation_counter'
  | 'fallback'
  | 'setup'
  | null;

export interface KingKohRevealState {
  sequence: Array<{ card: Card; playerIndex: number }>;
  winnerIndex: number;
  startPlayerIndex: number;
  step: number;
}

export interface KingRoundBreakdown {
  tricksWon: number[];
  heartsTaken: number[];
  queensTaken: number[];
  menTaken: number[];
  kingTakenBy: number | null;
  lastTwoWinners: number[];
  /** Face-up penalty cards taken by each player (contract-relevant only). */
  penaltyCardsTaken: Card[][];
  contractLabel: string | null;
  festaMode: KingFestaMode | null;
  nullTransfer: { beneficiary: number; bidder: number; amount: number } | null;
  /** Sold positive festa transfer (offer amount in tricks); presentation only. */
  positiveTransfer: { beneficiary: number; bidder: number; amount: number } | null;
  /** Accepted-offer transfer in points. Independent of the modality played. */
  offerTransfer?: { beneficiary: number; bidder: number; points: number } | null;
  lines: string[];
}

export interface KingRoundSummary {
  gameIndex: number;
  title: string;
  deltas: number[];
  scoresAfter: number[];
  breakdownLines: string[];
}

export function emptyBreakdown(): KingRoundBreakdown {
  return {
    tricksWon: [0, 0, 0, 0],
    heartsTaken: [0, 0, 0, 0],
    queensTaken: [0, 0, 0, 0],
    menTaken: [0, 0, 0, 0],
    kingTakenBy: null,
    lastTwoWinners: [],
    penaltyCardsTaken: [[], [], [], []],
    contractLabel: null,
    festaMode: null,
    nullTransfer: null,
    positiveTransfer: null,
    offerTransfer: null,
    lines: []
  };
}

export function isMenRank(rank: string): boolean {
  return rank === 'K' || rank === 'J';
}
