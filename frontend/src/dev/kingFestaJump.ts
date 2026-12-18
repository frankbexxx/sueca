/**
 * DEV ONLY — jump directly into King festa games 7–10.
 * Production builds ignore all params (NODE_ENV !== 'development').
 */

import type { GameState } from '../types/game';
import type { KingBidType, KingFestaPhase } from '../models/games/king/kingContracts';
import { KING_NEGATIVE_GAMES } from '../models/games/king/kingContracts';
import { KingPtGame, festaOwner } from '../models/games/KingPtGame';
import { KingGame } from '../models/games/KingGame';

export const DEV_KING_FESTA_PHASES = [
  'auction',
  'negotiation',
  'negotiation_counter',
  'fallback',
  'modality',
  'setup'
] as const;

export type DevKingFestaPhase = (typeof DEV_KING_FESTA_PHASES)[number];

export interface DevKingFestaJump {
  /** Human-facing game number 7–10 (maps to gameIndex 6–9). */
  festaGameNumber: 7 | 8 | 9 | 10;
  festaPhase: DevKingFestaPhase;
  /**
   * When true (query `devKingFestaLive=1`), auction AI is paced live —
   * does not set pauseFestaAiForDev. Default false preserves static observe.
   */
  liveAuction?: boolean;
  /** DEV validation scene. Does not change rules. */
  devScene?: DevFestaSceneSpec;
}

/** Author-validation landing. Development only. */
export type DevFestaSceneId =
  | 'v01'
  | 'v02'
  | 'v03'
  | 'v04'
  | 'v05'
  | 'v05n'
  | 'v06'
  | 'v07a'
  | 'v07b'
  | 'v08'
  | 'v09';

export interface DevFestaSceneSpec {
  id: DevFestaSceneId;
  bidType?: KingBidType;
  amount?: number;
  /** Local seat buys. Otherwise the first seat after the beneficiary bids. */
  buyerLocal?: boolean;
  /** Beneficiary kept the festa after a bid of `amount` positives. */
  keptFesta?: boolean;
  zeroScores?: boolean;
  /** DEV validation only. Does not change the AI rates outside this scene. */
  negotiationScript?: Array<'refuse-eight' | 'accept-request'>;
}

const DEV_FESTA_SCENES: Record<
  DevFestaSceneId,
  Omit<DevKingFestaJump, 'devScene'> & { devScene: DevFestaSceneSpec }
> = {
  v01: {
    festaGameNumber: 10,
    festaPhase: 'auction',
    liveAuction: true,
    devScene: { id: 'v01' }
  },
  v02: {
    festaGameNumber: 7,
    festaPhase: 'negotiation',
    devScene: {
      id: 'v02',
      bidType: 'positive',
      amount: 5,
      negotiationScript: ['refuse-eight', 'accept-request']
    }
  },
  v03: {
    festaGameNumber: 8,
    festaPhase: 'modality',
    devScene: { id: 'v03', bidType: 'positive', amount: 5, buyerLocal: true }
  },
  v04: {
    festaGameNumber: 8,
    festaPhase: 'modality',
    devScene: { id: 'v04', bidType: 'null', amount: 2, buyerLocal: true }
  },
  v05: {
    festaGameNumber: 7,
    festaPhase: 'negotiation',
    devScene: { id: 'v05', bidType: 'positive', amount: 8 }
  },
  v05n: {
    festaGameNumber: 8,
    festaPhase: 'modality',
    devScene: { id: 'v05n', bidType: 'positive', amount: 8, buyerLocal: true }
  },
  v06: {
    festaGameNumber: 8,
    festaPhase: 'modality',
    devScene: { id: 'v06', bidType: 'null', amount: 3, buyerLocal: true, zeroScores: true }
  },
  v07a: {
    festaGameNumber: 7,
    festaPhase: 'fallback',
    devScene: { id: 'v07a', bidType: 'positive', amount: 3, keptFesta: true }
  },
  v07b: {
    festaGameNumber: 7,
    festaPhase: 'fallback',
    devScene: { id: 'v07b', bidType: 'positive', amount: 4, keptFesta: true }
  },
  /** Completed auction with eleven legal voices. Fixture, not a live match. */
  v08: {
    festaGameNumber: 7,
    festaPhase: 'auction',
    devScene: { id: 'v08' }
  },
  /** Same chronicle during negotiation. Fixture, not a live match. */
  v09: {
    festaGameNumber: 7,
    festaPhase: 'negotiation',
    devScene: { id: 'v09' }
  }
};

function isDevFestaScene(value: string): value is DevFestaSceneId {
  return Object.prototype.hasOwnProperty.call(DEV_FESTA_SCENES, value);
}

/** Coherent dummy scores after six negatives — presentation only. */
export const DEV_FESTA_DUMMY_SCORES = [-180, 60, -120, 240];

export function isKingDevJumpEnabled(): boolean {
  return process.env.NODE_ENV === 'development';
}

export function festaGameNumberToIndex(festaGameNumber: number): number {
  return festaGameNumber - 1;
}

export function expectedFestaOwnerForGame(
  festaGameNumber: 7 | 8 | 9 | 10,
  kohPlayerIndex = 0
): number {
  return festaOwner(kohPlayerIndex, festaGameNumberToIndex(festaGameNumber));
}

function isDevFestaPhase(value: string): value is DevKingFestaPhase {
  return (DEV_KING_FESTA_PHASES as readonly string[]).includes(value);
}

/**
 * Parse `?devKingFesta=7` and optional `&festaPhase=auction`.
 * Returns null outside DEV or for invalid params (silent ignore).
 */
export function parseDevKingFestaParams(search: string): DevKingFestaJump | null {
  if (!isKingDevJumpEnabled()) return null;

  const raw = search.startsWith('?') ? search.slice(1) : search;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw);
  } catch {
    return null;
  }

  const sceneRaw = params.get('devFestaScene');
  if (sceneRaw != null && sceneRaw !== '') {
    if (!isDevFestaScene(sceneRaw)) return null;
    return DEV_FESTA_SCENES[sceneRaw];
  }

  const festaRaw = params.get('devKingFesta');
  if (festaRaw == null || festaRaw === '') return null;

  const n = Number(festaRaw);
  if (!Number.isInteger(n) || n < 7 || n > 10) return null;

  const phaseRaw = params.get('festaPhase');
  let festaPhase: DevKingFestaPhase = 'auction';
  if (phaseRaw != null && phaseRaw !== '') {
    if (!isDevFestaPhase(phaseRaw)) return null;
    festaPhase = phaseRaw;
  }

  return {
    festaGameNumber: n as 7 | 8 | 9 | 10,
    festaPhase,
    liveAuction: params.get('devKingFestaLive') === '1'
  };
}

export function formatDevKingFestaBadge(jump: DevKingFestaJump): string {
  const live = jump.liveAuction ? ' · live' : '';
  const scene = jump.devScene ? ` · ${jump.devScene.id}` : '';
  return `DEV · King Festa ${jump.festaGameNumber} · ${jump.festaPhase}${scene}${live}`;
}

/**
 * Apply a deterministic festa fixture on a King PT adapter.
 * No-ops outside development.
 */
export function applyDevFestaFixture(
  adapter: KingGame | KingPtGame,
  playerNames: string[],
  jump: DevKingFestaJump,
  options?: Record<string, unknown>
): GameState | null {
  if (!isKingDevJumpEnabled()) return null;

  if (adapter instanceof KingGame) {
    return adapter.applyDevFestaFixture(playerNames, jump, options);
  }
  return adapter.applyDevFestaFixture(playerNames, jump, options);
}

export function isFestaPhaseForJump(phase: KingFestaPhase | null | undefined): boolean {
  return phase != null && (DEV_KING_FESTA_PHASES as readonly string[]).includes(phase);
}

export function assertJumpTargetsFesta(jump: DevKingFestaJump): boolean {
  const gameIndex = festaGameNumberToIndex(jump.festaGameNumber);
  return gameIndex >= KING_NEGATIVE_GAMES && gameIndex < KING_NEGATIVE_GAMES + 4;
}
