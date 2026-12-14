import type { GameState } from '../types/game';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingPtGame, getKingPtState } from '../models/games/KingPtGame';
import { SpadesGame, getSpadesState, isBlindNilDecisionPending } from '../models/games/SpadesGame';
import { SuecaGame } from '../models/games/SuecaGame';
import type { ModalityId } from './modality';
import { presetForModality } from './modality';

const NAMES = ['Ana', 'Bruno', 'Carla', 'Duarte'];

export interface RegulatoryStep {
  label: string;
  seat: number | null;
  human: boolean;
  state: GameState;
}

function playLegal(game: {
  getCurrentState(): GameState;
  canPlayCard(state: GameState, playerIndex: number, cardIndex: number): boolean;
  playCard(state: GameState, playerIndex: number, cardIndex: number): boolean;
}): { seat: number; state: GameState } | null {
  const before = game.getCurrentState();
  const seat = before.currentPlayerIndex;
  const hand = before.players[seat]?.hand ?? [];
  for (let index = 0; index < hand.length; index += 1) {
    if (!game.canPlayCard(before, seat, index)) continue;
    if (!game.playCard(before, seat, index)) continue;
    return { seat, state: game.getCurrentState() };
  }
  return null;
}

export function suecaRegulatorySteps(maxTricks = 10): RegulatoryStep[] {
  const game = new SuecaGame();
  const steps: RegulatoryStep[] = [];
  const initial = game.initialize(NAMES, {
    playDirection: 'right',
    aiDifficulty: 'medium',
    rulesPresetId: 'sueca-pt-normal'
  });
  steps.push({ label: 'created', seat: null, human: false, state: initial });
  game.startRound(initial);
  steps.push({ label: 'deal', seat: null, human: false, state: game.getCurrentState() });
  let tricks = 0;
  for (let guard = 0; guard < 80 && tricks < maxTricks; guard += 1) {
    const state = game.getCurrentState();
    if (state.waitingForRoundEnd || state.isGameOver) {
      steps.push({ label: 'round', seat: null, human: false, state });
      break;
    }
    if (state.waitingForTrickEnd) {
      game.finishTrick(state);
      tricks += 1;
      const after = game.getCurrentState();
      steps.push({ label: 'trick', seat: null, human: false, state: after });
      if (after.waitingForRoundEnd || after.isGameOver) {
        steps.push({ label: 'round', seat: null, human: false, state: after });
        break;
      }
      continue;
    }
    const played = playLegal(game);
    if (!played) break;
    steps.push({
      label: 'play',
      seat: played.seat,
      human: played.seat === 0,
      state: played.state
    });
  }
  return steps;
}

function copyState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

/** Plays from a copy. True when that line reaches the end of the match. */
function lineEndsMatch(state: GameState): boolean {
  const game = new SuecaGame();
  try {
    game.restoreState(copyState(state));
  } catch {
    return false;
  }
  for (let guard = 0; guard < 40; guard += 1) {
    const current = game.getCurrentState();
    if (current.isGameOver) return true;
    if (current.waitingForRoundEnd) return false;
    if (current.waitingForTrickEnd) {
      game.finishTrick(current);
      continue;
    }
    if (!playLegal(game)) return false;
  }
  return game.getCurrentState().isGameOver;
}

/** South's last card of the round that ends the match. Built by the Sueca engine. */
export function suecaNearEndState(
  names: string[],
  options: { playDirection?: 'left' | 'right'; aiDifficulty?: string; rulesPresetId?: string } = {}
): GameState | null {
  const game = new SuecaGame();
  const initial = game.initialize(names, {
    playDirection: options.playDirection === 'left' ? 'left' : 'right',
    aiDifficulty: options.aiDifficulty ?? 'medium',
    rulesPresetId: options.rulesPresetId
  });
  game.startRound(initial);
  for (let guard = 0; guard < 500; guard += 1) {
    const state = game.getCurrentState();
    if (state.isGameOver) return null;
    if (state.waitingForRoundStart) {
      game.startRound(state);
      continue;
    }
    if (state.waitingForRoundEnd) {
      game.continueToNextRound(state);
      continue;
    }
    const south = state.players[0]?.hand?.length ?? 0;
    if (south === 1 && state.currentPlayerIndex === 0 && !state.waitingForTrickEnd) {
      if (lineEndsMatch(state)) return state;
    }
    if (state.waitingForTrickEnd) {
      game.finishTrick(state);
      continue;
    }
    if (!playLegal(game)) return null;
  }
  return null;
}

export function heartsPassSteps(): RegulatoryStep[] {
  const game = new HeartsGame();
  const steps: RegulatoryStep[] = [];
  const initial = game.initialize(NAMES, {
    playDirection: 'right',
    aiDifficulty: 'medium',
    rulesPresetId: 'hearts-us-normal'
  });
  steps.push({ label: 'deal', seat: 0, human: true, state: initial });
  const hearts = getHeartsState(initial);
  if (!hearts.waitingForPass || hearts.passDirection === 'hold') return steps;
  game.togglePassCard(0, 0);
  game.togglePassCard(1, 0);
  game.togglePassCard(2, 0);
  steps.push({ label: 'pass-selection', seat: 0, human: true, state: game.getCurrentState() });
  if (game.confirmPass(0)) {
    steps.push({ label: 'pass-confirmed', seat: 0, human: true, state: game.getCurrentState() });
  }
  return steps;
}

export function spadesBidSteps(modalityId: 'spades-normal' | 'spades-nil'): RegulatoryStep[] {
  const game = new SpadesGame();
  const steps: RegulatoryStep[] = [];
  const initial = game.initialize(NAMES, {
    playDirection: 'right',
    aiDifficulty: 'medium',
    rulesPresetId: presetForModality(modalityId)
  });
  steps.push({ label: 'deal', seat: null, human: false, state: initial });
  for (let guard = 0; guard < 4; guard += 1) {
    const state = game.getCurrentState();
    const spades = getSpadesState(state);
    if (!spades.waitingForBids) break;
    const seat = spades.currentBidderIndex;
    const priorBids = steps.filter((step) => step.label === 'bid').length;
    let accepted = false;
    if (isBlindNilDecisionPending(spades, seat) && priorBids === 0) {
      accepted = game.submitBid(seat, 0, 'blindNil');
    } else if (isBlindNilDecisionPending(spades, seat)) {
      game.declineBlindNil(seat);
      accepted = spades.nilEnabled
        ? game.submitBid(seat, 0, 'nil')
        : game.submitBid(seat, 1, 'normal');
    } else if (spades.nilEnabled) {
      accepted = game.submitBid(seat, 0, 'nil');
    }
    if (!accepted) accepted = game.submitBid(seat, 1, 'normal');
    if (!accepted) break;
    const bidState = game.getCurrentState();
    steps.push({ label: 'bid', seat, human: seat === 0, state: bidState });
  }
  const played = playLegal(game);
  if (played) {
    steps.push({
      label: 'play',
      seat: played.seat,
      human: played.seat === 0,
      state: played.state
    });
  }
  return steps;
}

export function kingRevealSteps(modalityId: 'king-normal' | 'king-synthetic'): RegulatoryStep[] {
  const game = new KingPtGame();
  const steps: RegulatoryStep[] = [];
  const initial = game.initialize(NAMES, {
    playDirection: 'right',
    aiDifficulty: 'medium',
    rulesPresetId: presetForModality(modalityId)
  });
  steps.push({ label: 'deal', seat: null, human: false, state: initial });
  game.advanceKohRevealStep();
  steps.push({ label: 'koh-step', seat: null, human: true, state: game.getCurrentState() });
  game.confirmKohReveal();
  steps.push({ label: 'negative', seat: null, human: true, state: game.getCurrentState() });
  if (modalityId === 'king-synthetic') {
    game.enableSyntheticCombinedRound();
    steps.push({
      label: 'synthetic-negatives',
      seat: null,
      human: true,
      state: game.getCurrentState()
    });
  }
  return steps;
}

export function openingSteps(modalityId: ModalityId): RegulatoryStep[] {
  if (modalityId === 'sueca') return suecaRegulatorySteps(1);
  if (modalityId === 'hearts') return heartsPassSteps();
  if (modalityId === 'spades-normal') return spadesBidSteps('spades-normal');
  if (modalityId === 'spades-nil') return spadesBidSteps('spades-nil');
  if (modalityId === 'king-normal') return kingRevealSteps('king-normal');
  return kingRevealSteps('king-synthetic');
}

export function kingPhase(state: GameState): string | null {
  return getKingPtState(state).phase ?? null;
}
