import { MemoryBackend } from './backend';
import {
  AmbiguousOriginError,
  ExclusiveLifecycleError,
  NotWriterError,
  PersistenceQuotaError,
  PersistenceUnavailableError,
  ReplacementNotConfirmedError,
  StaleWriterError,
  UnknownMatchError
} from './errors';
import { PersistenceGateway } from './gateway';
import type { LegacyBundle } from './legacyMigration';
import { presetForModality, variantForModality, MODALITY_IDS, type ModalityId } from './modality';
import { WRITER_STALE_MS } from './schema';
import { openIndexedDbPersistence, openMemoryPersistence } from './index';

function configFor(modalityId: ModalityId) {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    multiplayerEnabled: false
  };
}

function resultOf(summary: string, localPlayerWon = false) {
  return {
    resultKind: 'team' as const,
    winner: localPlayerWon ? 1 : 2,
    localPlayerWon,
    finalScores: { team1: 4, team2: 0 },
    summary
  };
}

async function writer(now: () => number = () => 1_000): Promise<PersistenceGateway> {
  const gateway = openMemoryPersistence({ now });
  expect((await gateway.acquireWriter()).role).toBe('writer');
  return gateway;
}

describe('F3.2A persistence hardening', () => {
  it('rejects every write after control expires even when the revision matches', async () => {
    let now = 1_000;
    const gateway = await writer(() => now);
    const session = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: { step: 1 }
    });
    await gateway.pin('sueca');
    now += WRITER_STALE_MS + 1;
    const expired = [
      () => gateway.commitActive({ modalityId: 'sueca', expectedRevision: 1, state: { step: 2 } }),
      () => gateway.pin('sueca'),
      () => gateway.restorePin('sueca'),
      () => gateway.beginMatch({ modalityId: 'hearts', config: configFor('hearts'), state: { step: 1 } }),
      () => gateway.completeMatch(session.matchId, resultOf('late')),
      () => gateway.abandonMatch(session.matchId),
      () => gateway.migrate({ sessions: { hearts: slot('hearts', 'hearts-us-normal', { late: true }) } }),
      () => gateway.releaseWriter()
    ];
    for (const write of expired) {
      await expect(write()).rejects.toBeInstanceOf(StaleWriterError);
    }
    expect((await gateway.readMatch(session.matchId))?.revision).toBe(1);
    expect((await gateway.readActive('sueca'))?.state).toEqual({ step: 1 });
    expect(await gateway.readCompletion(session.matchId)).toBeUndefined();
    expect(await gateway.readAbandon(session.matchId)).toBeUndefined();
  });

  it('renews the writer lease on an accepted write and still rejects an expired one', async () => {
    let now = 0;
    const gateway = await writer(() => now);
    const session = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: { step: 1 }
    });
    now = WRITER_STALE_MS - 1;
    const committed = await gateway.commitActive({
      modalityId: 'sueca',
      expectedRevision: 1,
      state: { step: 2 }
    });
    expect(committed.revision).toBe(2);
    now += WRITER_STALE_MS + 1;
    await expect(
      gateway.commitActive({ modalityId: 'sueca', expectedRevision: 2, state: { step: 3 } })
    ).rejects.toBeInstanceOf(StaleWriterError);
    expect((await gateway.readMatch(session.matchId))?.revision).toBe(2);
  });

  it('rejects a displaced writer by the fencing token when its own clock has not expired', async () => {
    let clockA = 0;
    let clockB = 0;
    const backend = new MemoryBackend('fence');
    const writerA = new PersistenceGateway(backend, 'writer-a', () => clockA, false);
    const writerB = new PersistenceGateway(backend, 'writer-b', () => clockB, false);
    expect((await writerA.acquireWriter()).epoch).toBe(1);
    const session = await writerA.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: { live: true }
    });
    clockB = WRITER_STALE_MS + 5;
    const taken = await writerB.acquireWriter();
    expect(taken.role).toBe('writer');
    expect(taken.epoch).toBe(2);
    clockA = 1;
    await expect(
      writerA.commitActive({ modalityId: 'sueca', expectedRevision: 1, state: { stolen: true } })
    ).rejects.toBeInstanceOf(StaleWriterError);
    expect((await writerB.readActive('sueca'))?.revision).toBe(1);
    const committed = await writerB.commitActive({
      modalityId: 'sueca',
      expectedRevision: session.revision,
      state: { recovered: true }
    });
    expect(committed.revision).toBe(2);
    expect(committed.state).toEqual({ recovered: true });
  });

  it('lets only one of two simultaneous claims become the writer', async () => {
    const backend = new MemoryBackend('race');
    const writerA = new PersistenceGateway(backend, 'writer-a', () => 1, false);
    const writerB = new PersistenceGateway(backend, 'writer-b', () => 1, false);
    const [first, second] = await Promise.all([writerA.acquireWriter(), writerB.acquireWriter()]);
    const roles = [first.role, second.role].sort();
    expect(roles).toEqual(['reader', 'writer']);
    expect(first.epoch === 1 || second.epoch === 1).toBe(true);
    const winner = first.role === 'writer' ? writerA : writerB;
    const loser = first.role === 'writer' ? writerB : writerA;
    await winner.beginMatch({ modalityId: 'hearts', config: configFor('hearts'), state: { sole: true } });
    await expect(
      loser.beginMatch({ modalityId: 'sueca', config: configFor('sueca'), state: { other: true } })
    ).rejects.toBeInstanceOf(NotWriterError);
    expect(await winner.listActive()).toHaveLength(1);
  });

  it('shares a matchId only when the stored state matches, ignoring time and names', async () => {
    const gateway = await writer();
    const state = { cards: ['AS', 'KH'], score: { team1: 10, team2: 0 }, round: 2 };
    const report = await gateway.migrate({
      sessions: {
        sueca: {
          config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal', playerNames: ['Ana'] },
          state,
          savedAt: 10
        }
      },
      pins: {
        sueca: {
          config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal', playerNames: ['Bruno'] },
          state,
          savedAt: 80,
          pinnedAt: 80
        }
      }
    });
    expect(report.conflicts).toHaveLength(0);
    expect(report.imported).toHaveLength(2);
    expect(report.imported[0].matchId).toBe(report.imported[1].matchId);
    expect((await gateway.readPin('sueca'))?.matchId).toBe((await gateway.readActive('sueca'))?.matchId);
  });

  it('keeps an ambiguous pin apart from the active session and does not count it twice', async () => {
    const gateway = await writer();
    const names = ['Ana', 'Bruno', 'Carla', 'Duarte'];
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
          state: { score: { team1: 10, team2: 0 }, cards: ['KH'] },
          savedAt: 2,
          pinnedAt: 2
        }
      }
    };
    const before = JSON.stringify(bundle);
    const first = await gateway.migrate(bundle);
    const second = await gateway.migrate(bundle);
    expect(JSON.stringify(bundle)).toBe(before);
    expect(first.imported.map((item) => item.sourceId)).toEqual(['active:sueca']);
    expect(first.conflicts).toHaveLength(1);
    expect(first.conflicts[0].reason).toBe('pin-association-ambiguous');
    expect(first.conflicts[0].keptMatchId).not.toBe(first.imported[0].matchId);
    expect(first.conflicts[0].relatedMatchId).toBe(first.imported[0].matchId);
    expect(second.imported).toHaveLength(0);
    expect(second.conflicts).toHaveLength(0);
    const active = await gateway.readActive('sueca');
    const pin = await gateway.readPin('sueca');
    expect(active?.matchId).toBe(first.imported[0].matchId);
    expect(pin?.matchId).toBe(first.conflicts[0].keptMatchId);
    expect(pin?.state).toEqual({ score: { team1: 10, team2: 0 }, cards: ['KH'] });
    await expect(gateway.completeMatch(pin!.matchId, resultOf('pin'))).rejects.toBeInstanceOf(AmbiguousOriginError);
    await expect(gateway.abandonMatch(pin!.matchId)).rejects.toBeInstanceOf(AmbiguousOriginError);
    await gateway.completeMatch(active!.matchId, resultOf('active', true));
    await expect(gateway.completeMatch(pin!.matchId, resultOf('pin again'))).rejects.toBeInstanceOf(
      AmbiguousOriginError
    );
    expect((await gateway.readStatistics())?.byModality.sueca).toEqual({ completed: 1, wins: 1, abandoned: 0 });
  });

  it('P01 and P02 restore an earlier pin without moving the revision backwards', async () => {
    const gateway = await writer();
    const created = await gateway.beginMatch({
      modalityId: 'hearts',
      config: configFor('hearts'),
      state: { snapshot: 'pinned' }
    });
    const pinned = await gateway.pin('hearts');
    await gateway.commitActive({ modalityId: 'hearts', expectedRevision: 1, state: { snapshot: 'later' } });
    const restored = await gateway.restorePin('hearts');
    expect(restored.matchId).toBe(created.matchId);
    expect(restored.state).toEqual({ snapshot: 'pinned' });
    expect(restored.revision).toBeGreaterThan(pinned.pinnedRevision);
    expect((await gateway.readMatch(created.matchId))?.highWaterRevision).toBe(restored.revision);
  });

  it('P03 rejects a pin whose match is already completed', async () => {
    const gateway = await writer();
    const created = await gateway.beginMatch({
      modalityId: 'spades-normal',
      config: configFor('spades-normal'),
      state: { live: true }
    });
    await gateway.pin('spades-normal');
    await gateway.completeMatch(created.matchId, resultOf('done'));
    expect(await gateway.readPin('spades-normal')).toBeUndefined();
    await expect(gateway.restorePin('spades-normal')).rejects.toBeInstanceOf(UnknownMatchError);
    await expect(gateway.pin('spades-normal')).rejects.toBeInstanceOf(UnknownMatchError);
    expect((await gateway.readMatch(created.matchId))?.revision).toBe(1);
    expect((await gateway.readMatch(created.matchId))?.lifecycleStatus).toBe('completed');
  });

  it('P04 rejects a pin whose match was abandoned and does not record a loss', async () => {
    const gateway = await writer();
    const created = await gateway.beginMatch({
      modalityId: 'spades-nil',
      config: configFor('spades-nil'),
      state: { live: true }
    });
    await gateway.pin('spades-nil');
    await gateway.abandonMatch(created.matchId);
    expect(await gateway.readPin('spades-nil')).toBeUndefined();
    await expect(gateway.restorePin('spades-nil')).rejects.toBeInstanceOf(UnknownMatchError);
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
    expect((await gateway.readStatistics())?.byModality['spades-nil']).toEqual({
      completed: 0,
      wins: 0,
      abandoned: 1
    });
  });

  it('P05 requires confirmation before a pin of another match replaces the active one', async () => {
    const gateway = await writer();
    const report = await gateway.migrate({
      sessions: { king: slot('king', 'king-pt-normal', { deal: 'current' }) },
      pins: { king: slot('king', 'king-pt-normal', { deal: 'earlier' }) }
    });
    const activeId = report.imported[0].matchId;
    const pinId = report.conflicts[0].keptMatchId;
    await expect(gateway.restorePin('king-normal')).rejects.toBeInstanceOf(ReplacementNotConfirmedError);
    expect((await gateway.readActive('king-normal'))?.matchId).toBe(activeId);
    const restored = await gateway.restorePin('king-normal', true);
    expect(restored.matchId).toBe(pinId);
    expect(restored.state).toEqual({ deal: 'earlier' });
    expect(restored.revision).toBe(2);
    expect((await gateway.readMatch(activeId))?.lifecycleStatus).toBe('abandoned');
    expect(await gateway.readCompletion(activeId)).toBeUndefined();
    await gateway.completeMatch(pinId!, resultOf('chosen', true));
    expect((await gateway.readStatistics())?.byModality['king-normal']).toEqual({
      completed: 1,
      wins: 1,
      abandoned: 1
    });
  });

  it('keeps the last confirmed revision when a write hits quota or aborts', async () => {
    const gateway = await writer();
    const memory = gateway.backend as MemoryBackend;
    const created = await gateway.beginMatch({
      modalityId: 'king-synthetic',
      config: configFor('king-synthetic'),
      state: { revision: 1 }
    });
    await gateway.commitActive({
      modalityId: 'king-synthetic',
      expectedRevision: 1,
      state: { revision: 2 }
    });
    memory.injectedWriteError = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    memory.failAfterPuts = 0;
    await expect(
      gateway.commitActive({ modalityId: 'king-synthetic', expectedRevision: 2, state: { revision: 3 } })
    ).rejects.toBeInstanceOf(PersistenceQuotaError);
    memory.failAfterPuts = null;
    memory.injectedWriteError = new Error('aborted');
    memory.failAfterPuts = 0;
    await expect(
      gateway.commitActive({ modalityId: 'king-synthetic', expectedRevision: 2, state: { revision: 3 } })
    ).rejects.toThrow(/aborted/);
    expect((await gateway.readMatch(created.matchId))?.revision).toBe(2);
    expect((await gateway.readActive('king-synthetic'))?.state).toEqual({ revision: 2 });
    expect(gateway.backend.kind).toBe('memory');
  });

  it('does not replace a rejected or blocked database with the memory store', async () => {
    const open = vi.fn(() => {
      const request = {
        result: null,
        error: Object.assign(new Error('open failed'), { name: 'UnknownError' }),
        onsuccess: null as null | (() => void),
        onerror: null as null | (() => void),
        onblocked: null as null | (() => void),
        onupgradeneeded: null as null | (() => void)
      };
      queueMicrotask(() => request.onerror?.());
      return request;
    });
    vi.stubGlobal('indexedDB', { open, deleteDatabase: vi.fn() });
    await expect(openIndexedDbPersistence({ isolated: false, databaseName: 'suecaoPersistence-denied' })).rejects.toBeInstanceOf(
      PersistenceUnavailableError
    );
    open.mockImplementation(() => {
      const request = {
        result: null,
        error: null,
        onsuccess: null as null | (() => void),
        onerror: null as null | (() => void),
        onblocked: null as null | (() => void),
        onupgradeneeded: null as null | (() => void)
      };
      queueMicrotask(() => request.onblocked?.());
      return request;
    });
    await expect(openIndexedDbPersistence({ isolated: false })).rejects.toBeInstanceOf(PersistenceUnavailableError);
    vi.unstubAllGlobals();
  });

  it('still opens an isolated fixture in memory without IndexedDB', async () => {
    const open = vi.fn();
    vi.stubGlobal('indexedDB', { open, deleteDatabase: vi.fn() });
    const gateway = await openIndexedDbPersistence({ isolated: true });
    expect(open).not.toHaveBeenCalled();
    expect(gateway.backend.kind).toBe('memory');
    expect(gateway.isolated).toBe(true);
    vi.unstubAllGlobals();
  });

  it('keeps six modalities addressable after the pin rule', () => {
    expect(MODALITY_IDS).toHaveLength(6);
  });
});

function slot(gameVariant: string, rulesPresetId: string, state: unknown) {
  return {
    config: { gameVariant, rulesPresetId, multiplayerEnabled: false },
    state,
    savedAt: 1_700_000_000_000
  };
}
