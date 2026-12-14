import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryBackend } from './backend';
import { PersistenceUnavailableError, StaleRevisionError } from './errors';
import { PersistenceGateway } from './gateway';
import { toJson } from './jsonValue';
import type { LegacyBundle } from './legacyMigration';
import {
  classifyPersistenceFailure,
  createSoloCoordinator,
  MatchPersistenceCoordinator,
  type SoloMatchConfig
} from './matchCoordinator';
import { MODALITY_IDS, presetForModality, variantForModality, type ModalityId } from './modality';
import {
  heartsPassSteps,
  kingPhase,
  kingRevealSteps,
  spadesBidSteps,
  suecaRegulatorySteps
} from './regulatoryDrive';
import { bindSoloLifecycle } from './soloLifecycle';
import { soloSessionAuthority } from './soloSessionAuthority';
import { openMemoryPersistence } from './index';
import { SuecaGame } from '../models/games/SuecaGame';
import { getHeartsState } from '../models/games/HeartsGame';
import { getKingPtState, isSyntheticAllNegatives } from '../models/games/KingPtGame';
import { getSpadesState } from '../models/games/SpadesGame';
import type { GameState } from '../types/game';
import { WRITER_STALE_MS } from './schema';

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

function pair(): { gateway: PersistenceGateway; coordinator: MatchPersistenceCoordinator } {
  const gateway = openMemoryPersistence();
  const coordinator = new MatchPersistenceCoordinator(gateway);
  openCoordinators.push(coordinator);
  return { gateway, coordinator };
}

afterEach(async () => {
  while (openCoordinators.length > 0) {
    const coordinator = openCoordinators.pop();
    if (coordinator) await coordinator.dispose();
  }
});

describe('solo autosave', () => {
  it('A01 a new match creates its identity in the first snapshot', async () => {
    const { gateway, coordinator } = pair();
    const opened = await coordinator.openMatch({
      config: configFor('sueca'),
      state: { dealt: true }
    });
    expect(opened.status).toBe('opened');
    if (opened.status !== 'opened') return;
    const match = await gateway.readMatch(opened.matchId);
    const active = await gateway.readActive('sueca');
    expect(match?.matchId).toBe(opened.matchId);
    expect(match?.revision).toBe(1);
    expect(active?.matchId).toBe(opened.matchId);
    expect(active?.revision).toBe(1);
    expect(active?.state).toEqual({ dealt: true });
    expect(active?.phaseTimer).toBeNull();
  });

  it('A02 A03 A04 A05 the deal, a human play, an AI-seat play and a trick are persisted', async () => {
    const steps = suecaRegulatorySteps(1);
    const { coordinator } = pair();
    const opened = await coordinator.openMatch({
      config: configFor('sueca'),
      state: steps[0].state
    });
    expect(opened.status).toBe('opened');
    const deal = steps.find((step) => step.label === 'deal');
    expect(deal).toBeTruthy();
    await coordinator.noteBoundary(deal!.state);
    const storedDeal = (await coordinator.readSnapshot()) as GameState;
    expect(storedDeal.players.every((player) => player.hand.length === 10)).toBe(true);
    expect(storedDeal.trumpSuit).toBeTruthy();

    for (const step of steps.slice(1)) {
      await coordinator.noteBoundary(step.state);
    }
    const human = steps.find((step) => step.label === 'play' && step.human);
    const aiSeat = steps.find((step) => step.label === 'play' && !step.human);
    const trick = steps.find((step) => step.label === 'trick');
    expect(human).toBeTruthy();
    expect(aiSeat).toBeTruthy();
    expect(trick).toBeTruthy();
    expect(await coordinator.readSnapshot()).toEqual(toJson(trick?.state));
    expect(coordinator.revision).toBeGreaterThan(1);
  });

  it('A06 a consolidated round is persisted', async () => {
    const steps = suecaRegulatorySteps(10);
    const round = [...steps].reverse().find((step) => step.label === 'round' || step.state.waitingForRoundEnd);
    expect(round).toBeTruthy();
    const { coordinator } = pair();
    await coordinator.openMatch({
      config: configFor('sueca'),
      state: steps[0].state
    });
    for (const step of steps.slice(1)) await coordinator.noteBoundary(step.state);
    expect(await coordinator.readSnapshot()).toEqual(toJson(steps[steps.length - 1].state));
    const saved = (await coordinator.readSnapshot()) as GameState;
    expect(saved.waitingForRoundEnd || saved.isGameOver).toBe(true);
  });

  it('A07 rapid boundaries stay ordered and are not collapsed', async () => {
    const { coordinator } = pair();
    await coordinator.openMatch({ config: configFor('hearts'), state: { n: 0 } });
    const pending = [1, 2, 3, 4, 5].map((n) => coordinator.noteBoundary({ n }));
    await Promise.all(pending);
    expect(coordinator.revision).toBe(6);
    expect(coordinator.acceptedWrites).toBe(6);
    expect(await coordinator.readSnapshot()).toEqual({ n: 5 });
    await coordinator.noteBoundary({ n: 5 });
    expect(coordinator.acceptedWrites).toBe(6);
  });

  it('A08 an older revision cannot replace the confirmed snapshot', async () => {
    const { gateway, coordinator } = pair();
    await coordinator.openMatch({ config: configFor('sueca'), state: { n: 1 } });
    await coordinator.noteBoundary({ n: 2 });
    await expect(
      gateway.commitActive({
        modalityId: 'sueca',
        expectedRevision: 1,
        state: { n: 1 }
      })
    ).rejects.toBeInstanceOf(StaleRevisionError);
    expect((await gateway.readActive('sueca'))?.revision).toBe(2);
    expect((await gateway.readActive('sueca'))?.state).toEqual({ n: 2 });
  });

  it('A09 a modality change does not receive the previous match', async () => {
    const { gateway, coordinator } = pair();
    const sueca = await coordinator.openMatch({
      config: configFor('sueca'),
      state: { game: 'sueca', n: 1 }
    });
    await coordinator.noteBoundary({ game: 'sueca', n: 2 });
    const hearts = await coordinator.openMatch({
      config: configFor('hearts'),
      state: { game: 'hearts', n: 1 }
    });
    expect(sueca.status).toBe('opened');
    expect(hearts.status).toBe('opened');
    expect((await gateway.readActive('sueca'))?.state).toEqual({ game: 'sueca', n: 2 });
    expect((await gateway.readActive('hearts'))?.state).toEqual({ game: 'hearts', n: 1 });
  });

  it('A10 six modalities stay independent', async () => {
    const { gateway, coordinator } = pair();
    const ids: string[] = [];
    for (const modalityId of MODALITY_IDS) {
      const opened = await coordinator.openMatch({
        config: configFor(modalityId),
        state: { modalityId }
      });
      expect(opened.status).toBe('opened');
      if (opened.status === 'opened') ids.push(opened.matchId);
    }
    expect(new Set(ids).size).toBe(6);
    for (const modalityId of MODALITY_IDS) {
      expect((await gateway.readActive(modalityId))?.state).toEqual({ modalityId });
    }
  });

  it('A11 replacement without confirmation is refused', async () => {
    const { gateway, coordinator } = pair();
    const first = await coordinator.openMatch({
      config: configFor('spades-normal'),
      state: { kept: true }
    });
    const second = await coordinator.openMatch({
      config: configFor('spades-normal'),
      state: { replaced: true }
    });
    expect(second.status).toBe('needs-confirmation');
    if (first.status !== 'opened') return;
    expect((await gateway.readActive('spades-normal'))?.matchId).toBe(first.matchId);
    expect((await gateway.readActive('spades-normal'))?.state).toEqual({ kept: true });
    expect(await gateway.readAbandon(first.matchId)).toBeUndefined();
  });

  it('A12 a confirmed replacement abandons the previous in-progress match', async () => {
    const { gateway, coordinator } = pair();
    const first = await coordinator.openMatch({
      config: configFor('king-normal'),
      state: { old: true }
    });
    const second = await coordinator.openMatch({
      config: configFor('king-normal'),
      state: { fresh: true },
      confirmReplace: true
    });
    expect(first.status).toBe('opened');
    expect(second.status).toBe('opened');
    if (first.status !== 'opened' || second.status !== 'opened') return;
    expect(second.matchId).not.toBe(first.matchId);
    expect((await gateway.readAbandon(first.matchId))?.reason).toBe('new-match');
    expect((await gateway.readStatistics())?.byModality['king-normal']).toEqual({
      completed: 0,
      wins: 0,
      abandoned: 1
    });
    expect((await gateway.readActive('king-normal'))?.matchId).toBe(second.matchId);
  });

  it('A13 a voluntary flush waits for the consolidated snapshot', async () => {
    const { coordinator } = pair();
    await coordinator.openMatch({ config: configFor('sueca'), state: { n: 1 } });
    await coordinator.noteBoundary({ n: 2, left: true });
    expect(await coordinator.readSnapshot()).toEqual({ n: 2, left: true });
  });

  it('A14 the King score sheet leaves through the same flush path', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/GameBoard.tsx'), 'utf8');
    const start = source.indexOf('onConclude={() =>');
    const conclude = source.slice(start, start + 280);
    expect(conclude).toContain('handleLeaveScreen()');
    expect(conclude).not.toContain('onExit()');
  });

  it('A15 visibility and pagehide flush without waiting for the write', () => {
    let flushes = 0;
    let backs = 0;
    let visibility: DocumentVisibilityState = 'visible';
    const descriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility
    });
    const unbind = bindSoloLifecycle({
      onFlush: () => {
        flushes += 1;
      },
      onBack: () => {
        backs += 1;
      }
    });
    expect(typeof unbind).toBe('function');
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
    expect(flushes).toBe(2);
    expect(backs).toBe(0);
    unbind();
    window.dispatchEvent(new Event('pagehide'));
    expect(flushes).toBe(2);
    if (descriptor) Object.defineProperty(document, 'visibilityState', descriptor);
  });

  it('A16 A17 A18 a failed transaction pauses, keeps the snapshot, and retry does not replay a move', async () => {
    const { gateway, coordinator } = pair();
    const kinds: Array<string | null> = [];
    coordinator.setListener((kind) => kinds.push(kind));
    await coordinator.openMatch({ config: configFor('hearts'), state: { n: 1 } });
    const backend = gateway.backend as MemoryBackend;
    backend.failAfterPuts = 0;
    await coordinator.noteBoundary({ n: 2 });
    expect(coordinator.failure).toBe('aborted');
    expect(coordinator.revision).toBe(1);
    expect(kinds).toContain('aborted');
    await coordinator.noteBoundary({ n: 9 });
    expect(coordinator.revision).toBe(1);
    expect((await gateway.readActive('hearts'))?.state).toEqual({ n: 1 });
    backend.failAfterPuts = null;
    const retried = await coordinator.retry();
    expect(retried).toBe(true);
    expect(coordinator.revision).toBe(2);
    expect(await coordinator.readSnapshot()).toEqual({ n: 2 });
    expect(kinds.at(-1)).toBeNull();

    backend.injectedWriteError = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    backend.failAfterPuts = 0;
    await coordinator.noteBoundary({ n: 3 });
    expect(coordinator.failure).toBe('quota');
    expect(coordinator.revision).toBe(2);
    expect(classifyPersistenceFailure(new PersistenceUnavailableError('down'))).toBe('unavailable');
  });

  it('A19 losing the writer stops further saves and rejects retry', async () => {
    const backend = new MemoryBackend('fence');
    let now = 20_000;
    const firstGateway = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const secondGateway = new PersistenceGateway(backend, 'writer-b', () => now, false);
    const first = new MatchPersistenceCoordinator(firstGateway);
    const second = new MatchPersistenceCoordinator(secondGateway);
    openCoordinators.push(first, second);
    const opened = await first.openMatch({
      config: configFor('sueca'),
      state: { n: 1 }
    });
    expect(opened.status).toBe('opened');
    now += WRITER_STALE_MS + 1;
    const taken = await second.openMatch({
      config: configFor('hearts'),
      state: { other: true }
    });
    expect(taken.status).toBe('opened');
    await first.noteBoundary({ n: 2 });
    expect(first.failure).toBe('writer-lost');
    expect((await firstGateway.readActive('sueca'))?.revision).toBe(1);
    expect((await firstGateway.readActive('sueca'))?.state).toEqual({ n: 1 });
    expect(await first.retry()).toBe(false);
    expect((await firstGateway.readActive('sueca'))?.revision).toBe(1);
  });

  it('A20 a callback from a replaced match cannot commit', async () => {
    const { gateway, coordinator } = pair();
    await coordinator.openMatch({ config: configFor('spades-nil'), state: { n: 1 } });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    coordinator.commitWait = () => gate;
    const late = coordinator.noteBoundary({ n: 2 });
    const ending = coordinator.dispose();
    release();
    await ending;
    await late;
    expect((await gateway.readActive('spades-nil'))?.revision).toBe(1);
    expect((await gateway.readActive('spades-nil'))?.state).toEqual({ n: 1 });
  });

  it('A21 fixtures use a private memory store and do not open the product database', async () => {
    expect(
      soloSessionAuthority({
        multiplayer: false,
        fixtureIsolated: true,
        legacyResume: false,
        indexedDbPresent: true
      })
    ).toBe('fixture-memory');
    expect(
      soloSessionAuthority({
        multiplayer: true,
        fixtureIsolated: false,
        legacyResume: false,
        indexedDbPresent: true
      })
    ).toBe('multiplayer-off');
    expect(
      soloSessionAuthority({
        multiplayer: false,
        fixtureIsolated: false,
        legacyResume: true,
        indexedDbPresent: true
      })
    ).toBe('legacy-local');
    const isolated = await createSoloCoordinator(true);
    openCoordinators.push(isolated);
    expect(isolated.gateway.backend.kind).toBe('memory');
    expect(isolated.gateway.backend.databaseName).toBe('suecaoPersistence-isolated');
    expect(isolated.gateway.isolated).toBe(true);
    const opened = await isolated.openMatch({
      config: configFor('king-synthetic'),
      state: { fixture: true }
    });
    expect(opened.status).toBe('opened');
    const product = openMemoryPersistence({ databaseName: 'suecaoPersistence' });
    expect(await product.readActive('king-synthetic')).toBeUndefined();
    if (typeof indexedDB === 'undefined') {
      await expect(createSoloCoordinator(false)).rejects.toBeInstanceOf(PersistenceUnavailableError);
    }
  });

  it('A22 game over does not write a second result or reopen the terminal snapshot', async () => {
    const steps = suecaRegulatorySteps(1);
    const { gateway, coordinator } = pair();
    const opened = await coordinator.openMatch({
      config: configFor('sueca'),
      state: steps[0].state
    });
    if (opened.status !== 'opened') throw new Error('match did not open');
    const terminal = { ...toJson(steps[0].state), isGameOver: true };
    await coordinator.noteBoundary(terminal);
    expect(await gateway.readCompletion(opened.matchId)).toBeUndefined();
    expect(await gateway.readAbandon(opened.matchId)).toBeUndefined();
    expect(await gateway.readStatistics()).toBeUndefined();
    expect((await gateway.readActive('sueca'))?.matchId).toBe(opened.matchId);
    const blocked = await coordinator.openMatch({
      config: configFor('sueca'),
      state: { fresh: true }
    });
    expect(blocked.status).toBe('terminal-held');
    expect((await gateway.readActive('sueca'))?.matchId).toBe(opened.matchId);
    const replaced = await coordinator.openMatch({
      config: configFor('sueca'),
      state: { fresh: true },
      confirmReplace: true
    });
    expect(replaced.status).toBe('terminal-held');
    expect(await gateway.readCompletion(opened.matchId)).toBeUndefined();
    expect(await gateway.readAbandon(opened.matchId)).toBeUndefined();
    expect(await gateway.readStatistics()).toBeUndefined();
    expect((await gateway.readMatch(opened.matchId))?.lifecycleStatus).toBe('active');
    expect((await gateway.readActive('sueca'))?.state).toEqual(terminal);
    const source = readFileSync(join(process.cwd(), 'src/components/GameBoard.tsx'), 'utf8');
    expect(source.includes('completeMatch')).toBe(false);
    expect(source.includes('abandonMatch')).toBe(false);
  });

  it('A23 legacy sessions, pins and preferences stay untouched', async () => {
    const keys = {
      'sueca-saved-sessions-v1': '{"sessions":"keep"}',
      'sueca-pinned-sessions-v1': '{"pins":"keep"}',
      'sueca-local-stats': '{"gamesPlayed":160}',
      'sueca-last-config': '{"prefs":"keep"}',
      'sueca-finished-games-v1': '{"finished":"keep"}'
    };
    for (const [key, value] of Object.entries(keys)) localStorage.setItem(key, value);
    const { gateway, coordinator } = pair();
    await coordinator.openMatch({
      config: configFor('hearts'),
      state: { n: 1 }
    });
    await coordinator.noteBoundary({ n: 2 });
    await coordinator.pin();
    for (const [key, value] of Object.entries(keys)) {
      expect(localStorage.getItem(key)).toBe(value);
    }
    const names = ['Ana', 'Bruno', 'Carla', 'Duarte'];
    const pinState = { score: { team1: 10, team2: 0 }, cards: ['KH'] };
    const bundle: LegacyBundle = {
      sessions: {
        sueca: {
          config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal', playerNames: names },
          state: { score: { team1: 10, team2: 0 }, cards: ['AS'] },
          savedAt: 1
        }
      },
      pins: {
        sueca: {
          config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal', playerNames: names },
          state: pinState,
          savedAt: 2,
          pinnedAt: 2
        }
      },
      stats: { gamesPlayed: 160 },
      history: [{ id: 'legacy' }],
      preferences: { sound: true }
    };
    const ambiguous = openMemoryPersistence();
    await ambiguous.acquireWriter();
    const report = await ambiguous.migrate(bundle);
    const pinId = report.conflicts[0]?.keptMatchId ?? '';
    const ambiguousCoordinator = new MatchPersistenceCoordinator(ambiguous);
    openCoordinators.push(ambiguousCoordinator);
    expect(await ambiguousCoordinator.blocksPlay(pinId)).toBe(true);
    const refused = await ambiguousCoordinator.openMatch({
      config: configFor('sueca'),
      state: { next: true }
    });
    expect(refused.status).toBe('needs-confirmation');
    expect(await ambiguousCoordinator.pin()).toBe('idle');
    expect((await ambiguous.readPin('sueca'))?.state).toEqual(pinState);
  });

  it('A24 an integrated match does not also write the legacy session', () => {
    const board = readFileSync(join(process.cwd(), 'src/components/GameBoard.tsx'), 'utf8');
    const coordinatorSource = readFileSync(join(process.cwd(), 'src/persistence/matchCoordinator.ts'), 'utf8');
    const leave = board.slice(board.indexOf('const handleLeaveScreen'), board.indexOf('const restartFreshGame'));
    const restart = board.slice(board.indexOf('const restartFreshGame'), board.indexOf('const handleNewGame'));
    const pin = board.slice(board.indexOf('const confirmPinGame'), board.indexOf('const tableModel'));
    expect(leave.indexOf('devFixtureBlocksUserDataWrites')).toBeLessThan(leave.indexOf('saveGameSession'));
    expect(leave.indexOf('indexedDbAuthorityRef')).toBeLessThan(leave.indexOf('saveGameSession'));
    expect(leave).toContain('noteBoundary');
    expect(restart.indexOf('devFixtureBlocksUserDataWrites')).toBeLessThan(restart.indexOf('clearGameSession'));
    expect(pin.indexOf('devFixtureBlocksUserDataWrites')).toBeLessThan(pin.indexOf('pinGameSession'));
    expect(pin).toContain('coordinatorRef.current.pin(');
    expect(coordinatorSource.includes('localStorage')).toBe(false);
    expect(coordinatorSource.includes('saveGameSession')).toBe(false);
  });

  it('recovered snapshots are readable by the engine without an AI tick', async () => {
    const steps = suecaRegulatorySteps(1);
    const { coordinator } = pair();
    await coordinator.openMatch({
      config: configFor('sueca'),
      state: steps[0].state
    });
    for (const step of steps.slice(1)) await coordinator.noteBoundary(step.state);
    const saved = (await coordinator.readSnapshot()) as GameState;
    const spy = vi.spyOn(SuecaGame.prototype, 'chooseAICard');
    const restored = new SuecaGame();
    restored.restoreState(saved);
    expect(toJson(restored.getCurrentState().currentTrick)).toEqual(toJson(saved.currentTrick));
    expect(restored.getCurrentState().currentPlayerIndex).toBe(saved.currentPlayerIndex);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('persists Hearts pass selection and the consolidated exchange', async () => {
    const steps = heartsPassSteps();
    const selected = steps.find((step) => step.label === 'pass-selection');
    const confirmed = steps.find((step) => step.label === 'pass-confirmed');
    expect(selected).toBeTruthy();
    expect(confirmed).toBeTruthy();
    expect(getHeartsState(selected!.state).humanPassIndices).toEqual([0, 1, 2]);
    expect(getHeartsState(confirmed!.state).waitingForPass).toBe(false);
    const { coordinator } = pair();
    await coordinator.openMatch({
      config: configFor('hearts'),
      state: steps[0].state
    });
    for (const step of steps.slice(1)) await coordinator.noteBoundary(step.state);
    expect(getHeartsState((await coordinator.readSnapshot()) as GameState).waitingForPass).toBe(false);
  });

  it('persists Spades bids, including Nil and Blind Nil', async () => {
    const normal = spadesBidSteps('spades-normal');
    const nil = spadesBidSteps('spades-nil');
    expect(normal.some((step) => step.label === 'bid')).toBe(true);
    const nilTypes = nil
      .filter((step) => step.label === 'bid')
      .map((step) => getSpadesState(step.state).playerBidTypes);
    expect(nilTypes.some((types) => types.includes('blindNil'))).toBe(true);
    expect(nilTypes.some((types) => types.includes('nil'))).toBe(true);
    const { coordinator } = pair();
    await coordinator.openMatch({
      config: configFor('spades-nil'),
      state: nil[0].state
    });
    for (const step of nil.slice(1)) await coordinator.noteBoundary(step.state);
    const stored = getSpadesState((await coordinator.readSnapshot()) as GameState);
    expect(stored.playerBidTypes).toContain('blindNil');
    expect(stored.playerBidTypes).toContain('nil');
  });

  it('persists King reveal, the negative phase, and the synthetic combined round', async () => {
    const normal = kingRevealSteps('king-normal');
    const synthetic = kingRevealSteps('king-synthetic');
    expect(kingPhase(normal[0].state)).toBe('koh_reveal');
    expect(kingPhase(normal[normal.length - 1].state)).toBe('negative');
    expect(isSyntheticAllNegatives(getKingPtState(synthetic[synthetic.length - 1].state))).toBe(true);
    const { gateway, coordinator } = pair();
    await coordinator.openMatch({
      config: configFor('king-normal'),
      state: normal[0].state
    });
    for (const step of normal.slice(1)) await coordinator.noteBoundary(step.state);
    await coordinator.openMatch({
      config: configFor('king-synthetic'),
      state: synthetic[synthetic.length - 1].state
    });
    expect(kingPhase((await gateway.readActive('king-normal'))?.state as GameState)).toBe('negative');
    expect(
      isSyntheticAllNegatives(getKingPtState((await gateway.readActive('king-synthetic'))?.state as GameState))
    ).toBe(true);
  });
});
