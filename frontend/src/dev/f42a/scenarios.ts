/**
 * Deterministic fictional states for the F4.2A prototype.
 * They illustrate the approved composition. They do not start a match.
 */

import type { F42aModality } from './geometry';

export type F42aSeat = 'south' | 'west' | 'north' | 'east';

export interface F42aCard {
  rank: string;
  suit: 'Hearts' | 'Diamonds' | 'Clubs' | 'Spades';
}

export type F42aPanel =
  | 'none'
  | 'hearts-pass'
  | 'spades-bid'
  | 'spades-nil'
  | 'blind-nil'
  | 'king-negative'
  | 'king-auction'
  | 'last-trick';

export interface F42aScenario {
  id: string;
  title: string;
  modality: F42aModality;
  handCount: number;
  opponentCount: number;
  selectedIndex: number | null;
  passIndices: number[];
  hideHand: boolean;
  /** Seat that must act now. Null when the shown trick is already complete. */
  active: F42aSeat | null;
  /** Seat that leads the next trick after a completed trick. */
  next: F42aSeat | null;
  counts?: { north: number; west: number; east: number };
  panel: F42aPanel;
  paused: boolean;
  collecting: boolean;
  lastTrickEnabled: boolean;
  trickCards: Partial<Record<F42aSeat, F42aCard>>;
  winner: F42aSeat | null;
  hand?: F42aCard[];
  hud: {
    leftLabel: string;
    leftValue: string;
    trickLabel: string;
    trickValue: string;
    rightLabel: string;
    rightValue: string;
    bandLeft: string;
    bandCenter: string;
    bandRight: string;
    extra?: string;
  };
}

export const HAND_13: F42aCard[] = [
  { rank: 'Ace', suit: 'Hearts' },
  { rank: 'King', suit: 'Hearts' },
  { rank: 'Queen', suit: 'Hearts' },
  { rank: 'Jack', suit: 'Hearts' },
  { rank: '10', suit: 'Hearts' },
  { rank: '7', suit: 'Hearts' },
  { rank: 'Ace', suit: 'Spades' },
  { rank: 'King', suit: 'Spades' },
  { rank: '7', suit: 'Spades' },
  { rank: 'Queen', suit: 'Spades' },
  { rank: '6', suit: 'Hearts' },
  { rank: '4', suit: 'Diamonds' },
  { rank: '2', suit: 'Diamonds' }
];

const TRICK: Record<F42aSeat, F42aCard> = {
  north: { rank: 'King', suit: 'Diamonds' },
  west: { rank: '7', suit: 'Diamonds' },
  east: { rank: 'Ace', suit: 'Diamonds' },
  south: { rank: 'Queen', suit: 'Diamonds' }
};

const TWO: Partial<Record<F42aSeat, F42aCard>> = {
  west: TRICK.west,
  north: TRICK.north
};

const THREE: Partial<Record<F42aSeat, F42aCard>> = {
  west: TRICK.west,
  north: TRICK.north,
  east: TRICK.east
};

export const F42A_SCENARIOS: F42aScenario[] = [
  {
    id: 'S01',
    title: 'Sueca, mão de 10',
    modality: 'sueca',
    handCount: 10,
    opponentCount: 10,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'south',
    next: null,
    panel: 'none',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: {},
    winner: null,
    hud: { leftLabel: 'NÓS', leftValue: '0', trickLabel: 'Vaza', trickValue: '1/10', rightLabel: 'ELES', rightValue: '0', bandLeft: 'Trunfo ♦', bandCenter: 'Jogo 1', bandRight: '0 — 0' }
  },
  {
    id: 'S02',
    title: 'Sueca, 5 cartas, uma seleccionada',
    modality: 'sueca',
    handCount: 5,
    opponentCount: 5,
    selectedIndex: 2,
    passIndices: [],
    hideHand: false,
    active: 'south',
    next: null,
    counts: { north: 4, west: 4, east: 5 },
    panel: 'none',
    paused: false,
    collecting: false,
    lastTrickEnabled: true,
    trickCards: TWO,
    winner: null,
    hud: { leftLabel: 'NÓS', leftValue: '18', trickLabel: 'Vaza', trickValue: '6/10', rightLabel: 'ELES', rightValue: '6', bandLeft: 'Trunfo ♥', bandCenter: 'Jogo 1', bandRight: '1 — 0' }
  },
  {
    id: 'S03',
    title: 'Sueca, última carta',
    modality: 'sueca',
    handCount: 1,
    opponentCount: 0,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'south',
    next: null,
    panel: 'none',
    paused: false,
    collecting: false,
    lastTrickEnabled: true,
    trickCards: THREE,
    winner: null,
    hud: { leftLabel: 'NÓS', leftValue: '42', trickLabel: 'Vaza', trickValue: '10/10', rightLabel: 'ELES', rightValue: '25', bandLeft: 'Trunfo ♠', bandCenter: 'Jogo 1', bandRight: '1 — 0' }
  },
  {
    id: 'S04',
    title: 'Copas, mão de 13',
    modality: 'hearts',
    handCount: 13,
    opponentCount: 13,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'north',
    next: null,
    counts: { north: 13, west: 12, east: 13 },
    panel: 'none',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: { west: { rank: '2', suit: 'Clubs' } },
    winner: null,
    hud: { leftLabel: 'P1 · P2', leftValue: '0 · 0', trickLabel: 'Vaza', trickValue: '1/13', rightLabel: 'P3 · P4', rightValue: '0 · 0', bandLeft: 'Copas', bandCenter: '', bandRight: '' }
  },
  {
    id: 'S05',
    title: 'Copas, passagem',
    modality: 'hearts',
    handCount: 13,
    opponentCount: 13,
    selectedIndex: null,
    passIndices: [0, 2, 4],
    hideHand: false,
    active: 'south',
    next: null,
    panel: 'hearts-pass',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: {},
    winner: null,
    hud: { leftLabel: 'P1 · P2', leftValue: '0 · 0', trickLabel: 'Vaza', trickValue: '—', rightLabel: 'P3 · P4', rightValue: '0 · 0', bandLeft: 'Copas', bandCenter: 'Passar 3 cartas', bandRight: '' }
  },
  {
    id: 'S06',
    title: 'Spades, licitação',
    modality: 'spades',
    handCount: 13,
    opponentCount: 13,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'south',
    next: null,
    panel: 'spades-bid',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: {},
    winner: null,
    hud: { leftLabel: 'NÓS', leftValue: '—', trickLabel: 'Vaza', trickValue: '—', rightLabel: 'ELES', rightValue: '—', bandLeft: 'Spades', bandCenter: 'Licitação', bandRight: '0–13' }
  },
  {
    id: 'S07',
    title: 'Spades Nil',
    modality: 'spades-nil',
    handCount: 13,
    opponentCount: 13,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'south',
    next: null,
    panel: 'spades-nil',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: {},
    winner: null,
    hud: { leftLabel: 'NÓS', leftValue: 'Nil', trickLabel: 'Vaza', trickValue: '—', rightLabel: 'ELES', rightValue: '—', bandLeft: 'Spades', bandCenter: 'Nil', bandRight: '' }
  },
  {
    id: 'S08',
    title: 'Spades Blind Nil',
    modality: 'blind-nil',
    handCount: 13,
    opponentCount: 13,
    selectedIndex: null,
    passIndices: [],
    hideHand: true,
    active: 'south',
    next: null,
    panel: 'blind-nil',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: {},
    winner: null,
    hud: { leftLabel: 'NÓS', leftValue: 'Blind', trickLabel: 'Vaza', trickValue: '—', rightLabel: 'ELES', rightValue: '—', bandLeft: 'Spades', bandCenter: 'Blind Nil', bandRight: 'Mão oculta' }
  },
  {
    id: 'S09',
    title: 'King, negativa',
    modality: 'king',
    handCount: 13,
    opponentCount: 13,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'south',
    next: null,
    panel: 'king-negative',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: {},
    winner: null,
    hud: { leftLabel: 'King', leftValue: '1', trickLabel: 'Vaza', trickValue: '—', rightLabel: 'Contrato', rightValue: 'Negativa', bandLeft: 'P1 0 · P2 0', bandCenter: 'Não fazer vazas', bandRight: 'P3 0 · P4 0' }
  },
  {
    id: 'S10',
    title: 'King, leilão',
    modality: 'king',
    handCount: 13,
    opponentCount: 13,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'east',
    next: null,
    panel: 'king-auction',
    paused: false,
    collecting: false,
    lastTrickEnabled: false,
    trickCards: {},
    winner: null,
    hud: { leftLabel: 'King', leftValue: '1', trickLabel: 'Vaza', trickValue: '—', rightLabel: 'Fase', rightValue: 'Leilão', bandLeft: 'P1 0 · P2 0', bandCenter: 'Positivas 1–8', bandRight: 'Nulos 1–3' }
  },
  {
    id: 'S11',
    title: 'King Sintético',
    modality: 'king-synthetic',
    handCount: 11,
    opponentCount: 11,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: 'north',
    next: null,
    counts: { north: 11, west: 10, east: 11 },
    panel: 'none',
    paused: false,
    collecting: false,
    lastTrickEnabled: true,
    trickCards: { west: TRICK.west },
    winner: null,
    hud: { leftLabel: 'P1 · P2', leftValue: '−10 · 0', trickLabel: 'Vaza', trickValue: '3/13', rightLabel: 'P3 · P4', rightValue: '20 · 0', bandLeft: 'Jogo 1/5', bandCenter: 'Todos os negativos', bandRight: '' }
  },
  {
    id: 'S12',
    title: 'Consulta da última vaza',
    modality: 'sueca',
    handCount: 5,
    opponentCount: 5,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: null,
    next: 'south',
    panel: 'last-trick',
    paused: true,
    collecting: false,
    lastTrickEnabled: true,
    trickCards: {},
    winner: null,
    hand: [
      { rank: 'Ace', suit: 'Spades' },
      { rank: 'King', suit: 'Spades' },
      { rank: '7', suit: 'Spades' },
      { rank: 'Queen', suit: 'Spades' },
      { rank: '4', suit: 'Clubs' }
    ],
    hud: { leftLabel: 'NÓS', leftValue: '18', trickLabel: 'Vaza', trickValue: '6/10', rightLabel: 'ELES', rightValue: '6', bandLeft: 'Trunfo ♥', bandCenter: 'Jogo 1', bandRight: '1 — 0' }
  },
  {
    id: 'S13',
    title: 'Recolha para o vencedor',
    modality: 'sueca',
    handCount: 6,
    opponentCount: 6,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: null,
    next: 'east',
    panel: 'none',
    paused: false,
    collecting: true,
    lastTrickEnabled: true,
    trickCards: TRICK,
    winner: 'east',
    hud: { leftLabel: 'NÓS', leftValue: '11', trickLabel: 'Vaza', trickValue: '4/10', rightLabel: 'ELES', rightValue: '4', bandLeft: 'Trunfo ♣', bandCenter: 'Jogo 1', bandRight: '0 — 0' }
  },
  {
    id: 'S14',
    title: 'Partida em pausa',
    modality: 'sueca',
    handCount: 5,
    opponentCount: 5,
    selectedIndex: 1,
    passIndices: [],
    hideHand: false,
    active: 'south',
    next: null,
    counts: { north: 4, west: 4, east: 5 },
    panel: 'none',
    paused: true,
    collecting: false,
    lastTrickEnabled: true,
    trickCards: TWO,
    winner: null,
    hud: { leftLabel: 'NÓS', leftValue: '18', trickLabel: 'Vaza', trickValue: '6/10', rightLabel: 'ELES', rightValue: '6', bandLeft: 'Trunfo ♥', bandCenter: 'Jogo 1', bandRight: '1 — 0' }
  },
  {
    id: 'S15',
    title: 'Vaza completa',
    modality: 'sueca',
    handCount: 5,
    opponentCount: 5,
    selectedIndex: null,
    passIndices: [],
    hideHand: false,
    active: null,
    next: 'east',
    panel: 'none',
    paused: false,
    collecting: false,
    lastTrickEnabled: true,
    trickCards: TRICK,
    winner: 'east',
    hand: [
      { rank: 'Ace', suit: 'Spades' },
      { rank: 'King', suit: 'Spades' },
      { rank: '7', suit: 'Spades' },
      { rank: 'Queen', suit: 'Spades' },
      { rank: '6', suit: 'Hearts' }
    ],
    hud: { leftLabel: 'NÓS', leftValue: '42', trickLabel: 'Vaza', trickValue: '6/10', rightLabel: 'ELES', rightValue: '25', bandLeft: 'Trunfo ♦', bandCenter: 'Jogo 1', bandRight: '1 — 0' }
  }
];

export function scenarioById(id: string): F42aScenario {
  return F42A_SCENARIOS.find((item) => item.id === id) ?? F42A_SCENARIOS[0];
}

export function handFor(scenario: F42aScenario): F42aCard[] {
  return scenario.hand ?? HAND_13.slice(0, scenario.handCount);
}
