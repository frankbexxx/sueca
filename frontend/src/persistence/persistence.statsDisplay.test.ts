import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { devFixtureBlocksUserDataWrites } from '../dev/devFixtureIsolation';
import { blankLocalStats } from '../services/gameSessionStorage';
import { PersistenceGateway } from './gateway';
import { emptyCounter, emptyCounters } from './legacyMigration';
import { MatchPersistenceCoordinator } from './matchCoordinator';
import { presetForModality, variantForModality, type ModalityId } from './modality';
import { presentStatistics } from './presentedStatistics';
import { openMemoryPersistence } from './index';
import type { CompletionRecord, StatisticsProjection } from './types';

function configFor(modalityId: ModalityId) {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    multiplayerEnabled: false
  };
}

function projection(completed = 0, wins = 0): StatisticsProjection {
  const byModality = emptyCounters();
  byModality.sueca = { ...emptyCounter(), completed, wins };
  return {
    id: 'projection',
    schemaVersion: 1,
    legacyBaseline: null,
    byModality,
    sealedAt: '2026-12-14T12:00:00.000Z'
  };
}

function completion(at: string, modalityId: ModalityId = 'sueca'): CompletionRecord {
  return {
    matchId: `match-${modalityId}-${at}`,
    modalityId,
    completedAt: at,
    revision: 1,
    resultKind: 'team',
    winner: 1,
    localPlayerWon: true,
    finalScores: { team1: 7, team2: 0 },
    summary: 'NÓS 7-0'
  };
}

describe('F3.5B statistics display', () => {
  it('keeps the empty message when nothing was played', () => {
    const presented = presentStatistics(blankLocalStats(), null, []);
    expect(presented.gamesPlayed).toBe(0);
    expect(presented.wins).toBe(0);
    expect(presented.lastPlayedAt).toBeUndefined();
    expect(typeof presented.lastPlayedAt === 'number').toBe(false);
  });

  it('uses the indexed conclusion when the legacy stamp is absent', () => {
    const row = completion('2026-12-14T15:00:00.000Z');
    const withoutConclusion = presentStatistics(blankLocalStats(), projection(1, 1), []);
    expect(withoutConclusion.gamesPlayed).toBe(1);
    expect(withoutConclusion.wins).toBe(1);
    expect(withoutConclusion.lastPlayedAt).toBeUndefined();
    const presented = presentStatistics(blankLocalStats(), projection(1, 1), [row]);
    expect(presented.gamesPlayed).toBe(1);
    expect(presented.wins).toBe(1);
    expect(presented.lastPlayedAt).toBe(Date.parse(row.completedAt));
    expect(presented.lastPlayedVariant).toBe('sueca');
    expect(typeof presented.lastPlayedAt === 'number').toBe(true);
  });

  it('keeps a legacy stamp when there is no indexed conclusion', () => {
    const legacy = blankLocalStats();
    legacy.gamesPlayed = 1;
    legacy.wins = 0;
    legacy.lastPlayedAt = Date.parse('2026-12-01T10:00:00.000Z');
    legacy.lastPlayedVariant = 'hearts';
    const presented = presentStatistics(legacy, projection(0, 0), []);
    expect(presented.gamesPlayed).toBe(1);
    expect(presented.wins).toBe(0);
    expect(presented.lastPlayedAt).toBe(legacy.lastPlayedAt);
    expect(presented.lastPlayedVariant).toBe('hearts');
  });

  it('uses the later play when both archives have a result', () => {
    const legacy = blankLocalStats();
    legacy.gamesPlayed = 1;
    legacy.wins = 1;
    legacy.lastPlayedAt = Date.parse('2026-12-01T10:00:00.000Z');
    legacy.lastPlayedVariant = 'hearts';
    const newer = completion('2026-12-14T15:00:00.000Z', 'sueca');
    const presented = presentStatistics(legacy, projection(1, 1), [newer]);
    expect(presented.gamesPlayed).toBe(2);
    expect(presented.wins).toBe(2);
    expect(presented.lastPlayedAt).toBe(Date.parse(newer.completedAt));
    expect(presented.lastPlayedVariant).toBe('sueca');
    const older = completion('2026-11-01T10:00:00.000Z', 'king-normal');
    const kept = presentStatistics(legacy, projection(1, 0), [older]);
    expect(kept.lastPlayedAt).toBe(legacy.lastPlayedAt);
    expect(kept.lastPlayedVariant).toBe('hearts');
  });

  it('reads the same last play after the store is opened again', async () => {
    const gateway = openMemoryPersistence({ databaseName: 'stats-display', writerId: 'owner' });
    await gateway.acquireWriter();
    const created = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: { isGameOver: true }
    });
    await gateway.finishMatch({
      matchId: created.matchId,
      expectedRevision: 1,
      state: { isGameOver: true },
      result: {
        resultKind: 'team',
        winner: 1,
        localPlayerWon: true,
        finalScores: { team1: 7, team2: 0 },
        summary: 'NÓS 7-0'
      }
    });
    const first = presentStatistics(
      blankLocalStats(),
      await gateway.readStatistics(),
      await gateway.listCompletions()
    );
    await gateway.releaseWriter();
    const reloaded = new PersistenceGateway(gateway.backend, 'reloaded', Date.now, false);
    await reloaded.acquireWriter();
    const second = presentStatistics(
      blankLocalStats(),
      await reloaded.readStatistics(),
      await reloaded.listCompletions()
    );
    expect(second).toEqual(first);
    expect(second.gamesPlayed).toBe(1);
    expect(second.wins).toBe(1);
    expect(typeof second.lastPlayedAt === 'number').toBe(true);
    expect(second.lastPlayedVariant).toBe('sueca');
  });

  it('keeps a fixture completion out of the product statistics', async () => {
    const product = openMemoryPersistence({ databaseName: 'suecaoPersistence' });
    const isolated = new MatchPersistenceCoordinator(
      openMemoryPersistence({ databaseName: 'suecaoPersistence-isolated', isolated: true })
    );
    const opened = await isolated.openMatch({
      config: configFor('sueca'),
      state: { fixture: true }
    });
    expect(opened.status).toBe('opened');
    if (opened.status === 'opened') {
      await isolated.finish(
        { isGameOver: true },
        {
          resultKind: 'team',
          winner: 1,
          localPlayerWon: true,
          finalScores: { team1: 1, team2: 0 },
          summary: 'fixture'
        }
      );
    }
    const legacy = blankLocalStats();
    legacy.lastPlayedAt = 50;
    legacy.lastPlayedVariant = 'king';
    const presented = presentStatistics(
      legacy,
      await product.readStatistics(),
      await product.listCompletions()
    );
    expect(presented.gamesPlayed).toBe(0);
    expect(presented.wins).toBe(0);
    expect(presented.lastPlayedAt).toBeUndefined();
    expect(legacy.lastPlayedAt).toBe(50);
    expect(legacy.lastPlayedVariant).toBe('king');
    expect(devFixtureBlocksUserDataWrites(true)).toBe(true);
    expect(await product.readStatistics()).toBeUndefined();
    const source = readFileSync(join(process.cwd(), 'src/components/screens/StatsScreen.tsx'), 'utf8');
    expect(source.includes('readCompletions()')).toBe(true);
    expect(source.includes("typeof stats.lastPlayedAt === 'number'")).toBe(true);
    await isolated.dispose();
  });
});
