import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryBackend } from './backend';
import { CARD_INTELLIGENCE_LOG_FALLBACK_KEY } from '../services/clearLocalUserData';
import { PINNED_KEY } from '../services/gameHistoryStorage';
import {
  LAST_CONFIG_KEY,
  SESSIONS_KEY,
  STATS_KEY,
  loadAllGameSessions,
  loadLocalStats
} from '../services/gameSessionStorage';
import { MATCH_HISTORY_KEY } from '../services/matchHistoryStorage';
import { SETUP_PREFS_KEY } from '../services/setupPreferences';
import { NotWriterError, PersistenceQuotaError, StaleWriterError } from './errors';
import { PersistenceGateway } from './gateway';
import { MatchPersistenceCoordinator } from './matchCoordinator';
import { openMemoryPersistence } from './index';
import { snapshotLegacyBytes } from './legacyArchive';
import { presentStatistics } from './presentedStatistics';
import {
  importStoredArchive,
  preparePersistentArchive,
  resetStartupMigrationForTests
} from './startupMigration';

function envelope(data: unknown, schemaVersion = 1): string {
  return JSON.stringify({ schemaVersion, updatedAt: 1_700_000_000_000, data });
}

function slot(
  variant: string,
  preset: string,
  state: unknown,
  names: string[] = ['Ana', 'Bruno', 'Carla', 'Duarte']
) {
  return {
    config: { gameVariant: variant, rulesPresetId: preset, playerNames: names },
    state,
    savedAt: 1_700_000_000_000
  };
}

async function writer(name: string): Promise<PersistenceGateway> {
  const gateway = openMemoryPersistence({ databaseName: name, writerId: name });
  await gateway.acquireWriter();
  return gateway;
}

const result = {
  resultKind: 'team' as const,
  winner: 1 as const,
  localPlayerWon: true,
  finalScores: { team1: 7, team2: 0 },
  summary: 'NÓS 7-0'
};

afterEach(() => {
  localStorage.clear();
  resetStartupMigrationForTests();
  window.history.replaceState(null, '', '/');
});

describe('F3.6A.1 startup migration', () => {
  it('M01 starts from an empty archive', async () => {
    const gateway = await writer('m01');
    const report = await importStoredArchive(gateway);
    expect(report.imported).toHaveLength(0);
    expect(report.conflicts).toHaveLength(0);
    expect(await gateway.listActive()).toHaveLength(0);
    expect(await gateway.listMigrationLedger()).toHaveLength(0);
  });

  it('M02 reads an APK envelope and a bare map without inventing fields', async () => {
    const bare = {
      hearts: slot('hearts', 'hearts-us-normal', { round: 2, isGameOver: false, currentPlayerIndex: 1 })
    };
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(bare));
    const gateway = await writer('m02-bare');
    const bareReport = await importStoredArchive(gateway);
    expect(bareReport.imported.map((row) => row.modalityId)).toEqual(['hearts']);
    expect((await gateway.readActive('hearts'))?.state).toEqual(bare.hearts.state);

    localStorage.setItem(
      SESSIONS_KEY,
      envelope({
        sueca: slot('sueca', 'sueca-pt-normal', { round: 1, isGameOver: false, currentPlayerIndex: 0 })
      })
    );
    const second = await writer('m02-envelope');
    const report = await importStoredArchive(second);
    expect(report.imported.map((row) => row.modalityId)).toEqual(['sueca']);
    expect((await gateway.readActive('hearts'))?.state).toEqual(bare.hearts.state);
  });

  it('M03 imports on the startup call and M04 keeps every origin byte', async () => {
    const sessions = envelope({
      sueca: slot('sueca', 'sueca-pt-normal', { round: 1, isGameOver: false, currentPlayerIndex: 0, marker: 'origin' })
    });
    const stats = JSON.stringify({ gamesPlayed: 40, wins: 11 });
    const history = JSON.stringify([{ id: 'old-match' }]);
    const prefs = JSON.stringify({ p1Name: 'Ana' });
    const last = JSON.stringify({ gameVariant: 'sueca' });
    const intelligence = JSON.stringify({ events: [{ id: 'deal' }] });
    localStorage.setItem(SESSIONS_KEY, sessions);
    localStorage.setItem(STATS_KEY, stats);
    localStorage.setItem(MATCH_HISTORY_KEY, history);
    localStorage.setItem(SETUP_PREFS_KEY, prefs);
    localStorage.setItem(LAST_CONFIG_KEY, last);
    localStorage.setItem(CARD_INTELLIGENCE_LOG_FALLBACK_KEY, intelligence);
    const before = snapshotLegacyBytes();
    const gateway = await writer('m03');
    const report = await importStoredArchive(gateway);
    expect(report.imported).toHaveLength(1);
    expect(report.statsSealed).toBe(true);
    loadAllGameSessions();
    loadLocalStats();
    expect(snapshotLegacyBytes()).toEqual(before);
    expect((await gateway.readActive('sueca'))?.state).toMatchObject({ marker: 'origin' });
  });

  it('M05 identifies the six modalities from one archive', async () => {
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({
        sueca: slot('sueca', 'sueca-pt-normal', { game: 'sueca' }),
        hearts: slot('hearts', 'hearts-us-normal', { game: 'hearts' }),
        spades: slot('spades', 'spades-pt-normal', { game: 'spades' }),
        king: slot('king', 'king-pt-normal', { game: 'king' })
      })
    );
    localStorage.setItem(
      PINNED_KEY,
      envelope({
        spades: slot('spades', 'spades-pt-nil', { game: 'nil' }),
        king: slot('king', 'king-pt-synthetic', { game: 'synthetic' })
      })
    );
    const gateway = await writer('m05');
    const report = await importStoredArchive(gateway);
    expect(report.imported.map((row) => row.modalityId).sort()).toEqual(
      ['hearts', 'king-normal', 'king-synthetic', 'spades-nil', 'spades-normal', 'sueca'].sort()
    );
    expect((await gateway.readActive('spades-normal'))?.state).toEqual({ game: 'spades' });
    expect((await gateway.readPin('spades-nil'))?.state).toEqual({ game: 'nil' });
    expect((await gateway.readPin('king-synthetic'))?.state).toEqual({ game: 'synthetic' });
  });

  it('M06 keeps the new session and preserves the legacy snapshot', async () => {
    const gateway = await writer('m06');
    const created = await gateway.beginMatch({
      modalityId: 'spades-normal',
      config: {
        gameVariant: 'spades',
        rulesPresetId: 'spades-pt-normal',
        playerNames: ['Nova', 'N2', 'N3', 'N4']
      },
      state: { live: true, score: 10 }
    });
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({
        spades: slot('spades', 'spades-pt-normal', { legacy: true, score: 10 }, ['Antiga', 'A2', 'A3', 'A4'])
      })
    );
    localStorage.setItem(STATS_KEY, JSON.stringify({ gamesPlayed: 3, wins: 1 }));
    const before = snapshotLegacyBytes();
    const report = await importStoredArchive(gateway);
    expect(report.conflicts).toHaveLength(1);
    expect(report.conflicts[0].keptMatchId).toBe(created.matchId);
    expect(report.conflicts[0].reason).toBe('slot-occupied');
    expect(await gateway.readActive('spades-normal')).toMatchObject({
      matchId: created.matchId,
      state: { live: true, score: 10 }
    });
    const ledger = await gateway.listMigrationLedger();
    expect(ledger[0].preservedSnapshot).toMatchObject({
      state: { legacy: true, score: 10 },
      config: { playerNames: ['Antiga', 'A2', 'A3', 'A4'] }
    });
    const stats = await gateway.readStatistics();
    expect(stats?.byModality['spades-normal'].abandoned).toBe(0);
    expect(stats?.byModality['spades-normal'].completed).toBe(0);
    expect(stats?.byModality['spades-normal'].losses).toBe(0);
    expect(snapshotLegacyBytes()).toEqual(before);
  });

  it('M07 repeats the import without a second match', async () => {
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({ hearts: slot('hearts', 'hearts-us-normal', { deal: 1 }) })
    );
    const gateway = await writer('m07');
    const first = await importStoredArchive(gateway);
    const second = await importStoredArchive(gateway);
    expect(first.imported).toHaveLength(1);
    expect(second.imported).toHaveLength(0);
    expect(await gateway.listActive()).toHaveLength(1);
  });

  it('M08 rolls back an interrupted transaction and retries once', async () => {
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({ sueca: slot('sueca', 'sueca-pt-normal', { resumed: true }) })
    );
    const before = snapshotLegacyBytes();
    const gateway = await writer('m08');
    const memory = gateway.backend as MemoryBackend;
    memory.failAfterPuts = 0;
    await expect(importStoredArchive(gateway)).rejects.toThrow(/injected-write-failure/);
    expect(await gateway.listActive()).toHaveLength(0);
    expect(await gateway.listMigrationLedger()).toHaveLength(0);
    expect(snapshotLegacyBytes()).toEqual(before);
    memory.failAfterPuts = null;
    const report = await importStoredArchive(gateway);
    expect(report.imported).toHaveLength(1);
    expect(await gateway.listActive()).toHaveLength(1);
  });

  it('M09 quarantines invalid records and still imports the valid sibling', async () => {
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({
        sueca: slot('sueca', 'sueca-pt-normal', { round: 1, isGameOver: false, currentPlayerIndex: 0 }),
        hearts: slot('hearts', 'hearts-us-normal', { isGameOver: 'no', round: 1, currentPlayerIndex: 0 }),
        king: { config: { gameVariant: 'king', rulesPresetId: 'king-pt-normal' }, savedAt: 4 }
      })
    );
    localStorage.setItem(STATS_KEY, '{not-json');
    localStorage.setItem(PINNED_KEY, envelope({ sueca: slot('sueca', 'sueca-pt-normal', { pin: true }) }, 9));
    const before = snapshotLegacyBytes();
    const gateway = await writer('m09');
    const report = await importStoredArchive(gateway);
    expect(report.imported.map((row) => row.modalityId)).toEqual(['sueca']);
    expect(report.ambiguous.map((row) => row.reason).sort()).toEqual(
      ['incomplete-snapshot', 'invalid-regulatory-state'].sort()
    );
    const ledger = await gateway.listMigrationLedger();
    expect(ledger.some((row) => row.sourceId === `raw:${STATS_KEY}` && row.reason === 'invalid-json')).toBe(true);
    expect(ledger.some((row) => row.sourceId === `raw:${PINNED_KEY}` && row.reason === 'unknown-schema')).toBe(true);
    expect(ledger.find((row) => row.reason === 'invalid-json')?.preservedSnapshot).toBe('{not-json');
    expect(snapshotLegacyBytes()).toEqual(before);
    expect(await gateway.readActive('hearts')).toBeUndefined();
    expect(await gateway.readActive('king-normal')).toBeUndefined();
  });

  it('M10 leaves an ambiguous modality unimported', async () => {
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({
        hearts: slot('hearts', 'king-pt-normal', { crossed: true })
      })
    );
    const gateway = await writer('m10');
    const report = await importStoredArchive(gateway);
    expect(report.imported).toHaveLength(0);
    expect(report.ambiguous[0].reason).toBe('variant-mismatch');
    expect(await gateway.listActive()).toHaveLength(0);
    const ledger = await gateway.listMigrationLedger();
    expect(ledger[0].preservedSnapshot).toMatchObject({ state: { crossed: true } });
  });

  it('M11 keeps an ambiguous pin beside the active session', async () => {
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({ hearts: slot('hearts', 'hearts-us-normal', { deal: 1 }) })
    );
    localStorage.setItem(
      PINNED_KEY,
      envelope({ hearts: slot('hearts', 'hearts-us-normal', { deal: 2 }) })
    );
    const gateway = await writer('m11');
    const report = await importStoredArchive(gateway);
    expect(report.conflicts.some((row) => row.reason === 'pin-association-ambiguous')).toBe(true);
    expect((await gateway.readActive('hearts'))?.state).toEqual({ deal: 1 });
    const pin = await gateway.readPin('hearts');
    expect(pin?.state).toEqual({ deal: 2 });
    expect(pin?.matchId).not.toBe((await gateway.readActive('hearts'))?.matchId);
    const again = await importStoredArchive(gateway);
    expect(again.imported).toHaveLength(0);
    expect(again.conflicts).toHaveLength(0);
  });

  it('M12 seals legacy statistics once and M13 does not add them twice', async () => {
    localStorage.setItem(STATS_KEY, JSON.stringify({ gamesPlayed: 40, wins: 11 }));
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({ sueca: slot('sueca', 'sueca-pt-normal', { open: true }) })
    );
    const gateway = await writer('m12');
    const first = await importStoredArchive(gateway);
    const second = await importStoredArchive(gateway);
    expect(first.statsSealed).toBe(true);
    expect(second.statsSealed).toBe(false);
    const sealed = await gateway.readStatistics();
    expect(sealed?.legacyBaseline?.gamesPlayed).toBe(40);
    expect(sealed?.legacyBaseline?.wins).toBe(11);
    expect(sealed?.byModality.sueca.completed).toBe(0);
    const presented = presentStatistics(loadLocalStats(), sealed, []);
    expect(presented.gamesPlayed).toBe(40);
    expect(presented.wins).toBe(11);
    expect(loadLocalStats().gamesPlayed).toBe(40);
  });

  it('M14 and M15 keep preferences and card intelligence', async () => {
    const prefs = JSON.stringify({ p1Name: 'Ana', version: 1 });
    const last = JSON.stringify({ gameVariant: 'king', rulesPresetId: 'king-pt-normal' });
    const intelligence = JSON.stringify([{ card: 'AS', note: 'seen' }]);
    localStorage.setItem(SETUP_PREFS_KEY, prefs);
    localStorage.setItem(LAST_CONFIG_KEY, last);
    localStorage.setItem(CARD_INTELLIGENCE_LOG_FALLBACK_KEY, intelligence);
    const gateway = await writer('m14');
    await importStoredArchive(gateway);
    expect(localStorage.getItem(SETUP_PREFS_KEY)).toBe(prefs);
    expect(localStorage.getItem(LAST_CONFIG_KEY)).toBe(last);
    expect(localStorage.getItem(CARD_INTELLIGENCE_LOG_FALLBACK_KEY)).toBe(intelligence);
  });

  it('M16 resumes the migrated session from the copied state', async () => {
    const state = { round: 3, isGameOver: false, currentPlayerIndex: 2, trick: ['AS'] };
    localStorage.setItem(SESSIONS_KEY, envelope({ sueca: slot('sueca', 'sueca-pt-normal', state) }));
    const gateway = await writer('m16');
    const report = await importStoredArchive(gateway);
    const active = await gateway.readActive('sueca');
    expect(active?.matchId).toBe(report.imported[0].matchId);
    expect(active?.state).toEqual(state);
  });

  it('M17 does not reimport a completed match', async () => {
    localStorage.setItem(SESSIONS_KEY, envelope({ sueca: slot('sueca', 'sueca-pt-normal', { open: true }) }));
    const gateway = await writer('m17');
    const report = await importStoredArchive(gateway);
    await gateway.finishMatch({
      matchId: report.imported[0].matchId,
      expectedRevision: 1,
      state: { isGameOver: true },
      result
    });
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({ sueca: slot('sueca', 'sueca-pt-normal', { open: false, changed: true }) })
    );
    const again = await importStoredArchive(gateway);
    expect(again.imported).toHaveLength(0);
    expect(await gateway.readActive('sueca')).toBeUndefined();
    expect(await gateway.listCompletions()).toHaveLength(1);
    const stats = await gateway.readStatistics();
    expect(stats?.byModality.sueca.completed).toBe(1);
  });

  it('M18 does not reimport an abandoned match or count it again', async () => {
    localStorage.setItem(SESSIONS_KEY, envelope({ hearts: slot('hearts', 'hearts-us-normal', { open: true }) }));
    const gateway = await writer('m18');
    const report = await importStoredArchive(gateway);
    await gateway.abandonMatch(report.imported[0].matchId);
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({ hearts: slot('hearts', 'hearts-us-normal', { open: false, later: true }) })
    );
    const again = await importStoredArchive(gateway);
    expect(again.imported).toHaveLength(0);
    expect(await gateway.readActive('hearts')).toBeUndefined();
    const stats = await gateway.readStatistics();
    expect(stats?.byModality.hearts.abandoned).toBe(1);
    expect(stats?.byModality.hearts.losses).toBe(0);
  });

  it('M19 lets one startup write and the other see the same match', async () => {
    const backend = new MemoryBackend('m19');
    const first = new PersistenceGateway(backend, 'first', Date.now, false);
    const second = new PersistenceGateway(backend, 'second', Date.now, false);
    localStorage.setItem(
      SESSIONS_KEY,
      envelope({ sueca: slot('sueca', 'sueca-pt-normal', { shared: true }) })
    );
    await first.acquireWriter();
    const reader = await second.acquireWriter();
    expect(reader.role).toBe('reader');
    await expect(second.migrate({ sessions: { sueca: slot('sueca', 'sueca-pt-normal', { other: true }) } })).rejects.toBeInstanceOf(
      NotWriterError
    );
    const report = await importStoredArchive(first);
    await first.releaseWriter();
    await second.acquireWriter({ takeover: true });
    const repeat = await importStoredArchive(second);
    expect(report.imported).toHaveLength(1);
    expect(repeat.imported).toHaveLength(0);
    expect(await second.listActive()).toHaveLength(1);
    expect((await second.readActive('sueca'))?.matchId).toBe(report.imported[0].matchId);
  });

  it('M20 does not migrate a development fixture', async () => {
    window.history.replaceState(null, '', '/?devFinal=vf01');
    localStorage.setItem(SESSIONS_KEY, envelope({ sueca: slot('sueca', 'sueca-pt-normal', { fixture: true }) }));
    const before = snapshotLegacyBytes();
    const status = await preparePersistentArchive();
    expect(status).toBe('skipped');
    expect(snapshotLegacyBytes()).toEqual(before);
    const startup = readFileSync(join(process.cwd(), 'src/persistence/startupMigration.ts'), 'utf8');
    expect(startup.includes('openMemoryPersistence')).toBe(false);
  });

  it('does not mark a quota failure complete and does not open a memory archive', async () => {
    localStorage.setItem(SESSIONS_KEY, 'still-the-origin');
    const before = snapshotLegacyBytes();
    const gateway = await writer('quota');
    const memory = gateway.backend as MemoryBackend;
    memory.failAfterPuts = 0;
    memory.injectedWriteError = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    await expect(importStoredArchive(gateway)).rejects.toBeInstanceOf(PersistenceQuotaError);
    expect(await gateway.listMigrationLedger()).toHaveLength(0);
    expect(await gateway.listActive()).toHaveLength(0);
    expect(snapshotLegacyBytes()).toEqual(before);
    const startup = readFileSync(join(process.cwd(), 'src/persistence/startupMigration.ts'), 'utf8');
    expect(startup.includes('openMemoryPersistence')).toBe(false);
  });

  it('drops a migration whose writer was taken', async () => {
    const backend = new MemoryBackend('lost');
    const owner = new PersistenceGateway(backend, 'owner', Date.now, false);
    const other = new PersistenceGateway(backend, 'other', Date.now, false);
    await owner.acquireWriter();
    await other.acquireWriter({ takeover: true });
    await expect(
      owner.migrate({
        sessions: { sueca: slot('sueca', 'sueca-pt-normal', { lost: true }) }
      })
    ).rejects.toBeInstanceOf(StaleWriterError);
    expect(await other.listActive()).toHaveLength(0);
    expect(await other.listMigrationLedger()).toHaveLength(0);
  });

  it('a confirmed new match takes the writer and replaces the session', async () => {
    const backend = new MemoryBackend('new-match-takeover');
    const holder = new PersistenceGateway(backend, 'holder', Date.now, false);
    await holder.acquireWriter();
    const existing = await holder.beginMatch({
      modalityId: 'sueca',
      config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal' },
      state: { old: true }
    });
    const coordinator = new MatchPersistenceCoordinator(
      new PersistenceGateway(backend, 'next', Date.now, false)
    );
    const opened = await coordinator.openMatch({
      config: {
        gameVariant: 'sueca',
        rulesPresetId: 'sueca-pt-normal',
        playerNames: ['Ana', 'Bruno', 'Carla', 'Duarte']
      },
      state: { fresh: true },
      confirmReplace: true
    });
    expect(opened.status).toBe('opened');
    if (opened.status !== 'opened') return;
    expect(opened.matchId).not.toBe(existing.matchId);
    expect((await coordinator.gateway.readActive('sueca'))?.state).toEqual({ fresh: true });
    const stats = await coordinator.gateway.readStatistics();
    expect(stats?.byModality.sueca.abandoned).toBe(1);
    expect(stats?.byModality.sueca.losses).toBe(0);
    await coordinator.dispose();
  });

  it('a live foreign lock asks before replacing, and confirmation takes the fence atomically', async () => {
    const backend = new MemoryBackend('foreign-lock-replace');
    const holder = new PersistenceGateway(backend, 'holder', Date.now, false);
    await holder.acquireWriter();
    const existing = await holder.beginMatch({
      modalityId: 'sueca',
      config: { gameVariant: 'sueca', rulesPresetId: 'sueca-pt-normal' },
      state: { old: true }
    });
    const config = {
      gameVariant: 'sueca' as const,
      rulesPresetId: 'sueca-pt-normal',
      playerNames: ['Ana', 'Bruno', 'Carla', 'Duarte']
    };
    const next = new MatchPersistenceCoordinator(
      new PersistenceGateway(backend, 'next', Date.now, false)
    );
    const asked = await next.openMatch({ config, state: { fresh: true } });
    expect(asked.status).toBe('needs-confirmation');
    expect((await holder.readActive('sueca'))?.matchId).toBe(existing.matchId);
    await holder.commitActive({
      modalityId: 'sueca',
      expectedRevision: existing.revision,
      state: { old: true, kept: true }
    });

    backend.failAfterPuts = 0;
    const failed = await next.openMatch({ config, state: { fresh: true }, confirmReplace: true });
    expect(failed.status).toBe('failed');
    expect((await holder.readActive('sueca'))?.matchId).toBe(existing.matchId);
    expect((await holder.readActive('sueca'))?.state).toEqual({ old: true, kept: true });
    backend.failAfterPuts = null;

    const opened = await next.openMatch({ config, state: { fresh: true }, confirmReplace: true });
    expect(opened.status).toBe('opened');
    if (opened.status !== 'opened') return;
    expect(opened.matchId).not.toBe(existing.matchId);
    expect((await next.gateway.readActive('sueca'))?.state).toEqual({ fresh: true });
    const stats = await next.gateway.readStatistics();
    expect(stats?.byModality.sueca.abandoned).toBe(1);
    expect(stats?.byModality.sueca.losses).toBe(0);
    await expect(
      holder.commitActive({
        modalityId: 'sueca',
        expectedRevision: existing.revision + 1,
        state: { stolen: true }
      })
    ).rejects.toBeInstanceOf(StaleWriterError);
    await next.dispose();
  });

  it('keeps recovery paused until the explicit resume', () => {
    const board = readFileSync(join(process.cwd(), 'src/components/GameBoard.tsx'), 'utf8');
    const ritual = readFileSync(join(process.cwd(), 'src/dev/suecaRitualDebug.ts'), 'utf8');
    const clears = board.split('awaitingManualResumeRef.current = false').length - 1;
    expect(clears).toBe(2);
    expect(board.includes('if (holdForRecovery) awaitingManualResumeRef.current = true')).toBe(true);
    expect(board.includes('awaitingManualResumeRef.current = false;\n      const coordinator')).toBe(false);
    expect(board.includes('holdForRecovery')).toBe(true);
    expect(board.includes('await preparePersistentArchive()')).toBe(true);
    expect(board.includes('awaitingManualResumeRef.current ||')).toBe(true);
    expect(ritual.includes('if (!import.meta.env.DEV) return false')).toBe(true);
    const notice = readFileSync(join(process.cwd(), 'src/components/RecoveredMatchNotice.tsx'), 'utf8');
    expect(notice.includes('data-recovery-hold="paused"')).toBe(true);
  });
});
