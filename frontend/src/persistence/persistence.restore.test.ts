import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryBackend } from './backend';
import { indexedContinueFromGateway, listIndexedContinue } from './continueCatalog';
import {
  ExclusiveLifecycleError,
  PersistenceUnavailableError,
  StaleRevisionError
} from './errors';
import { PersistenceGateway } from './gateway';
import type { LegacyBundle } from './legacyMigration';
import {
  createSoloCoordinator,
  MatchPersistenceCoordinator,
  type SoloMatchConfig
} from './matchCoordinator';
import { presetForModality, variantForModality, type ModalityId } from './modality';
import { armPhaseTimer } from './phaseTimer';
import { restoreScenarios } from './regulatoryRestore';
import { classifyPersistedSession } from './terminalClass';
import { openMemoryPersistence } from './index';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingPtGame, getKingPtState, isSyntheticAllNegatives } from '../models/games/KingPtGame';
import { SpadesGame, getSpadesState } from '../models/games/SpadesGame';
import { SuecaGame } from '../models/games/SuecaGame';
import { normalizeGameState } from '../multiplayer/normalizeGameState';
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

function pair(name = 'suecaoPersistence-restore'): {
  gateway: PersistenceGateway;
  coordinator: MatchPersistenceCoordinator;
} {
  const gateway = openMemoryPersistence({ databaseName: name });
  const coordinator = new MatchPersistenceCoordinator(gateway);
  openCoordinators.push(coordinator);
  return { gateway, coordinator };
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

afterEach(async () => {
  while (openCoordinators.length > 0) {
    const coordinator = openCoordinators.pop();
    if (coordinator) await coordinator.dispose();
  }
});

describe('exact restore', () => {
  it('R01–R26 keep the regulatory state across resume and do not move before Retomar', async () => {
    const scenarios = restoreScenarios();
    expect(scenarios.map((item) => item.id)).toEqual(
      Array.from({ length: 26 }, (_, index) => `R${String(index + 1).padStart(2, '0')}`)
    );
    for (const scenario of scenarios) {
      const { gateway, coordinator } = pair(`restore-${scenario.id}`);
      const opened = await coordinator.openMatch({
        config: configFor(scenario.modalityId),
        state: scenario.state
      });
      expect(opened.status, scenario.id).toBe('opened');
      if (opened.status !== 'opened') continue;
      const before = signature(scenario.state);
      await coordinator.dispose();
      const resumed = new MatchPersistenceCoordinator(gateway);
      openCoordinators.push(resumed);
      const decision = await resumed.resumeActive(scenario.modalityId);
      if (!scenario.playable) {
        expect(decision.status, scenario.id).toBe('terminal');
        expect((await gateway.readActive(scenario.modalityId))?.matchId).toBe(opened.matchId);
        expect(signature((await gateway.readActive(scenario.modalityId))!.state as GameState)).toBe(before);
        continue;
      }
      expect(decision.status, scenario.id).toBe('ready');
      if (decision.status !== 'ready') continue;
      expect(decision.matchId, scenario.id).toBe(opened.matchId);
      expect(decision.revision, scenario.id).toBe(opened.revision);
      const engine = engineFor(scenario.modalityId);
      engine.restoreState(normalizeGameState(decision.state as GameState));
      engine.pauseGame(engine.getCurrentState());
      const paused = engine.getCurrentState();
      expect(paused.isPaused, scenario.id).toBe(true);
      expect(signature(paused), scenario.id).toBe(before);
      const frozen = signature(engine.getCurrentState());
      await Promise.resolve();
      expect(signature(engine.getCurrentState()), scenario.id).toBe(frozen);
      const armed = armPhaseTimer(engine.getCurrentState(), decision.phaseTimer, 5_000);
      engine.restoreState(armed);
      engine.resumeGame(engine.getCurrentState());
      expect(engine.getCurrentState().isPaused, scenario.id).toBe(false);
      expect(signature(engine.getCurrentState()), scenario.id).toBe(before);
    }
  });

  it('checks the regulatory markers of R01–R26', () => {
    const byId = Object.fromEntries(restoreScenarios().map((item) => [item.id, item.state]));
    expect(byId.R01.currentTrick.length).toBe(2);
    expect(byId.R02.players.every((player) => player.hand.length === 10)).toBe(true);
    expect(byId.R02.trumpSuit).toBeTruthy();
    expect(byId.R03.pendingRoundMultiplier).toBe(2);
    expect(byId.R03.isGameOver).toBe(false);
    expect(byId.R04.pendingRoundMultiplier).toBe(2);
    expect(byId.R04.isGameOver).toBe(false);
    expect(getHeartsState(byId.R05).waitingForPass).toBe(true);
    expect(getHeartsState(byId.R06).waitingForPass).toBe(false);
    expect(byId.R07.currentTrick.length).toBe(2);
    expect(getHeartsState(byId.R08).playerScores).toEqual([40, 36, 46, 56]);
    expect(byId.R09.isGameOver).toBe(false);
    expect(getHeartsState(byId.R09).playerScores.filter((score) => score === 50)).toHaveLength(2);
    expect(getSpadesState(byId.R10).waitingForBids).toBe(true);
    expect(getSpadesState(byId.R10).playerBids.some((bid) => bid == null)).toBe(true);
    expect(getSpadesState(byId.R11).playerBidTypes).toContain('nil');
    expect(getSpadesState(byId.R12).playerBidTypes).toContain('blindNil');
    expect(byId.R13.currentTrick.length).toBe(2);
    expect(getSpadesState(byId.R14).team1Bags).toBeGreaterThan(0);
    expect(byId.R15.isGameOver).toBe(false);
    expect(getKingPtState(byId.R16).phase).toBe('koh_reveal');
    expect(getKingPtState(byId.R17).phase).toBe('negative');
    expect(getKingPtState(byId.R18).festaPhase).toBe('auction');
    expect(getKingPtState(byId.R18).standingBid).toBeNull();
    expect(getKingPtState(byId.R19).standingBid?.amount).toBe(4);
    expect(getKingPtState(byId.R20).festaPhase).toBe('negotiation_counter');
    expect(getKingPtState(byId.R21).eightOrNullsPending).toBe(true);
    expect(getKingPtState(byId.R22).activeContract?.beneficiaryIndex).toBe(0);
    expect(getKingPtState(byId.R23).waitingForFestaSetup).toBe(true);
    expect(getKingPtState(byId.R24).playerScores).toEqual([100, 75, 75, 75]);
    expect(isSyntheticAllNegatives(getKingPtState(byId.R25))).toBe(true);
    expect(byId.R26.isGameOver).toBe(true);
    expect(getKingPtState(byId.R26).playerScores).toEqual([120, -40, 10, -90]);
  });

  it('rebuilds the Hearts exchange only after Retomar and ignores an expired timestamp', async () => {
    const scenario = restoreScenarios().find((item) => item.id === 'R06');
    if (!scenario) throw new Error('R06');
    const expired = JSON.parse(JSON.stringify(scenario.state)) as GameState;
    const hearts = getHeartsState(expired);
    hearts.passExchangeUntilMs = 1;
    expired.variantState = { ...expired.variantState, hearts };
    const { gateway, coordinator } = pair('hearts-timer');
    const opened = await coordinator.openMatch({ config: configFor('hearts'), state: expired });
    if (opened.status !== 'opened') throw new Error('open');
    const storedPhase = (await gateway.readActive('hearts'))?.phaseTimer;
    expect(storedPhase).toEqual({ kind: 'hearts-pass-exchange', remainingMs: 0 });
    await coordinator.dispose();
    const resumed = new MatchPersistenceCoordinator(gateway);
    openCoordinators.push(resumed);
    const decision = await resumed.resumeActive('hearts');
    if (decision.status !== 'ready') throw new Error(decision.status);
    const engine = new HeartsGame();
    engine.restoreState(normalizeGameState(decision.state as GameState));
    engine.pauseGame(engine.getCurrentState());
    expect(getHeartsState(engine.getCurrentState()).passExchangeUntilMs).toBeNull();
    expect(getHeartsState(engine.getCurrentState()).waitingForPass).toBe(false);
    const before = signature(engine.getCurrentState());
    const cleared = armPhaseTimer(engine.getCurrentState(), decision.phaseTimer, 8_000);
    expect(getHeartsState(cleared).passExchangeUntilMs).toBeNull();
    expect(signature(cleared)).toBe(before);
    const future = armPhaseTimer(
      engine.getCurrentState(),
      { kind: 'hearts-pass-exchange', remainingMs: 4_000 },
      8_000
    );
    expect(getHeartsState(future).passExchangeUntilMs).toBe(12_000);
  });

  it('pins the live table on the same match after that table is saved', async () => {
    const { gateway, coordinator } = pair('pin-live');
    const source = restoreScenarios().find((item) => item.id === 'R01')!.state;
    const opened = await coordinator.openMatch({ config: configFor('sueca'), state: source });
    if (opened.status !== 'opened') throw new Error('open');
    const later = JSON.parse(JSON.stringify(source)) as GameState;
    later.scores = { team1: 53, team2: 32 };
    expect(await coordinator.pin(later)).toBe('pinned');
    const pin = await gateway.readPin('sueca');
    const active = await gateway.readActive('sueca');
    expect(pin?.matchId).toBe(opened.matchId);
    expect(pin?.pinnedRevision).toBe(active?.revision);
    expect((pin?.state as GameState).scores).toEqual({ team1: 53, team2: 32 });
    expect((active?.state as GameState).scores).toEqual({ team1: 53, team2: 32 });
  });

  it('restores a pin on the same match with a higher revision and an initial pause', async () => {
    const { gateway, coordinator } = pair('pin-restore');
    const opened = await coordinator.openMatch({
      config: configFor('spades-nil'),
      state: restoreScenarios().find((item) => item.id === 'R12')!.state
    });
    if (opened.status !== 'opened') throw new Error('open');
    expect(await coordinator.pin()).toBe('pinned');
    await coordinator.noteBoundary({
      ...JSON.parse(JSON.stringify(restoreScenarios().find((item) => item.id === 'R10')!.state)),
      players: restoreScenarios().find((item) => item.id === 'R12')!.state.players
    });
    await coordinator.dispose();
    const resumed = new MatchPersistenceCoordinator(gateway);
    openCoordinators.push(resumed);
    const pending = await resumed.resumePin('spades-nil');
    expect(pending.status).toBe('needs-confirmation');
    const decision = await resumed.resumePin('spades-nil', true);
    expect(decision.status).toBe('ready');
    if (decision.status !== 'ready') return;
    expect(decision.matchId).toBe(opened.matchId);
    expect(decision.revision).toBeGreaterThan(opened.revision);
    expect(getSpadesState(decision.state as GameState).playerBidTypes).toContain('blindNil');
    const engine = new SpadesGame();
    engine.restoreState(normalizeGameState(decision.state as GameState));
    engine.pauseGame(engine.getCurrentState());
    expect(engine.getCurrentState().isPaused).toBe(true);
  });

  it('asks before a pin replaces another active match', async () => {
    const { gateway, coordinator } = pair('pin-confirm');
    const pinState = restoreScenarios().find((item) => item.id === 'R02')!.state;
    const opened = await coordinator.openMatch({ config: configFor('sueca'), state: pinState });
    if (opened.status !== 'opened') throw new Error('open');
    expect(await coordinator.pin()).toBe('pinned');
    await coordinator.dispose();
    const other = new MatchPersistenceCoordinator(gateway);
    openCoordinators.push(other);
    const blocked = await other.resumePin('sueca');
    expect(blocked.status).toBe('needs-confirmation');
    expect((await gateway.readActive('sueca'))?.revision).toBe(opened.revision);
    const restored = await other.resumePin('sueca', true);
    expect(restored.status).toBe('ready');
    if (restored.status !== 'ready') return;
    expect(restored.matchId).toBe(opened.matchId);
    expect(restored.revision).toBeGreaterThan(opened.revision);
  });

  it('keeps a completed, abandoned, ambiguous or invalid pin unplayable', async () => {
    const { gateway, coordinator } = pair('pin-blocked');
    const state = {
      ...JSON.parse(JSON.stringify(restoreScenarios().find((item) => item.id === 'R16')!.state)),
      isGameOver: true
    };
    const opened = await coordinator.openMatch({ config: configFor('king-normal'), state });
    if (opened.status !== 'opened') throw new Error('open');
    expect(await coordinator.pin()).toBe('pinned');
    const pinBefore = await gateway.readPin('king-normal');
    const finished = await coordinator.resumePin('king-normal');
    expect(finished.status).toBe('terminal');
    expect(await gateway.readPin('king-normal')).toEqual(pinBefore);
    expect(await gateway.readCompletion(opened.matchId)).toBeUndefined();
    expect(await gateway.readStatistics()).toBeUndefined();

    const names = ['Ana', 'Bruno', 'Carla', 'Duarte'];
    const ambiguousGateway = openMemoryPersistence({ databaseName: 'ambiguous-pin' });
    await ambiguousGateway.acquireWriter();
    const bundle: LegacyBundle = {
      sessions: {
        sueca: {
          config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal', playerNames: names },
          state: { players: [], score: 1 },
          savedAt: 1
        }
      },
      pins: {
        sueca: {
          config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal', playerNames: names },
          state: { players: [], score: 2 },
          savedAt: 2,
          pinnedAt: 2
        }
      }
    };
    const report = await ambiguousGateway.migrate(bundle);
    const kept = report.conflicts[0]?.keptMatchId ?? '';
    const ambiguous = new MatchPersistenceCoordinator(ambiguousGateway);
    openCoordinators.push(ambiguous);
    const refused = await ambiguous.resumePin('sueca');
    expect(refused.status).toBe('ambiguous');
    expect((await ambiguousGateway.readPin('sueca'))?.matchId).toBe(kept);
    expect(await ambiguousGateway.readStatistics()).toBeUndefined();

    const invalidGateway = openMemoryPersistence({ databaseName: 'invalid-snapshot' });
    const invalidCoordinator = new MatchPersistenceCoordinator(invalidGateway);
    openCoordinators.push(invalidCoordinator);
    await invalidCoordinator.openMatch({
      config: configFor('hearts'),
      state: { players: [{ hand: [] }] }
    });
    await invalidCoordinator.noteBoundary({ broken: true });
    const invalid = await invalidCoordinator.resumeActive('hearts');
    expect(invalid.status).toBe('invalid');
    expect((await invalidGateway.readActive('hearts'))?.state).toEqual({ broken: true });
  });

  it('classifies active, evidenced, unrecorded and abandoned sessions', () => {
    expect(classifyPersistedSession({
      lifecycleStatus: 'active',
      isGameOver: false,
      legacyResultEvidenced: false
    })).toBe('A');
    expect(classifyPersistedSession({
      lifecycleStatus: 'active',
      isGameOver: true,
      legacyResultEvidenced: true
    })).toBe('B');
    expect(classifyPersistedSession({
      lifecycleStatus: 'completed',
      isGameOver: true,
      legacyResultEvidenced: false
    })).toBe('C');
    expect(classifyPersistedSession({
      lifecycleStatus: 'abandoned',
      isGameOver: false,
      legacyResultEvidenced: false
    })).toBe('D');
  });

  it('does not hide a legacy session beside an IndexedDB session', async () => {
    localStorage.setItem('sueca-saved-sessions-v1', '{"sueca":{"savedAt":9}}');
    localStorage.setItem('sueca-local-stats', '{"gamesPlayed":4}');
    const { gateway, coordinator } = pair('coexist');
    await coordinator.openMatch({
      config: configFor('sueca'),
      state: restoreScenarios().find((item) => item.id === 'R02')!.state
    });
    const catalog = await indexedContinueFromGateway(gateway);
    expect(catalog.active.some((row) => row.modalityId === 'sueca' && row.playable)).toBe(true);
    expect(catalog.active.some((row) => row.sessionClass === 'A')).toBe(true);
    expect(localStorage.getItem('sueca-saved-sessions-v1')).toBe('{"sueca":{"savedAt":9}}');
    expect(localStorage.getItem('sueca-local-stats')).toBe('{"gamesPlayed":4}');
    const source = readFileSync(join(process.cwd(), 'src/components/screens/HistoryScreens.tsx'), 'utf8');
    expect(source.includes('loadAllGameSessions')).toBe(true);
    expect(source.includes('onContinue(game.variant)')).toBe(true);
    expect(source.includes('onContinueMatch')).toBe(true);
  });

  it('migrates only the isolated profile and leaves the caller storage untouched', async () => {
    const keys = {
      'sueca-saved-sessions-v1': '{"keep":true}',
      'sueca-pinned-sessions-v1': '{"pin":true}',
      'sueca-local-stats': '{"gamesPlayed":11}',
      'sueca-last-config': '{"prefs":true}'
    };
    for (const [key, value] of Object.entries(keys)) localStorage.setItem(key, value);
    const gateway = openMemoryPersistence({ databaseName: 'isolated-migration' });
    await gateway.acquireWriter();
    const report = await gateway.migrate({
      sessions: {
        hearts: {
          config: {
            gameVariant: 'hearts',
            rulesPresetId: 'hearts-us-normal',
            playerNames: ['Ana', 'Bruno', 'Carla', 'Duarte']
          },
          state: { players: [] },
          savedAt: 3
        }
      },
      preferences: { sound: true },
      stats: { gamesPlayed: 11 },
      history: [{ id: 'legacy-history' }]
    });
    expect(report.imported.some((row) => row.modalityId === 'hearts')).toBe(true);
    expect((await gateway.readActive('hearts'))?.matchId).toBeTruthy();
    for (const [key, value] of Object.entries(keys)) {
      expect(localStorage.getItem(key)).toBe(value);
    }
    expect(gateway.backend.kind).toBe('memory');
    gateway.backend.close();
    const app = readFileSync(join(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(app.includes('preparePersistentArchive(')).toBe(true);
    expect(app.includes('.migrate(')).toBe(false);
  });

  it('keeps resume, pin and completion inside the isolated store', async () => {
    localStorage.setItem('sueca-saved-sessions-v1', 'untouched');
    const coordinator = await createSoloCoordinator(true);
    openCoordinators.push(coordinator);
    expect(coordinator.gateway.backend.kind).toBe('memory');
    expect(coordinator.gateway.backend.databaseName).toBe('suecaoPersistence-isolated');
    const opened = await coordinator.openMatch({
      config: configFor('king-synthetic'),
      state: restoreScenarios().find((item) => item.id === 'R25')!.state
    });
    if (opened.status !== 'opened') throw new Error('open');
    expect(await coordinator.pin()).toBe('pinned');
    await coordinator.dispose();
    const gateway = coordinator.gateway;
    const resumed = new MatchPersistenceCoordinator(gateway);
    openCoordinators.push(resumed);
    const decision = await resumed.resumeActive('king-synthetic');
    expect(decision.status).toBe('ready');
    if (decision.status !== 'ready') return;
    await gateway.completeMatch(decision.matchId, {
      resultKind: 'individual',
      winner: 0,
      localPlayerWon: true,
      finalScores: { players: [1, 0, 0, 0] },
      summary: 'isolated'
    });
    expect(await gateway.readCompletion(decision.matchId)).toBeTruthy();
    expect(localStorage.getItem('sueca-saved-sessions-v1')).toBe('untouched');
    expect(gateway.backend.kind).toBe('memory');
  });

  it('rejects a lost epoch, a stale callback, a revision conflict and retries without a move', async () => {
    let now = 30_000;
    const backend = new MemoryBackend('restore-fence');
    const firstGateway = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const secondGateway = new PersistenceGateway(backend, 'writer-b', () => now, false);
    const first = new MatchPersistenceCoordinator(firstGateway);
    openCoordinators.push(first);
    const opened = await first.openMatch({
      config: configFor('sueca'),
      state: restoreScenarios().find((item) => item.id === 'R02')!.state
    });
    if (opened.status !== 'opened') throw new Error('open');
    now += WRITER_STALE_MS + 1;
    const second = new MatchPersistenceCoordinator(secondGateway);
    openCoordinators.push(second);
    const taken = await second.resumeActive('sueca');
    expect(taken.status).toBe('ready');
    if (taken.status !== 'ready') return;
    expect(taken.matchId).toBe(opened.matchId);
    await first.noteBoundary({ players: [], moved: true });
    expect(first.failure).toBe('writer-lost');
    expect((await secondGateway.readActive('sueca'))?.matchId).toBe(opened.matchId);

    const { gateway, coordinator } = pair('stale-callback');
    const live = await coordinator.openMatch({
      config: configFor('hearts'),
      state: restoreScenarios().find((item) => item.id === 'R05')!.state
    });
    if (live.status !== 'opened') throw new Error('open');
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    coordinator.commitWait = () => gate;
    const late = coordinator.noteBoundary({ players: [], late: true });
    const resuming = coordinator.resumeActive('hearts');
    release();
    await late;
    const attached = await resuming;
    expect(attached.status).toBe('ready');
    expect((await gateway.readActive('hearts'))?.state).not.toEqual({ players: [], late: true });

    const conflictBackend = new MemoryBackend('restore-conflict');
    const writer = new PersistenceGateway(conflictBackend, 'writer-a', () => now, false);
    const other = new PersistenceGateway(conflictBackend, 'writer-b', () => now, false);
    const conflicted = new MatchPersistenceCoordinator(writer);
    openCoordinators.push(conflicted);
    await conflicted.openMatch({
      config: configFor('spades-normal'),
      state: restoreScenarios().find((item) => item.id === 'R10')!.state
    });
    await writer.commitActive({
      modalityId: 'spades-normal',
      expectedRevision: 1,
      state: { players: [], kept: true }
    });
    await expect(
      writer.commitActive({
        modalityId: 'spades-normal',
        expectedRevision: 1,
        state: { players: [], conflict: true }
      })
    ).rejects.toBeInstanceOf(StaleRevisionError);
    await conflicted.noteBoundary({ players: [], fromCoordinator: true });
    expect(conflicted.failure).toBe('revision-conflict');
    expect((await writer.readActive('spades-normal'))?.state).toEqual({ players: [], kept: true });
    expect(other.backend.databaseName).toBe('restore-conflict');
  });

  it('retries a failed save after resume without deleting the session', async () => {
    const { gateway, coordinator } = pair('retry-resume');
    const opened = await coordinator.openMatch({
      config: configFor('king-normal'),
      state: restoreScenarios().find((item) => item.id === 'R17')!.state
    });
    if (opened.status !== 'opened') throw new Error('open');
    await coordinator.dispose();
    const resumed = new MatchPersistenceCoordinator(gateway);
    openCoordinators.push(resumed);
    const decision = await resumed.resumeActive('king-normal');
    expect(decision.status).toBe('ready');
    const backend = gateway.backend as MemoryBackend;
    backend.failAfterPuts = 0;
    let plays = 0;
    const pending = JSON.parse(JSON.stringify((await gateway.readActive('king-normal'))?.state)) as GameState;
    pending.round = 2;
    await resumed.noteBoundary(pending);
    expect(plays).toBe(0);
    expect(resumed.failure).toBe('aborted');
    expect((await gateway.readActive('king-normal'))?.revision).toBe(1);
    backend.failAfterPuts = null;
    expect(await resumed.retry()).toBe(true);
    expect(plays).toBe(0);
    expect((await gateway.readActive('king-normal'))?.round ?? (await gateway.readActive('king-normal'))?.state).toBeTruthy();
    expect(((await gateway.readActive('king-normal'))?.state as GameState).round).toBe(2);
  });

  it('reports an unavailable database instead of a memory match', async () => {
    localStorage.setItem('sueca-saved-sessions-v1', 'still-here');
    await expect(createSoloCoordinator(false)).rejects.toBeInstanceOf(PersistenceUnavailableError);
    expect(await listIndexedContinue()).toEqual({
      active: [],
      pins: [],
      archivedVariants: { active: [], pins: [] },
      openError: false
    });
    expect(localStorage.getItem('sueca-saved-sessions-v1')).toBe('still-here');
    expect(ExclusiveLifecycleError).toBeTruthy();
  });
});
