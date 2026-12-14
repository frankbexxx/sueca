import { devFixtureBlocksUserDataWrites } from '../dev/devFixtureIsolation';
import { MemoryBackend } from './backend';
import {
  ExclusiveLifecycleError,
  NotWriterError,
  ReplacementNotConfirmedError,
  StaleRevisionError,
  StaleWriterError
} from './errors';
import { PersistenceGateway } from './gateway';
import type { LegacyBundle } from './legacyMigration';
import { MODALITY_IDS, presetForModality, variantForModality, type ModalityId } from './modality';
import { WRITER_STALE_MS } from './schema';
import { openIndexedDbPersistence, openMemoryPersistence } from './index';

function configFor(modalityId: ModalityId) {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    multiplayerEnabled: false
  };
}

function tiedScore() {
  return { isGameOver: true, gameScore: { team1: 4, team2: 4 }, round: 10 };
}

async function writer(now: () => number = Date.now): Promise<PersistenceGateway> {
  const gateway = openMemoryPersistence({ now });
  const claim = await gateway.acquireWriter();
  expect(claim.role).toBe('writer');
  return gateway;
}

describe('F3.2 persistence foundation', () => {
  it('T01 opens schema 1 with the persistence stores', async () => {
    const gateway = openMemoryPersistence();
    const integrity = await gateway.readIntegrity();
    expect(integrity?.schemaVersion).toBe(1);
    expect(integrity?.databaseName).toBe('suecaoPersistence');
    expect(integrity?.stores).toEqual(
      expect.arrayContaining([
        'matches',
        'activeSessions',
        'pinnedSessions',
        'completions',
        'abandons',
        'statistics',
        'migrationLedger',
        'meta'
      ])
    );
  });

  it('T02 assigns a permanent identity at creation', async () => {
    const gateway = await writer();
    const session = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: { round: 1 }
    });
    const match = await gateway.readMatch(session.matchId);
    expect(session.matchId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(match).toMatchObject({
      matchId: session.matchId,
      modalityId: 'sueca',
      schemaVersion: 1,
      revision: 1,
      lifecycleStatus: 'active',
      highWaterRevision: 1
    });
    expect(match?.createdAt).toBe(match?.updatedAt);
  });

  it('T03 keeps distinct identities when the result is the same', async () => {
    const gateway = await writer();
    const state = tiedScore();
    const first = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state
    });
    const second = await gateway.beginMatch({
      modalityId: 'hearts',
      config: configFor('hearts'),
      state
    });
    expect(first.matchId).not.toBe(second.matchId);
    await gateway.completeMatch(first.matchId, {
      resultKind: 'team',
      winner: null,
      localPlayerWon: true,
      tiedSeats: [0, 2],
      finalScores: { team1: 4, team2: 4 },
      summary: '4-4'
    });
    await gateway.completeMatch(second.matchId, {
      resultKind: 'team',
      winner: null,
      localPlayerWon: true,
      tiedSeats: [0, 2],
      finalScores: { team1: 4, team2: 4 },
      summary: '4-4'
    });
    const left = await gateway.readCompletion(first.matchId);
    const right = await gateway.readCompletion(second.matchId);
    expect(left?.summary).toBe(right?.summary);
    expect(left?.matchId).not.toBe(right?.matchId);
  });

  it('T04 keeps six active sessions independent', async () => {
    const gateway = await writer();
    for (const modalityId of MODALITY_IDS) {
      await gateway.beginMatch({
        modalityId,
        config: configFor(modalityId),
        state: { modalityId }
      });
    }
    expect(await gateway.listActive()).toHaveLength(6);
    await gateway.commitActive({
      modalityId: 'spades-nil',
      expectedRevision: 1,
      state: { modalityId: 'spades-nil', changed: true }
    });
    const sueca = await gateway.readActive('sueca');
    const nil = await gateway.readActive('spades-nil');
    expect(sueca?.revision).toBe(1);
    expect(nil?.revision).toBe(2);
    expect(sueca?.matchId).not.toBe(nil?.matchId);
  });

  it('T05 keeps six pins independent', async () => {
    const gateway = await writer();
    for (const modalityId of MODALITY_IDS) {
      await gateway.beginMatch({
        modalityId,
        config: configFor(modalityId),
        state: { pin: modalityId }
      });
      await gateway.pin(modalityId);
    }
    expect(await gateway.listPins()).toHaveLength(6);
    await gateway.commitActive({
      modalityId: 'king-synthetic',
      expectedRevision: 1,
      state: { pin: 'moved' }
    });
    const pinned = await gateway.readPin('king-normal');
    const moved = await gateway.readPin('king-synthetic');
    expect(pinned?.state).toEqual({ pin: 'king-normal' });
    expect(moved?.state).toEqual({ pin: 'king-synthetic' });
    expect(pinned?.matchId).not.toBe(moved?.matchId);
  });

  it('T06 advances revisions strictly', async () => {
    const gateway = await writer();
    const session = await gateway.beginMatch({
      modalityId: 'hearts',
      config: configFor('hearts'),
      state: { step: 1 }
    });
    const second = await gateway.commitActive({
      modalityId: 'hearts',
      expectedRevision: 1,
      state: { step: 2 }
    });
    const third = await gateway.commitActive({
      modalityId: 'hearts',
      expectedRevision: 2,
      state: { step: 3 }
    });
    expect([session.revision, second.revision, third.revision]).toEqual([1, 2, 3]);
    expect((await gateway.readMatch(session.matchId))?.highWaterRevision).toBe(3);
  });

  it('T07 rejects an obsolete write and keeps the current revision', async () => {
    const gateway = await writer();
    await gateway.beginMatch({
      modalityId: 'spades-normal',
      config: configFor('spades-normal'),
      state: { step: 1 }
    });
    await gateway.commitActive({
      modalityId: 'spades-normal',
      expectedRevision: 1,
      state: { step: 2 }
    });
    await expect(
      gateway.commitActive({
        modalityId: 'spades-normal',
        expectedRevision: 1,
        state: { step: 'stale' }
      })
    ).rejects.toBeInstanceOf(StaleRevisionError);
    const current = await gateway.readActive('spades-normal');
    expect(current?.revision).toBe(2);
    expect(current?.state).toEqual({ step: 2 });
  });

  it('T08 maps each stored preset onto its own modality', async () => {
    const gateway = await writer();
    const report = await gateway.migrate({
      sessions: {
        sueca: slot('sueca', 'sueca-pt-normal', { game: 'sueca' }),
        hearts: slot('hearts', 'hearts-us-normal', { game: 'hearts' }),
        spades: slot('spades', 'spades-pt-nil', { game: 'nil' }),
        king: slot('king', 'king-pt-synthetic', { game: 'synthetic' })
      }
    });
    expect(report.imported.map((item) => item.modalityId).sort()).toEqual(
      ['hearts', 'king-synthetic', 'spades-nil', 'sueca'].sort()
    );
    expect(await gateway.readActive('spades-normal')).toBeUndefined();
    expect(await gateway.readActive('king-normal')).toBeUndefined();
    expect((await gateway.readActive('spades-nil'))?.state).toEqual({ game: 'nil' });
    expect((await gateway.readActive('king-synthetic'))?.state).toEqual({ game: 'synthetic' });
  });

  it('T09 leaves the origin bundle and localStorage untouched', async () => {
    const gateway = await writer();
    const bundle: LegacyBundle = {
      sessions: {
        sueca: slot('sueca', 'sueca-pt-normal', { keep: true })
      },
      history: [{ id: 'old-history' }],
      preferences: { language: 'pt' },
      cardIntelligence: { events: 3 }
    };
    const before = JSON.stringify(bundle);
    localStorage.setItem('sueca-saved-sessions-v1', 'origin-sessions');
    localStorage.setItem('sueca-local-stats', 'origin-stats');
    localStorage.setItem('sueca-match-history-v1', 'origin-history');
    localStorage.setItem('card-intelligence-log-events-fallback', 'origin-cil');
    await gateway.migrate(bundle);
    expect(JSON.stringify(bundle)).toBe(before);
    expect(localStorage.getItem('sueca-saved-sessions-v1')).toBe('origin-sessions');
    expect(localStorage.getItem('sueca-local-stats')).toBe('origin-stats');
    expect(localStorage.getItem('sueca-match-history-v1')).toBe('origin-history');
    expect(localStorage.getItem('card-intelligence-log-events-fallback')).toBe('origin-cil');
  });

  it('T10 repeats a migration without a second matchId', async () => {
    const gateway = await writer();
    const bundle: LegacyBundle = {
      sessions: { hearts: slot('hearts', 'hearts-us-normal', { deal: 1 }) },
      pins: { hearts: slot('hearts', 'hearts-us-normal', { deal: 1 }) }
    };
    const first = await gateway.migrate(bundle);
    const second = await gateway.migrate(bundle);
    expect(first.imported).toHaveLength(2);
    expect(first.imported[0].matchId).toBe(first.imported[1].matchId);
    expect(second.imported).toHaveLength(0);
    expect(await gateway.listActive()).toHaveLength(1);
    expect((await gateway.readPin('hearts'))?.matchId).toBe(first.imported[0].matchId);
  });

  it('T11 does not import an ambiguous origin', async () => {
    const gateway = await writer();
    const report = await gateway.migrate({
      sessions: {
        sueca: { config: { gameVariant: 'sueca' }, state: { bare: true }, savedAt: 1 },
        king: slot('king', 'king-simplified', { old: true }),
        hearts: slot('hearts', 'king-pt-normal', { crossed: true }),
        bridge: slot('bridge', 'sueca-pt-normal', { extra: true })
      }
    });
    expect(report.imported).toHaveLength(0);
    expect(report.ambiguous.map((item) => item.reason).sort()).toEqual(
      ['missing-preset', 'obsolete-preset', 'unknown-variant', 'variant-mismatch'].sort()
    );
    expect(await gateway.listActive()).toHaveLength(0);
  });

  it('T12 keeps a newer session when a legacy snapshot conflicts', async () => {
    const gateway = await writer();
    const created = await gateway.beginMatch({
      modalityId: 'king-normal',
      config: configFor('king-normal'),
      state: { live: true }
    });
    const bundle: LegacyBundle = {
      sessions: { king: slot('king', 'king-pt-normal', { legacy: true }) }
    };
    const before = JSON.stringify(bundle);
    const report = await gateway.migrate(bundle);
    expect(report.conflicts).toHaveLength(1);
    expect(report.conflicts[0].keptMatchId).toBe(created.matchId);
    expect(await gateway.readActive('king-normal')).toMatchObject({
      matchId: created.matchId,
      state: { live: true }
    });
    expect(JSON.stringify(bundle)).toBe(before);
  });

  it('T13 rolls back a failed transaction', async () => {
    const gateway = await writer();
    const memory = gateway.backend as MemoryBackend;
    memory.failAfterPuts = 0;
    await expect(
      gateway.migrate({
        sessions: { sueca: slot('sueca', 'sueca-pt-normal', { lost: false }) }
      })
    ).rejects.toThrow(/injected-write-failure/);
    expect(await gateway.listActive()).toHaveLength(0);
    expect(await gateway.readStatistics()).toBeUndefined();
  });

  it('T14 retries after an interrupted migration without duplicating the match', async () => {
    const gateway = await writer();
    const memory = gateway.backend as MemoryBackend;
    const bundle: LegacyBundle = {
      sessions: { sueca: slot('sueca', 'sueca-pt-normal', { resumed: true }) }
    };
    memory.failAfterPuts = 0;
    await expect(gateway.migrate(bundle)).rejects.toThrow(/injected-write-failure/);
    memory.failAfterPuts = null;
    const report = await gateway.migrate(bundle);
    const again = await gateway.migrate(bundle);
    expect(report.imported).toHaveLength(1);
    expect(again.imported).toHaveLength(0);
    expect((await gateway.readActive('sueca'))?.matchId).toBe(report.imported[0].matchId);
  });

  it('T15 seals legacy totals without splitting them by modality', async () => {
    const gateway = await writer();
    const stats = {
      gamesPlayed: 160,
      wins: 70,
      byVariant: {
        sueca: { played: 0, wins: 0 },
        hearts: { played: 0, wins: 0 },
        spades: { played: 0, wins: 0 },
        king: { played: 160, wins: 70 }
      }
    };
    const first = await gateway.migrate({ stats });
    const sealed = await gateway.readStatistics();
    expect(first.statsSealed).toBe(true);
    expect(sealed?.legacyBaseline).toEqual(stats);
    expect(sealed?.byModality['king-normal']).toEqual({
      completed: 0,
      wins: 0,
      losses: 0,
      abandoned: 0,
      sharedWins: 0
    });
    expect(sealed?.byModality['king-synthetic']).toEqual({
      completed: 0,
      wins: 0,
      losses: 0,
      abandoned: 0,
      sharedWins: 0
    });
    await gateway.migrate({ stats: { ...stats, gamesPlayed: 0, wins: 0 } });
    expect((await gateway.readStatistics())?.legacyBaseline?.gamesPlayed).toBe(160);
  });

  it('T16 allows only one writer', async () => {
    const backend = new MemoryBackend('shared-writer');
    let now = 0;
    const first = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const second = new PersistenceGateway(backend, 'writer-b', () => now, false);
    expect((await first.acquireWriter()).role).toBe('writer');
    expect((await second.acquireWriter()).role).toBe('reader');
    await expect(
      second.beginMatch({
        modalityId: 'sueca',
        config: configFor('sueca'),
        state: { blocked: true }
      })
    ).rejects.toBeInstanceOf(NotWriterError);
    expect(await first.listActive()).toHaveLength(0);
  });

  it('T17 recovers the writer after the previous one stops', async () => {
    const backend = new MemoryBackend('stale-writer');
    let now = 0;
    const first = new PersistenceGateway(backend, 'writer-a', () => now, false);
    const second = new PersistenceGateway(backend, 'writer-b', () => now, false);
    await first.acquireWriter();
    now = WRITER_STALE_MS + 1;
    expect((await second.acquireWriter()).role).toBe('writer');
    await expect(
      first.beginMatch({
        modalityId: 'sueca',
        config: configFor('sueca'),
        state: { late: true }
      })
    ).rejects.toBeInstanceOf(StaleWriterError);
    const session = await second.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: { recovered: true }
    });
    expect(session.state).toEqual({ recovered: true });
  });

  it('T18 keeps fixtures off the real database', async () => {
    const open = vi.fn();
    vi.stubGlobal('indexedDB', { open, deleteDatabase: vi.fn() });
    localStorage.setItem('sueca-saved-sessions-v1', 'real-session');
    localStorage.setItem('sueca-pinned-sessions-v1', 'real-pin');
    localStorage.setItem('sueca-local-stats', 'real-stats');
    localStorage.setItem('sueca-match-history-v1', 'real-history');
    localStorage.setItem('card-intelligence-log-events-fallback', 'real-cil');
    expect(devFixtureBlocksUserDataWrites(true)).toBe(true);
    const gateway = await openIndexedDbPersistence({ isolated: true });
    expect(open).not.toHaveBeenCalled();
    expect(gateway.isolated).toBe(true);
    expect(gateway.backend.kind).toBe('memory');
    await gateway.acquireWriter();
    await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: { fixture: true }
    });
    await gateway.pin('sueca');
    await gateway.migrate({
      sessions: { hearts: slot('hearts', 'hearts-us-normal', { fixture: true }) },
      stats: { gamesPlayed: 1, wins: 1, byVariant: {} }
    });
    expect(localStorage.getItem('sueca-saved-sessions-v1')).toBe('real-session');
    expect(localStorage.getItem('sueca-pinned-sessions-v1')).toBe('real-pin');
    expect(localStorage.getItem('sueca-local-stats')).toBe('real-stats');
    expect(localStorage.getItem('sueca-match-history-v1')).toBe('real-history');
    expect(localStorage.getItem('card-intelligence-log-events-fallback')).toBe('real-cil');
    vi.unstubAllGlobals();
  });

  it('T19 and T20 keep the matchId and move the revision forward when a pin is restored', async () => {
    const gateway = await writer();
    const created = await gateway.beginMatch({
      modalityId: 'king-normal',
      config: configFor('king-normal'),
      state: { snapshot: 'pinned' }
    });
    const pinned = await gateway.pin('king-normal');
    expect(pinned.matchId).toBe(created.matchId);
    expect(pinned.pinnedRevision).toBe(1);
    await gateway.commitActive({
      modalityId: 'king-normal',
      expectedRevision: 1,
      state: { snapshot: 'later' }
    });
    await gateway.commitActive({
      modalityId: 'king-normal',
      expectedRevision: 2,
      state: { snapshot: 'latest' }
    });
    const restored = await gateway.restorePin('king-normal');
    expect(restored.matchId).toBe(created.matchId);
    expect(restored.revision).toBe(4);
    expect(restored.state).toEqual({ snapshot: 'pinned' });
    expect((await gateway.readMatch(created.matchId))?.highWaterRevision).toBe(4);
    expect(restored.revision).toBeGreaterThan(pinned.pinnedRevision);
  });

  it('makes completion and abandon exclusive, and an abandon is not a win', async () => {
    const gateway = await writer();
    const finished = await gateway.beginMatch({
      modalityId: 'king-synthetic',
      config: configFor('king-synthetic'),
      state: tiedScore()
    });
    await gateway.completeMatch(finished.matchId, {
      resultKind: 'individual',
      winner: null,
      tiedSeats: [0, 1],
      localPlayerWon: true,
      finalScores: { players: [10, 10, 0, 0] },
      summary: 'shared'
    });
    await expect(gateway.abandonMatch(finished.matchId)).rejects.toBeInstanceOf(ExclusiveLifecycleError);
    const repeated = await gateway.completeMatch(finished.matchId, {
      resultKind: 'individual',
      winner: null,
      localPlayerWon: true,
      finalScores: { players: [10, 10, 0, 0] },
      summary: 'shared-again'
    });
    expect(repeated.summary).toBe('shared');
    expect(await gateway.listCompletions()).toHaveLength(1);
    const replaced = await gateway.beginMatch({
      modalityId: 'spades-normal',
      config: configFor('spades-normal'),
      state: { live: 1 }
    });
    await expect(
      gateway.beginMatch({
        modalityId: 'spades-normal',
        config: configFor('spades-normal'),
        state: { live: 2 }
      })
    ).rejects.toBeInstanceOf(ReplacementNotConfirmedError);
    const next = await gateway.beginMatch({
      modalityId: 'spades-normal',
      config: configFor('spades-normal'),
      state: { live: 2 },
      confirmReplace: true
    });
    const stats = await gateway.readStatistics();
    expect(stats?.byModality['king-synthetic']).toEqual({
      completed: 1,
      wins: 1,
      losses: 0,
      abandoned: 0,
      sharedWins: 1
    });
    expect(stats?.byModality['spades-normal']).toEqual({
      completed: 0,
      wins: 0,
      losses: 0,
      abandoned: 1,
      sharedWins: 0
    });
    expect(stats?.legacyBaseline).toBeNull();
    expect(await gateway.readAbandon(replaced.matchId)).toMatchObject({ reason: 'new-match' });
    expect(await gateway.readCompletion(replaced.matchId)).toBeUndefined();
    expect(next.matchId).not.toBe(replaced.matchId);
  });
});

function slot(gameVariant: string, rulesPresetId: string, state: unknown) {
  return {
    config: { gameVariant, rulesPresetId, multiplayerEnabled: false },
    state,
    savedAt: 1_700_000_000_000
  };
}
