import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingPtGame, getKingPtState } from '../models/games/KingPtGame';
import { SpadesGame, getSpadesState, isBlindNilDecisionPending } from '../models/games/SpadesGame';
import { SuecaGame } from '../models/games/SuecaGame';
import { normalizeGameState } from '../multiplayer/normalizeGameState';
import type { GameState } from '../types/game';
import { MatchPersistenceCoordinator, type SoloMatchConfig } from './matchCoordinator';
import { presetForModality, variantForModality, type ModalityId } from './modality';
import { recoveryTablePending } from './recoveryPresentation';
import { spadesBidSteps } from './regulatoryDrive';
import { restoreScenarios, type RestoreScenario } from './regulatoryRestore';
import { STORE_NAMES, type StoreName } from './schema';
import { openMemoryPersistence } from './index';

const openCoordinators: MatchPersistenceCoordinator[] = [];

function configFor(modalityId: ModalityId): SoloMatchConfig {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    playerNames: ['Ana', 'Bruno', 'Carla', 'Duarte'],
    aiDifficulty: 'medium',
    playDirection: 'right'
  };
}

function engineFor(modalityId: ModalityId): SuecaGame | HeartsGame | SpadesGame | KingPtGame {
  if (modalityId === 'sueca') return new SuecaGame();
  if (modalityId === 'hearts') return new HeartsGame();
  if (modalityId === 'king-normal' || modalityId === 'king-synthetic') return new KingPtGame();
  return new SpadesGame();
}

function signature(state: GameState): string {
  const clone = normalizeGameState(JSON.parse(JSON.stringify(state)) as GameState);
  clone.isPaused = false;
  const hearts = clone.variantState?.hearts as { passExchangeUntilMs?: number | null } | undefined;
  if (hearts) hearts.passExchangeUntilMs = null;
  return JSON.stringify(clone);
}

function playLegal(game: SuecaGame | HeartsGame | SpadesGame | KingPtGame): boolean {
  const before = game.getCurrentState();
  const seat = before.currentPlayerIndex;
  const hand = before.players[seat]?.hand ?? [];
  for (let index = 0; index < hand.length; index += 1) {
    if (!game.canPlayCard(before, seat, index)) continue;
    if (game.playCard(before, seat, index)) return true;
  }
  return false;
}

function withRandomCount(work: () => void): number {
  let draws = 0;
  const original = Math.random;
  Math.random = () => {
    draws += 1;
    return original();
  };
  try {
    work();
    return draws;
  } finally {
    Math.random = original;
  }
}

async function inventory(gateway: ReturnType<typeof openMemoryPersistence>): Promise<Record<StoreName, unknown[]>> {
  return gateway.backend.run('readonly', async (tx) => {
    const rows = {} as Record<StoreName, unknown[]>;
    for (const name of STORE_NAMES) rows[name] = await tx.getAll(name);
    return rows;
  });
}

function withoutWriter(rows: Record<StoreName, unknown[]>): string {
  const copy = JSON.parse(JSON.stringify(rows)) as Record<StoreName, unknown[]>;
  copy.meta = [];
  return JSON.stringify(copy);
}

function scenario(id: string): RestoreScenario {
  const found = restoreScenarios().find((item) => item.id === id);
  if (!found) throw new Error(id);
  return found;
}

function blindNilBeforeDecision(): GameState {
  const deal = spadesBidSteps('spades-nil').find((step) => step.label === 'deal');
  if (!deal) throw new Error('spades nil deal');
  return deal.state;
}

function progress(modalityId: ModalityId, engine: SuecaGame | HeartsGame | SpadesGame | KingPtGame): void {
  const before = engine.getCurrentState();
  if (modalityId === 'hearts' && getHeartsState(before).waitingForPass) {
    const hearts = engine as HeartsGame;
    expect(hearts.confirmPass(0)).toBe(true);
    return;
  }
  if (
    (modalityId === 'spades-normal' || modalityId === 'spades-nil') &&
    getSpadesState(before).waitingForBids
  ) {
    const spades = getSpadesState(before);
    const seat = spades.currentBidderIndex;
    const game = engine as SpadesGame;
    if (isBlindNilDecisionPending(spades, seat)) game.declineBlindNil(seat);
    expect(game.submitBid(seat, spades.nilEnabled ? 0 : 1, spades.nilEnabled ? 'nil' : 'normal')).toBe(true);
    return;
  }
  if (modalityId === 'king-normal' || modalityId === 'king-synthetic') {
    const king = getKingPtState(before);
    const game = engine as KingPtGame;
    if (king.festaPhase === 'auction' && king.currentBidder != null) {
      game.submitAuctionBid(king.currentBidder, 'positive', 4);
      return;
    }
    if (king.festaPhase === 'negotiation_counter') {
      game.respondToHigherBid(false);
      return;
    }
    if (king.waitingForFestaSetup) {
      game.confirmFestaSetup();
      return;
    }
  }
  expect(playLegal(engine)).toBe(true);
}

afterEach(async () => {
  while (openCoordinators.length > 0) {
    const coordinator = openCoordinators.pop();
    if (coordinator) await coordinator.dispose();
  }
  vi.restoreAllMocks();
});

describe('recovery does not open a fresh match', () => {
  it('keeps the table hidden until the recovered snapshot is presented', () => {
    expect(
      recoveryTablePending({
        indexedResume: true,
        multiplayer: false,
        freshStart: false,
        presented: false
      })
    ).toBe(true);
    expect(
      recoveryTablePending({
        indexedResume: true,
        multiplayer: false,
        freshStart: false,
        presented: true
      })
    ).toBe(false);
    expect(
      recoveryTablePending({
        indexedResume: true,
        multiplayer: false,
        freshStart: true,
        presented: false
      })
    ).toBe(false);
    expect(
      recoveryTablePending({
        indexedResume: false,
        multiplayer: false,
        freshStart: false,
        presented: false
      })
    ).toBe(false);
    expect(
      recoveryTablePending({
        indexedResume: true,
        multiplayer: true,
        freshStart: false,
        presented: false
      })
    ).toBe(false);
  });

  it('restores every saved scenario without drawing random numbers', () => {
    const freshDeal = withRandomCount(() => {
      const dealt = new SuecaGame();
      dealt.initialize(['Ana', 'Bruno', 'Carla', 'Duarte'], {
        playDirection: 'right',
        aiDifficulty: 'medium',
        rulesPresetId: presetForModality('sueca')
      });
    });
    expect(freshDeal).toBeGreaterThan(0);
    for (const item of restoreScenarios()) {
      const engine = engineFor(item.modalityId);
      const draws = withRandomCount(() => {
        engine.restoreState(normalizeGameState(JSON.parse(JSON.stringify(item.state)) as GameState));
        engine.pauseGame(engine.getCurrentState());
      });
      expect(draws, item.id).toBe(0);
      expect(signature(engine.getCurrentState()), item.id).toBe(signature(item.state));
    }
    const pending = blindNilBeforeDecision();
    const spades = getSpadesState(pending);
    expect(isBlindNilDecisionPending(spades, spades.currentBidderIndex)).toBe(true);
    const nil = new SpadesGame();
    const draws = withRandomCount(() => {
      nil.restoreState(normalizeGameState(JSON.parse(JSON.stringify(pending)) as GameState));
      nil.pauseGame(nil.getCurrentState());
    });
    expect(draws).toBe(0);
    expect(isBlindNilDecisionPending(getSpadesState(nil.getCurrentState()), spades.currentBidderIndex)).toBe(true);
  });

  it('keeps the six modalities and the decision points, then moves only after resume', () => {
    const cases: Array<{ label: string; item: RestoreScenario | { modalityId: ModalityId; state: GameState } }> = [
      { label: 'sueca', item: scenario('R01') },
      { label: 'hearts', item: scenario('R07') },
      { label: 'spades-normal', item: scenario('R13') },
      { label: 'spades-nil', item: scenario('R11') },
      { label: 'king-normal', item: scenario('R17') },
      { label: 'king-synthetic', item: scenario('R25') },
      { label: 'hearts-pass', item: scenario('R05') },
      { label: 'spades-bid', item: scenario('R10') },
      { label: 'spades-blind-nil', item: { modalityId: 'spades-nil', state: blindNilBeforeDecision() } },
      { label: 'king-auction', item: scenario('R18') },
      { label: 'king-negotiation', item: scenario('R20') },
      { label: 'king-festa', item: scenario('R23') }
    ];
    for (const entry of cases) {
      const engine = engineFor(entry.item.modalityId);
      engine.restoreState(normalizeGameState(JSON.parse(JSON.stringify(entry.item.state)) as GameState));
      engine.pauseGame(engine.getCurrentState());
      const frozen = signature(engine.getCurrentState());
      expect(signature(engine.getCurrentState()), entry.label).toBe(frozen);
      engine.resumeGame(engine.getCurrentState());
      progress(entry.item.modalityId, engine);
      expect(signature(engine.getCurrentState()), entry.label).not.toBe(frozen);
    }
  });

  it('acquires the writer without rewriting the match, pins, history or statistics', async () => {
    const item = scenario('R01');
    const gateway = openMemoryPersistence({ databaseName: 'recovery-fresh-writes' });
    const openedBy = new MatchPersistenceCoordinator(gateway);
    openCoordinators.push(openedBy);
    const opened = await openedBy.openMatch({ config: configFor(item.modalityId), state: item.state });
    expect(opened.status).toBe('opened');
    if (opened.status !== 'opened') return;
    await openedBy.dispose();
    openCoordinators.pop();
    const before = await inventory(gateway);
    const storageWrites: string[] = [];
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key: string) => {
      storageWrites.push(String(key));
    });
    const intervals: number[] = [];
    const interval = vi.spyOn(window, 'setInterval').mockImplementation(((
      handler: TimerHandler,
      timeout?: number
    ) => {
      intervals.push(Number(timeout));
      return window.setTimeout(handler, timeout ?? 0) as unknown as number;
    }) as typeof window.setInterval);
    const resumed = new MatchPersistenceCoordinator(gateway);
    openCoordinators.push(resumed);
    const decision = await resumed.resumeActive('sueca');
    expect(decision.status).toBe('ready');
    if (decision.status !== 'ready') return;
    expect(decision.matchId).toBe(opened.matchId);
    expect(decision.revision).toBe(opened.revision);
    const after = await inventory(gateway);
    expect(withoutWriter(after)).toBe(withoutWriter(before));
    const writer = (after.meta as Array<{ id?: string }>).filter((row) => row.id === 'writer');
    const writerBefore = (before.meta as Array<{ id?: string }>).filter((row) => row.id === 'writer');
    expect(writer).toHaveLength(1);
    expect(writerBefore).toHaveLength(0);
    expect(storageWrites).toEqual([]);
    expect(intervals).toEqual([]);
    setItem.mockRestore();
    interval.mockRestore();
  });
});
