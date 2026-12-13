import { Card } from '../../../types/game';
import { emptyBreakdown } from './kingBreakdown';
import { kingPenaltyCardKeys } from './kingHudPenaltyDisplay';
import { KING_TOTAL_NEGATIVE } from './kingContracts';
import { syntheticAllNegativesTrickPenalty } from './kingScoring';
import {
  accumulateSyntheticAllNegativesBreakdown,
  accumulateTrickBreakdown
} from './kingBreakdownHelpers';

const c = (rank: Card['rank'], suit: Card['suit'], id: string): Card => ({
  rank,
  suit,
  id
});

describe('kingBreakdownHelpers penalty cards', () => {
  it('stores hearts taken by winner in no_hearts', () => {
    const breakdown = emptyBreakdown();
    const trick = [c('3', 'hearts', 'h3'), c('5', 'clubs', 'c5')];
    accumulateTrickBreakdown(breakdown, 'no_hearts', trick, 1, 2);
    expect(breakdown.heartsTaken[2]).toBe(1);
    expect(breakdown.penaltyCardsTaken[2]).toHaveLength(1);
    expect(breakdown.penaltyCardsTaken[2][0].suit).toBe('hearts');
  });

  it('stores only K♥ in no_king_hearts', () => {
    const breakdown = emptyBreakdown();
    const trick = [c('K', 'hearts', 'kh'), c('3', 'hearts', 'h3')];
    accumulateTrickBreakdown(breakdown, 'no_king_hearts', trick, 1, 1);
    expect(breakdown.kingTakenBy).toBe(1);
    expect(breakdown.penaltyCardsTaken[1]).toHaveLength(1);
    expect(breakdown.penaltyCardsTaken[1][0].rank).toBe('K');
  });

  it('synthetic accumulator attributes multiple specials to the trick winner', () => {
    const breakdown = emptyBreakdown();
    const trick = [
      c('Q', 'spades', 'qs'),
      c('K', 'clubs', 'kc'),
      c('5', 'hearts', 'h5'),
      c('2', 'diamonds', 'd2')
    ];
    accumulateSyntheticAllNegativesBreakdown(breakdown, trick, 5, 3);
    const taken = breakdown.penaltyCardsTaken[3];
    expect(taken.some((card) => card.suit === 'hearts' && card.rank === '5')).toBe(true);
    expect(taken.some((card) => card.rank === 'Q' && card.suit === 'spades')).toBe(true);
    expect(taken.some((card) => card.rank === 'K' && card.suit === 'clubs')).toBe(true);
    expect(taken.length).toBeGreaterThanOrEqual(3);
    expect(breakdown.penaltyCardsTaken[0]).toHaveLength(0);
    expect(breakdown.penaltyCardsTaken[1]).toHaveLength(0);
    expect(breakdown.penaltyCardsTaken[2]).toHaveLength(0);
    expect(breakdown.heartsTaken[3]).toBe(1);
    expect(breakdown.queensTaken[3]).toBe(1);
    expect(breakdown.menTaken[3]).toBe(1);
    expect(breakdown.kingTakenBy).toBeNull();
  });

  it('records Queen, Jack and King of Hearts once per penalty and scores -1300', () => {
    const ranks: Card['rank'][] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    const suits: Card['suit'][] = ['hearts', 'spades', 'diamonds', 'clubs'];
    const deck: Card[] = suits.flatMap((suit) =>
      ranks.map((rank) => ({ id: `${suit}_${rank}_deck`, rank, suit }))
    );
    const breakdown = emptyBreakdown();
    let penalty = 0;
    for (let trickIndex = 0; trickIndex < 13; trickIndex += 1) {
      const trick = deck.slice(trickIndex * 4, trickIndex * 4 + 4);
      const trickNumber = trickIndex + 1;
      accumulateSyntheticAllNegativesBreakdown(breakdown, trick, trickNumber, 0);
      penalty += syntheticAllNegativesTrickPenalty(trick, trickNumber);
    }

    const taken = breakdown.penaltyCardsTaken[0];
    const countId = (id: string) => taken.filter((card) => card.id === id).length;
    expect(countId('hearts_Q_deck')).toBe(2);
    expect(countId('hearts_J_deck')).toBe(2);
    expect(countId('hearts_K_deck')).toBe(3);
    expect(breakdown.heartsTaken[0]).toBe(13);
    expect(breakdown.queensTaken[0]).toBe(4);
    expect(breakdown.menTaken[0]).toBe(8);
    expect(breakdown.kingTakenBy).toBe(0);
    expect(penalty).toBe(KING_TOTAL_NEGATIVE);

    const keys = kingPenaltyCardKeys(taken);
    expect(keys).toHaveLength(taken.length);
    expect(new Set(keys).size).toBe(taken.length);
    expect(keys).toContain('hearts_Q_deck#hearts');
    expect(keys).toContain('hearts_Q_deck#queens');
    expect(keys).toContain('hearts_J_deck#hearts');
    expect(keys).toContain('hearts_J_deck#men');
    expect(keys).toContain('hearts_K_deck#king_hearts');
  });
});
