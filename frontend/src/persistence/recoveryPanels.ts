import type { GameState } from '../types/game';
import { getHeartsState } from '../models/games/HeartsGame';
import { getKingPtState } from '../models/games/KingPtGame';
import { isKingInFestaFlow } from '../flow/kingFlowController';
import { resolveKingFestaUiView } from '../models/games/king/kingFestaActionAvailability';
import { SpadesGame, getSpadesState, isBlindNilDecisionPending } from '../models/games/SpadesGame';
import { authorSuecaThirdTrick } from './authorResume';
import { presetForModality, variantForModality, type ModalityId } from './modality';
import { restoreScenarios } from './regulatoryRestore';

const NAMES = ['Ana', 'Bruno', 'Carla', 'Duarte'];

export type RecoveryPanelId =
  | 'sueca-trick'
  | 'hearts-pass'
  | 'spades-bid'
  | 'spades-blind-nil'
  | 'spades-nil'
  | 'king-reveal'
  | 'king-auction'
  | 'king-negotiation'
  | 'king-eight'
  | 'king-setup'
  | 'king-synthetic';

export interface RecoveryPanelCase {
  id: RecoveryPanelId;
  modalityId: ModalityId;
  gameVariant: string;
  rulesPresetId: string;
  state: GameState;
  /** Decision surface that must be absent until Retomar. Null is a finished trick. */
  panelTestId: string | null;
  marker: string;
}

function scenario(id: string): GameState {
  const found = restoreScenarios().find((item) => item.id === id);
  if (!found) throw new Error(id);
  return found.state;
}

function spadesUntilHuman(modalityId: 'spades-normal' | 'spades-nil', blind: boolean): GameState {
  const game = new SpadesGame();
  game.initialize(NAMES, {
    playDirection: 'right',
    aiDifficulty: 'medium',
    rulesPresetId: presetForModality(modalityId)
  });
  for (let guard = 0; guard < 4; guard += 1) {
    const spades = getSpadesState(game.getCurrentState());
    if (!spades.waitingForBids) break;
    if (spades.currentBidderIndex === 0) {
      if (blind) {
        if (!isBlindNilDecisionPending(spades, 0)) throw new Error('blind nil');
        return game.getCurrentState();
      }
      if (isBlindNilDecisionPending(spades, 0)) {
        if (!game.declineBlindNil(0)) throw new Error('decline blind');
      }
      return game.getCurrentState();
    }
    const seat = spades.currentBidderIndex;
    if (isBlindNilDecisionPending(spades, seat)) game.declineBlindNil(seat);
    if (!game.submitBid(seat, 1, 'normal')) throw new Error('spades bid');
  }
  throw new Error(`${modalityId} human bid`);
}

export function recoveryMarker(id: RecoveryPanelId, state: GameState): string {
  if (id === 'sueca-trick') {
    return `waiting:${state.waitingForTrickEnd}:hand:${state.players[0]?.hand.length ?? 0}`;
  }
  if (id === 'hearts-pass') {
    const hearts = getHeartsState(state);
    return `pass:${hearts?.waitingForPass}:n:${hearts?.humanPassIndices?.length ?? 0}`;
  }
  if (id === 'spades-bid' || id === 'spades-blind-nil' || id === 'spades-nil') {
    const spades = getSpadesState(state);
    const blind = spades ? isBlindNilDecisionPending(spades, spades.currentBidderIndex) : false;
    return `bids:${spades?.waitingForBids}:seat:${spades?.currentBidderIndex}:blind:${blind}`;
  }
  const king = getKingPtState(state);
  return `phase:${king.phase}:festa:${king.festaPhase}:eight:${king.eightOrNullsPending}:synthetic:${Boolean(king.syntheticAllNegatives)}:waiting:${state.waitingForRoundStart}`;
}

function panelFor(id: RecoveryPanelId, state: GameState): string | null {
  if (id === 'sueca-trick') return null;
  if (id === 'hearts-pass') return 'hearts-pass-surface';
  if (id === 'spades-bid' || id === 'spades-blind-nil' || id === 'spades-nil') return 'spades-bid-surface';
  const king = getKingPtState(state);
  if (king.phase === 'koh_reveal' && state.waitingForRoundStart) return 'king-koh-overlay';
  if (
    isKingInFestaFlow(king) &&
    state.waitingForRoundStart &&
    resolveKingFestaUiView(king, 0) !== 'none'
  ) {
    return 'king-festa-sheet';
  }
  return null;
}

function presentKingDecision(state: GameState): GameState {
  const next = JSON.parse(JSON.stringify(state)) as GameState;
  const king = getKingPtState(next);
  if (king.phase === 'koh_reveal' || isKingInFestaFlow(king)) {
    next.waitingForRoundStart = true;
  }
  return next;
}

function pack(id: RecoveryPanelId, modalityId: ModalityId, state: GameState): RecoveryPanelCase {
  return {
    id,
    modalityId,
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    state,
    panelTestId: panelFor(id, state),
    marker: recoveryMarker(id, state)
  };
}

export function recoveryPanelCases(): RecoveryPanelCase[] {
  return [
    pack('sueca-trick', 'sueca', authorSuecaThirdTrick()),
    pack('hearts-pass', 'hearts', scenario('R05')),
    pack('spades-bid', 'spades-normal', spadesUntilHuman('spades-normal', false)),
    pack('spades-blind-nil', 'spades-nil', spadesUntilHuman('spades-nil', true)),
    pack('spades-nil', 'spades-nil', spadesUntilHuman('spades-nil', false)),
    pack('king-reveal', 'king-normal', presentKingDecision(scenario('R16'))),
    pack('king-auction', 'king-normal', presentKingDecision(scenario('R18'))),
    pack('king-negotiation', 'king-normal', presentKingDecision(scenario('R20'))),
    pack('king-eight', 'king-normal', presentKingDecision(scenario('R21'))),
    pack('king-setup', 'king-normal', presentKingDecision(scenario('R23'))),
    pack('king-synthetic', 'king-synthetic', presentKingDecision(scenario('R25')))
  ];
}
