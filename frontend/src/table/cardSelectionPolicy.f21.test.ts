import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import type { HeartsFlowController } from '../flow/heartsFlowController';
import {
  handleDomCardPhysicalActivation,
  handlePhaserCardPhysicalActivation,
  shouldCancelSelectionOnEmptyFelt,
  type CanonicalCardActionContext
} from './canonicalCardActions';
import { cardSelectionPhaseKey, nextSelectionIndex, type CardSelectionSnapshot } from './cardSelectionLifecycle';

const here = dirname(fileURLToPath(import.meta.url));

function state(overrides: Record<string, unknown> = {}) {
  return {
    players: [
      {
        id: '1',
        name: 'P1',
        hand: [
          { suit: 'hearts', rank: 'A', id: 'hA' },
          { suit: 'clubs', rank: '2', id: 'c2' }
        ],
        team: 1,
        type: 'human'
      }
    ],
    currentPlayerIndex: 0,
    currentTrick: [],
    isGameOver: false,
    isPaused: false,
    waitingForTrickEnd: false,
    waitingForRoundStart: false,
    waitingForRoundEnd: false,
    waitingForGameStart: false,
    ...overrides
  };
}

function ctx(
  partial: Partial<CanonicalCardActionContext> & { canPlay?: boolean } = {}
): CanonicalCardActionContext & { plays: ReturnType<typeof vi.fn> } {
  const gameState = partial.gameState ?? (state() as CanonicalCardActionContext['gameState']);
  const plays = vi.fn(() => true);
  const adapter = {
    variant: 'sueca',
    getCurrentState: () => gameState,
    canPlayCard: () => partial.canPlay !== false,
    playCard: plays,
    getVariantFlow: () => ({})
  };
  return {
    plays,
    gameAdapter: adapter as unknown as CanonicalCardActionContext['gameAdapter'],
    gameState,
    heartsCtrl: null,
    localPlayerIndex: 0,
    selectedCard: null,
    setSelectedCard: vi.fn(),
    syncGameStateFromAdapter: vi.fn(),
    isMultiplayer: false,
    isJoiner: false,
    isMultiplayerActive: false,
    multiplayerPlayerIndex: 0,
    suecaPlayReady: true,
    waitingForEarlyEnd: false,
    festaSheetActive: false,
    rulesPresetId: 'default',
    submitAction: vi.fn(),
    afterHostMutation: vi.fn(),
    playCardSound: vi.fn(),
    onIllegalOrFailedPlay: vi.fn(),
    source: 'phaser',
    ...partial
  };
}

function snapshot(partial: Partial<CardSelectionSnapshot> = {}): CardSelectionSnapshot {
  const handIds = partial.handIds ?? ['hA', 'c2'];
  return {
    currentPlayerIndex: 0,
    localPlayerIndex: 0,
    isPaused: false,
    isGameOver: false,
    waitingForTrickEnd: false,
    waitingForRoundStart: false,
    waitingForRoundEnd: false,
    waitingForGameStart: false,
    handIds,
    phaseKey: 'play',
    handKey: handIds.join(','),
    ...partial
  };
}

describe('F2.1 card selection policy', () => {
  it('F211 F212 first Phaser tap selects and does not play', () => {
    const setSelectedCard = vi.fn();
    const box = ctx({ setSelectedCard });
    const result = handlePhaserCardPhysicalActivation(0, box);
    expect(result.ok && result.effect).toBe('selected');
    expect(setSelectedCard).toHaveBeenCalledWith(0);
    expect(box.plays).not.toHaveBeenCalled();
    expect(box.afterHostMutation).not.toHaveBeenCalled();
  });

  it('F213 F214 second tap confirms a single play', () => {
    const box = ctx({ selectedCard: 0 });
    const result = handlePhaserCardPhysicalActivation(0, box);
    expect(result.ok && result.effect).toBe('played');
    expect(box.plays).toHaveBeenCalledTimes(1);
    expect(box.setSelectedCard).toHaveBeenCalledWith(null);
  });

  it('F215 another card replaces the selection and does not play', () => {
    const setSelectedCard = vi.fn();
    const box = ctx({ selectedCard: 0, setSelectedCard });
    const result = handlePhaserCardPhysicalActivation(1, box);
    expect(result.ok && result.effect).toBe('selected');
    expect(setSelectedCard).toHaveBeenCalledWith(1);
    expect(box.plays).not.toHaveBeenCalled();
  });

  it('F216 empty felt cancels and a drag or Hearts pass does not', () => {
    expect(shouldCancelSelectionOnEmptyFelt({ passSelectionEnabled: false, dragging: false })).toBe(
      true
    );
    expect(shouldCancelSelectionOnEmptyFelt({ passSelectionEnabled: true, dragging: false })).toBe(
      false
    );
    expect(shouldCancelSelectionOnEmptyFelt({ passSelectionEnabled: false, dragging: true })).toBe(
      false
    );
  });

  it('F217 an illegal card is not selected or played', () => {
    const box = ctx({ canPlay: false });
    const result = handlePhaserCardPhysicalActivation(0, box);
    expect(result.ok).toBe(false);
    expect(box.plays).not.toHaveBeenCalled();
    expect(box.setSelectedCard).not.toHaveBeenCalled();
  });

  it('F218 a card out of turn is not played', () => {
    const box = ctx({
      gameState: state({ currentPlayerIndex: 1 }) as CanonicalCardActionContext['gameState']
    });
    const result = handlePhaserCardPhysicalActivation(0, box);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('gates_closed');
    expect(box.plays).not.toHaveBeenCalled();
  });

  it('F219 a phase change clears the selection', () => {
    const kept = nextSelectionIndex(0, snapshot(), { phaseKey: 'play', handKey: 'hA,c2' });
    expect(kept).toBe(0);
    const cleared = nextSelectionIndex(0, snapshot({ phaseKey: 'festa' }), {
      phaseKey: 'play',
      handKey: 'hA,c2'
    });
    expect(cleared).toBeNull();
    expect(cardSelectionPhaseKey({ variantState: { kingPt: { phase: 'negative' } } })).not.toBe(
      cardSelectionPhaseKey({ variantState: { kingPt: { phase: 'festa_play' } } })
    );
  });

  it('F220 a new hand clears the selection', () => {
    const cleared = nextSelectionIndex(0, snapshot({ handIds: ['sK'], handKey: 'sK' }), {
      phaseKey: 'play',
      handKey: 'hA,c2'
    });
    expect(cleared).toBeNull();
  });

  it('F221 repeated activations play once, then only select again', () => {
    let selected: number | null = null;
    const box = ctx({
      setSelectedCard: (index) => {
        selected = index;
      }
    });
    Object.defineProperty(box, 'selectedCard', { get: () => selected });
    const first = handlePhaserCardPhysicalActivation(0, box);
    expect(first.ok && first.effect).toBe('selected');
    const second = handlePhaserCardPhysicalActivation(0, box);
    expect(second.ok && second.effect).toBe('played');
    const third = handlePhaserCardPhysicalActivation(0, box);
    expect(third.ok && third.effect).toBe('selected');
    expect(box.plays).toHaveBeenCalledTimes(1);
  });

  it('F222 pause blocks selection and confirmation', () => {
    const paused = state({ isPaused: true }) as CanonicalCardActionContext['gameState'];
    const selecting = ctx({ gameState: paused });
    expect(handlePhaserCardPhysicalActivation(0, selecting).ok).toBe(false);
    const confirming = ctx({ gameState: paused, selectedCard: 0 });
    const result = handlePhaserCardPhysicalActivation(0, confirming);
    expect(result.ok).toBe(false);
    expect(confirming.plays).not.toHaveBeenCalled();
    expect(nextSelectionIndex(0, snapshot({ isPaused: true }), { phaseKey: null, handKey: null })).toBe(
      null
    );
  });

  it('F223 the accessible hand still selects before it plays', () => {
    let selected: number | null = null;
    const box = ctx({
      source: 'dom',
      setSelectedCard: (index) => {
        selected = index;
      }
    });
    Object.defineProperty(box, 'selectedCard', { get: () => selected });
    const first = handleDomCardPhysicalActivation(0, box);
    expect(first.ok && first.effect).toBe('selected');
    const second = handleDomCardPhysicalActivation(0, box);
    expect(second.ok && second.effect).toBe('played');
    expect(box.plays).toHaveBeenCalledTimes(1);
  });

  it('F224 Hearts pass still toggles on one tap and does not play', () => {
    const toggle = vi.fn(() => true);
    const heartsCtrl = {
      isPassing: () => true,
      togglePassCardIfPassing: toggle
    } as unknown as HeartsFlowController;
    const box = ctx({ heartsCtrl });
    const result = handlePhaserCardPhysicalActivation(1, box);
    expect(result.ok && result.effect).toBe('passToggled');
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(box.plays).not.toHaveBeenCalled();
  });

  it('F225 Spades bidding does not use the card-play policy', () => {
    const source = readFileSync(join(here, '../components/SpadesBidMinibox.tsx'), 'utf8');
    expect(source).not.toContain('handlePhaserCardPhysicalActivation');
    expect(source).not.toContain('resolveGameplayHandIntent');
  });

  it('F226 King negotiation does not use the card-play policy', () => {
    const source = readFileSync(join(here, '../components/KingFestaFlowModal.tsx'), 'utf8');
    expect(source).not.toContain('handlePhaserCardPhysicalActivation');
    expect(source).not.toContain('resolveGameplayHandIntent');
  });
});
