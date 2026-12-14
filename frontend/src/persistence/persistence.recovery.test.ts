import { describe, expect, it } from 'vitest';
import { MemoryBackend } from './backend';
import { StaleWriterError } from './errors';
import { PersistenceGateway } from './gateway';
import { MatchPersistenceCoordinator } from './matchCoordinator';
import { authorSuecaThirdTrick } from './authorResume';
import { presetForModality, variantForModality, type ModalityId } from './modality';
import { SuecaGame } from '../models/games/SuecaGame';
import { normalizeGameState } from '../multiplayer/normalizeGameState';
import { resolveTrickProgress } from '../utils/trickProgress';
import type { GameState } from '../types/game';

function configFor(modalityId: ModalityId) {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    multiplayerEnabled: false as const
  };
}

describe('F3.4A transparent resume', () => {
  it('C01 C02 takes the match immediately while the previous heartbeat is fresh', async () => {
    const now = 5_000;
    const backend = new MemoryBackend('immediate-resume');
    const firstGateway = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const secondGateway = new PersistenceGateway(backend, 'writer-b', () => now, false);
    const first = new MatchPersistenceCoordinator(firstGateway);
    const second = new MatchPersistenceCoordinator(secondGateway);
    const opened = await first.openMatch({
      config: configFor('sueca'),
      state: authorSuecaThirdTrick()
    });
    expect(opened.status).toBe('opened');
    const resumed = await second.resumeActive('sueca');
    expect(resumed.status).toBe('ready');
    if (resumed.status !== 'ready' || opened.status !== 'opened') return;
    expect(resumed.matchId).toBe(opened.matchId);
    expect(resumed.revision).toBe(opened.revision);
    await first.noteBoundary({ players: [], stale: true });
    expect(first.failure).toBe('writer-lost');
    expect((await secondGateway.readActive('sueca'))?.state).not.toEqual({ players: [], stale: true });
    await first.dispose();
    await second.dispose();
  });

  it('C03 C04 C05 C06 a quiet pause of 20s, 60s and 120s still saves', async () => {
    let now = 1_000;
    const backend = new MemoryBackend('quiet-pause');
    const gateway = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const coordinator = new MatchPersistenceCoordinator(gateway);
    const opened = await coordinator.openMatch({
      config: configFor('sueca'),
      state: { players: [], step: 1 }
    });
    expect(opened.status).toBe('opened');
    for (const [gap, step] of [
      [20_000, 2],
      [60_000, 3],
      [120_000, 4]
    ] as const) {
      now += gap;
      await coordinator.noteBoundary({ players: [], step });
      expect(coordinator.failure).toBeNull();
    }
    expect(coordinator.revision).toBe(4);
    expect((await gateway.readActive('sueca'))?.state).toEqual({ players: [], step: 4 });
    await coordinator.dispose();
  });

  it('C07 returning from background keeps the same authority', async () => {
    let now = 2_000;
    const backend = new MemoryBackend('background');
    const gateway = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const coordinator = new MatchPersistenceCoordinator(gateway);
    await coordinator.openMatch({ config: configFor('hearts'), state: { players: [], step: 1 } });
    now += 120_000;
    expect(await coordinator.renewAuthority()).toBe('held');
    await coordinator.noteBoundary({ players: [], step: 2 });
    expect(coordinator.failure).toBeNull();
    expect(coordinator.revision).toBe(2);
    await coordinator.dispose();
  });

  it('C08 C09 C10 C11 a second resume takes the latest revision and the first cannot write it back', async () => {
    let now = 8_000;
    const backend = new MemoryBackend('two-instances');
    const firstGateway = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const secondGateway = new PersistenceGateway(backend, 'writer-b', () => now, false);
    const first = new MatchPersistenceCoordinator(firstGateway);
    const second = new MatchPersistenceCoordinator(secondGateway);
    await first.openMatch({ config: configFor('sueca'), state: { players: [], step: 1 } });
    await first.noteBoundary({ players: [], step: 2 });
    expect(first.revision).toBe(2);
    const resumed = await second.resumeActive('sueca');
    expect(resumed.status).toBe('ready');
    if (resumed.status !== 'ready') return;
    expect(resumed.revision).toBe(2);
    expect(resumed.state).toEqual({ players: [], step: 2 });
    await expect(
      firstGateway.commitActive({
        modalityId: 'sueca',
        expectedRevision: 2,
        state: { players: [], step: 1 }
      })
    ).rejects.toBeInstanceOf(StaleWriterError);
    expect(await first.renewAuthority()).toBe('lost');
    await first.noteBoundary({ players: [], step: 9 });
    expect((await secondGateway.readActive('sueca'))?.revision).toBe(2);
    expect((await secondGateway.readActive('sueca'))?.state).toEqual({ players: [], step: 2 });
    const again = await first.resumeActive('sueca');
    expect(again.status).toBe('ready');
    if (again.status !== 'ready') return;
    expect(again.revision).toBe(2);
    expect(await second.renewAuthority()).toBe('lost');
    await second.noteBoundary({ players: [], fought: true });
    expect((await firstGateway.readActive('sueca'))?.state).toEqual({ players: [], step: 2 });
    await first.dispose();
    await second.dispose();
  });

  it('C12 drops a callback that started before the resume', async () => {
    const backend = new MemoryBackend('stale-callback');
    const gateway = new PersistenceGateway(backend, 'writer-a', () => 1, false);
    const coordinator = new MatchPersistenceCoordinator(gateway);
    await coordinator.openMatch({ config: configFor('spades-normal'), state: { players: [], step: 1 } });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    coordinator.commitWait = () => gate;
    const late = coordinator.noteBoundary({ players: [], late: true });
    const resuming = coordinator.resumeActive('spades-normal');
    release();
    await late;
    const attached = await resuming;
    expect(attached.status).toBe('ready');
    expect((await gateway.readActive('spades-normal'))?.state).not.toEqual({ players: [], late: true });
    await coordinator.dispose();
  });

  it('C13 C14 a failed save still holds the snapshot and retry does not invent a move', async () => {
    const backend = new MemoryBackend('quota-retry');
    const gateway = new PersistenceGateway(backend, 'writer-a', () => 1, false);
    const coordinator = new MatchPersistenceCoordinator(gateway);
    await coordinator.openMatch({ config: configFor('king-normal'), state: { players: [], step: 1 } });
    backend.injectedWriteError = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    backend.failAfterPuts = 0;
    await coordinator.noteBoundary({ players: [], step: 2 });
    expect(coordinator.failure).toBe('quota');
    expect((await gateway.readActive('king-normal'))?.state).toEqual({ players: [], step: 1 });
    backend.failAfterPuts = null;
    expect(await coordinator.retry()).toBe(true);
    expect((await gateway.readActive('king-normal'))?.state).toEqual({ players: [], step: 2 });
    expect(coordinator.revision).toBe(2);
    await coordinator.dispose();
  });

  it('C15 keeps an isolated resume off the caller storage', async () => {
    localStorage.setItem('sueca-saved-sessions-v1', 'author-session');
    const gateway = new PersistenceGateway(new MemoryBackend('suecaoPersistence-isolated'), 'iso', () => 1, true);
    const coordinator = new MatchPersistenceCoordinator(gateway);
    const opened = await coordinator.openMatch({
      config: configFor('king-synthetic'),
      state: { players: [], step: 1 }
    });
    expect(opened.status).toBe('opened');
    await coordinator.dispose();
    const resumed = new MatchPersistenceCoordinator(gateway);
    const decision = await resumed.resumeActive('king-synthetic');
    expect(decision.status).toBe('ready');
    expect(localStorage.getItem('sueca-saved-sessions-v1')).toBe('author-session');
    expect(gateway.backend.kind).toBe('memory');
    await resumed.dispose();
  });

  it('U03 U04 U05 U06 resume stays on the finished trick until the next trick is requested', async () => {
    const snapshot = authorSuecaThirdTrick();
    const before = resolveTrickProgress(snapshot, 'sueca');
    expect(before).toEqual({ current: 3, total: 10 });
    expect(snapshot.scores).toEqual({ team1: 15, team2: 21 });
    expect(snapshot.players.every((player) => player.hand.length === 7)).toBe(true);
    expect(snapshot.waitingForTrickEnd).toBe(true);

    const backend = new MemoryBackend('author-sueca');
    const gateway = new PersistenceGateway(backend, 'writer-a', () => 4_000, false);
    const coordinator = new MatchPersistenceCoordinator(gateway);
    await coordinator.openMatch({ config: configFor('sueca'), state: snapshot });
    await coordinator.dispose();
    const resumed = new MatchPersistenceCoordinator(gateway);
    const decision = await resumed.resumeActive('sueca');
    expect(decision.status).toBe('ready');
    if (decision.status !== 'ready') return;
    const engine = new SuecaGame();
    const restored = engine.restoreState(normalizeGameState(decision.state as GameState));
    engine.pauseGame(restored);
    expect(resolveTrickProgress(engine.getCurrentState(), 'sueca').current).toBe(3);
    engine.resumeGame(engine.getCurrentState());
    expect(engine.getCurrentState().waitingForTrickEnd).toBe(true);
    expect(resolveTrickProgress(engine.getCurrentState(), 'sueca').current).toBe(3);
    engine.finishTrick(engine.getCurrentState());
    expect(resolveTrickProgress(engine.getCurrentState(), 'sueca').current).toBe(4);
    expect(engine.getCurrentState().scores).toEqual({ team1: 15, team2: 21 });

    for (const modalityId of [
      'sueca',
      'hearts',
      'spades-normal',
      'spades-nil',
      'king-normal',
      'king-synthetic'
    ] as const) {
      const own = new MemoryBackend(modalityId);
      const writer = new PersistenceGateway(own, modalityId, () => 1, false);
      const match = new MatchPersistenceCoordinator(writer);
      const opened = await match.openMatch({
        config: configFor(modalityId),
        state: { players: [], modalityId }
      });
      expect(opened.status).toBe('opened');
      await match.dispose();
      const next = new MatchPersistenceCoordinator(writer);
      const back = await next.resumeActive(modalityId);
      expect(back.status).toBe('ready');
      if (back.status === 'ready') expect(back.matchId).toBe(opened.status === 'opened' ? opened.matchId : '');
      await next.dispose();
    }
  });
});
