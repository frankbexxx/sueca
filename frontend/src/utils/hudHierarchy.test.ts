import {
  kingHudContextLine,
  kingHudTrickText,
  kingHudContractPrimary,
  kingHudContractTitle,
  kingHudMatchProgress
} from '../models/games/king/kingContracts';
import { computeSeatPresentation } from '../renderers/phaser/phaserSeatPresentation';
import { formatTrickProgressLabel } from '../utils/trickProgress';

describe('UX seat/HUD polish — annotated screenshot pass', () => {
  it('keeps King match secondary to Vaza and never bare N/10', () => {
    expect(kingHudContractPrimary(0, 'no_tricks', null, 'pt')).toBe('Não fazer vazas');
    expect(kingHudMatchProgress(0, 'pt')).toBe('Jogo 1/10');
    expect(kingHudContractTitle(0, 'no_hearts', null, 'pt')).toBe(
      'Não fazer copas · Jogo 1/10'
    );
    expect(kingHudMatchProgress(0, 'pt')).not.toMatch(/^1\/10$/);
    expect(formatTrickProgressLabel({ current: 1, total: 13 }, 'pt')).toBe('Vaza 1/13');
  });

  it('formats festa primary without stacking match into the title slot', () => {
    expect(kingHudContractPrimary(6, null, 'Ana', 'pt')).toBe('Festa de Ana');
    expect(kingHudMatchProgress(6, 'pt')).toBe('Jogo 7/10');
  });

  it('keeps King context on the real phase until a modality exists', () => {
    expect(kingHudContextLine({
      gameIndex: 6,
      contract: null,
      phase: 'festa_setup',
      festaPhase: 'auction',
      ownerName: 'Ana',
      playDetail: 'Trunfo · Copas',
      locale: 'pt'
    })).toBe('Leilão · Ana');
    expect(kingHudContextLine({
      gameIndex: 1,
      contract: null,
      phase: 'negative',
      festaPhase: null,
      ownerName: null,
      playDetail: null,
      locale: 'pt'
    })).toBe('Negativas');
    expect(kingHudContextLine({
      gameIndex: 0,
      contract: 'no_queens',
      phase: 'negative',
      festaPhase: null,
      ownerName: null,
      playDetail: null,
      locale: 'pt'
    })).toBe('Não fazer damas');
    expect(kingHudContextLine({
      gameIndex: 6,
      contract: null,
      phase: 'festa_play',
      festaPhase: null,
      ownerName: 'Ana',
      playDetail: '2 nulos · 150',
      locale: 'pt'
    })).toBe('2 nulos · 150');
    expect(kingHudContextLine({
      gameIndex: 0,
      contract: 'no_tricks',
      phase: 'negative',
      festaPhase: null,
      ownerName: null,
      playDetail: null,
      locale: 'pt',
      synthetic: true
    })).toBe('Todos os negativos');
    expect(kingHudContextLine({
      gameIndex: 6,
      contract: null,
      phase: 'festa_setup',
      festaPhase: null,
      ownerName: 'Ana',
      playDetail: '3 positivas · 75 · Positivas · Sem trunfo',
      locale: 'pt',
      fourByThree: true
    })).toBe('4×3×3');
    expect(kingHudTrickText({
      current: 1,
      total: 13,
      phase: 'festa_setup',
      festaPhase: 'auction',
      waitingForFallback: false,
      waitingForFestaSetup: false,
      fourByThree: false
    })).toBe('—');
    expect(kingHudTrickText({
      current: 13,
      total: 13,
      phase: 'festa_setup',
      festaPhase: null,
      waitingForFallback: false,
      waitingForFestaSetup: false,
      fourByThree: true
    })).toBe('—');
    expect(kingHudTrickText({
      current: 4,
      total: 13,
      phase: 'negative',
      festaPhase: null,
      waitingForFallback: false,
      waitingForFestaSetup: false,
      fourByThree: false
    })).toBe('4/13');
  });

  it('uses clean seat labels without monogram numbers or team tokens', () => {
    const north = computeSeatPresentation({
      name: 'Player 3',
      handCount: 10,
      isLocal: false,
      isDealer: true,
      teamLabel: 'Nós',
      secondaryBadge: null,
      showActiveHighlight: false,
      aspect: 'portrait',
      omitTeam: true
    });
    expect(north.labelText).toBe('Player 3 · D');
    expect(north.showMonogram).toBe(false);
    expect(north.monogram).toBe('');
    expect(north.labelText).not.toMatch(/Nós/i);

    const local = computeSeatPresentation({
      name: 'Player 1',
      handCount: 10,
      isLocal: true,
      isDealer: false,
      teamLabel: 'Nós',
      secondaryBadge: null,
      showActiveHighlight: true,
      activeTurnLabel: 'A JOGAR',
      aspect: 'portrait'
    });
    expect(local.labelText).toBe('Player 1');
    expect(local.showActiveRing).toBe(true);
    expect(local.turnCueLabel).toBe('A JOGAR');

    const inactive = computeSeatPresentation({
      name: 'Player 2',
      handCount: 10,
      isLocal: false,
      isDealer: false,
      teamLabel: null,
      secondaryBadge: null,
      showActiveHighlight: false,
      activeTurnLabel: 'A JOGAR',
      aspect: 'portrait'
    });
    expect(inactive.turnCueLabel).toBeNull();
  });

  it('keeps compact side seats as Player N without P# / team / counts', () => {
    const side = computeSeatPresentation({
      name: 'Player 2',
      handCount: 13,
      isLocal: false,
      isDealer: false,
      teamLabel: 'Eles',
      secondaryBadge: null,
      showActiveHighlight: false,
      aspect: 'portrait',
      compactSide: true
    });
    expect(side.labelText).toBe('Player 2');
    expect(side.monogram).toBe('');
    expect(side.showMonogram).toBe(false);
  });

  it('ignores pending ellipsis bid badges on seats', () => {
    const pending = computeSeatPresentation({
      name: 'Player 1',
      handCount: 13,
      isLocal: true,
      isDealer: true,
      teamLabel: null,
      secondaryBadge: '…',
      showActiveHighlight: true,
      aspect: 'portrait'
    });
    expect(pending.labelText).toBe('Player 1 · D');
  });
});