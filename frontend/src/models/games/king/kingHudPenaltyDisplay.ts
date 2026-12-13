import { KingNegativeContract } from './kingContracts';
import type { Card } from '../../../types/game';

/** Contracts where face-up penalty mosaics carry strategic info. */
export const KING_PENALTY_CARD_CONTRACTS: KingNegativeContract[] = [
  'no_hearts',
  'no_queens',
  'no_men',
  'no_king_hearts'
];

/**
 * Whether the status strip should show captured special-card miniatures.
 * Synthetic combined negatives reuse the same mosaics even though `contract`
 * is the engine placeholder `no_tricks`.
 */
export function shouldShowKingPenaltyCards(
  contract: KingNegativeContract | null | undefined,
  options?: { syntheticAllNegatives?: boolean }
): boolean {
  if (options?.syntheticAllNegatives) return true;
  if (!contract) return false;
  return KING_PENALTY_CARD_CONTRACTS.includes(contract);
}

/**
 * Categories that append the same card into one player's mosaic, in accumulator order.
 * A Queen of Hearts is both a heart and a queen. A Jack of Hearts is a heart and a man.
 * The King of Hearts is a heart, a man and the King penalty.
 */
export function kingPenaltyContributions(
  card: Pick<Card, 'rank' | 'suit'>
): readonly string[] {
  const roles: string[] = [];
  if (card.suit === 'hearts') roles.push('hearts');
  if (card.rank === 'Q') roles.push('queens');
  if (card.rank === 'J' || card.rank === 'K') roles.push('men');
  if (card.rank === 'K' && card.suit === 'hearts') roles.push('king_hearts');
  return roles;
}

/**
 * One stable key per mosaic entry. Repeated card ids stay in the list;
 * the suffix is the penalty they represent, not a list index.
 */
export function kingPenaltyCardKeys(
  cards: readonly Pick<Card, 'id' | 'rank' | 'suit'>[]
): string[] {
  const seen = new Map<string, number>();
  return cards.map((card) => {
    const occurrence = seen.get(card.id) ?? 0;
    seen.set(card.id, occurrence + 1);
    const role = kingPenaltyContributions(card)[occurrence] ?? `occurrence-${occurrence + 1}`;
    return `${card.id}#${role}`;
  });
}
