import { loadLocalStats, recordGameResult } from '../services/gameSessionStorage';
import { loadMatchHistory, recordMatchHistory } from '../services/matchHistoryStorage';
import { authorValidationRequested, AUTHOR_VALIDATION_DB } from './authorValidation';
import { deleteIndexedDb } from './indexedDbBackend';
import { ExclusiveLifecycleError } from './errors';
import { PersistenceGateway } from './gateway';
import { toJson } from './jsonValue';
import { indexedContinueFromGateway } from './continueCatalog';
import { openIndexedDbPersistence } from './index';
import { MatchPersistenceCoordinator } from './matchCoordinator';
import { presetForModality, variantForModality, type ModalityId } from './modality';
import { suecaNearEndState } from './regulatoryDrive';
import { reconcileTerminalSlot } from './terminalReconcile';
import type { MatchIdentity, ModalityCounters } from './types';

function configFor(modalityId: ModalityId) {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    multiplayerEnabled: false
  };
}

function terminalState() {
  return {
    isGameOver: true,
    players: [{ name: 'Ana', hand: [] as unknown[], team: 1 }],
    gameScore: { team1: 4, team2: 1 },
    matchResult: { kind: 'team' as const, winnerTeam: 1 as const, draw: false }
  };
}

function zeros(): ModalityCounters {
  return { completed: 0, wins: 0, losses: 0, abandoned: 0, sharedWins: 0 };
}

function check(id: string, condition: boolean, detail = ''): void {
  if (!condition) throw new Error(`${id} ${detail}`.trim());
}

async function openWriter(databaseName: string, writerId: string): Promise<PersistenceGateway> {
  const gateway = await openIndexedDbPersistence({ databaseName, writerId });
  await gateway.acquireWriter();
  return gateway;
}

async function dropAuthority(gateway: PersistenceGateway, matchId: string): Promise<void> {
  await gateway.backend.run('readwrite', async (tx) => {
    const match = await tx.get<MatchIdentity>('matches', matchId);
    if (!match) throw new Error('missing match');
    delete match.resultAuthority;
    await tx.put('matches', match as unknown as Record<string, unknown>);
  });
}

async function counters(gateway: PersistenceGateway, modalityId: ModalityId): Promise<ModalityCounters> {
  const stats = await gateway.readStatistics();
  return stats?.byModality[modalityId] ?? zeros();
}

/**
 * L01–L12 on a real IndexedDB database. Does not open the product database.
 */
export async function runLegacyReconcileProbe(databaseName: string): Promise<Record<string, boolean>> {
  const matrix: Record<string, boolean> = {};
  const gateway = await openWriter(databaseName, 'f35a-probe');
  try {
    const identified = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: terminalState()
    });
    recordMatchHistory({
      id: identified.matchId,
      gameVariant: 'sueca',
      players: [{ index: 0, name: 'Ana' }],
      localPlayerIndex: 0,
      playerWon: true,
      finalScores: { team1: 4, team2: 1 },
      summary: 'Nós · 4-1'
    });
    check('L01', (await reconcileTerminalSlot(gateway, 'sueca', loadMatchHistory())).status === 'archived-legacy');
    check('L01', (await counters(gateway, 'sueca')).completed === 0);
    matrix.L01 = true;

    const fresh = await gateway.beginMatch({
      modalityId: 'hearts',
      config: configFor('hearts'),
      state: terminalState()
    });
    check('L02', (await gateway.readMatch(fresh.matchId))?.resultAuthority === 'indexed-exclusive');
    const once = await reconcileTerminalSlot(gateway, 'hearts', []);
    check('L02', once.status === 'completed' && 'already' in once && once.already === false);
    check('L02', (await counters(gateway, 'hearts')).completed === 1);
    check('L02', (await reconcileTerminalSlot(gateway, 'hearts', [])).status === 'missing');
    check('L02', (await counters(gateway, 'hearts')).completed === 1);
    matrix.L02 = true;

    const unknown = await gateway.beginMatch({
      modalityId: 'spades-normal',
      config: configFor('spades-normal'),
      state: terminalState()
    });
    await dropAuthority(gateway, unknown.matchId);
    await gateway.pin('spades-normal');
    recordGameResult('spades', true);
    const legacyBefore = loadLocalStats().gamesPlayed;
    const archived = await reconcileTerminalSlot(gateway, 'spades-normal', loadMatchHistory());
    check('L03', archived.status === 'archived-ambiguous');
    check('L03', (await counters(gateway, 'spades-normal')).completed === 0);
    check('L03', (await counters(gateway, 'spades-normal')).wins === 0);
    check('L03', (await counters(gateway, 'spades-normal')).losses === 0);
    check('L03', (await counters(gateway, 'spades-normal')).abandoned === 0);
    check('L03', (await counters(gateway, 'spades-normal')).sharedWins === 0);
    check('L03', (await gateway.readCompletion(unknown.matchId)) == null);
    check('L06', loadLocalStats().gamesPlayed === legacyBefore);
    const kept = await gateway.readMatch(unknown.matchId);
    check('L10', kept?.reconciliation === 'ambiguous' && kept.preservedState != null);
    check('L10', toJson(kept?.preservedState) != null);
    matrix.L03 = true;
    matrix.L06 = true;
    matrix.L10 = true;

    check('L04', (await reconcileTerminalSlot(gateway, 'spades-normal', [])).status === 'missing');
    let refused = false;
    try {
      await gateway.finishMatch({
        matchId: unknown.matchId,
        expectedRevision: 1,
        state: terminalState(),
        result: {
          resultKind: 'team',
          winner: 1,
          localPlayerWon: true,
          finalScores: { team1: 4, team2: 1 },
          summary: 'again'
        },
        allowCompletedWithoutRecord: true
      });
    } catch (error) {
      refused = error instanceof ExclusiveLifecycleError;
    }
    check('L04', refused);
    check('L04', (await counters(gateway, 'spades-normal')).completed === 0);
    matrix.L04 = true;

    check('L07', (await gateway.readActive('spades-normal')) == null);
    check('L09', (await gateway.readPin('spades-normal')) == null);
    const catalog = await indexedContinueFromGateway(gateway);
    check('L09', catalog.pins.every((row) => row.matchId !== unknown.matchId));
    check('L09', catalog.active.every((row) => row.matchId !== unknown.matchId));
    const coordinator = new MatchPersistenceCoordinator(gateway);
    const opened = await coordinator.openMatch({
      config: configFor('spades-normal'),
      state: { fresh: true }
    });
    check('L08', opened.status === 'opened');
    if (opened.status === 'opened') {
      await coordinator.finish(
        { isGameOver: true },
        {
          resultKind: 'team',
          winner: 1,
          localPlayerWon: true,
          finalScores: { team1: 4, team2: 1 },
          summary: 'new'
        }
      );
      check('L08', (await counters(gateway, 'spades-normal')).completed === 1);
      check('L08', (await gateway.readCompletion(unknown.matchId)) == null);
    }
    matrix.L07 = true;
    matrix.L08 = true;
    matrix.L09 = true;

    const retry = await gateway.beginMatch({
      modalityId: 'king-normal',
      config: configFor('king-normal'),
      state: terminalState()
    });
    await dropAuthority(gateway, retry.matchId);
    gateway.backend.failAfterPuts = 0;
    let failed = false;
    try {
      await reconcileTerminalSlot(gateway, 'king-normal', []);
    } catch {
      failed = true;
    }
    gateway.backend.failAfterPuts = null;
    check('L11', failed);
    check('L11', (await gateway.readMatch(retry.matchId))?.lifecycleStatus === 'active');
    check('L11', (await counters(gateway, 'king-normal')).completed === 0);
    check('L11', (await reconcileTerminalSlot(gateway, 'king-normal', [])).status === 'archived-ambiguous');
    check('L11', (await counters(gateway, 'king-normal')).completed === 0);
    matrix.L11 = true;

    await gateway.releaseWriter();
    gateway.backend.close();
    const reloaded = await openWriter(databaseName, 'f35a-reload');
    check('L05', (await reloaded.readMatch(unknown.matchId))?.reconciliation === 'ambiguous');
    check('L05', (await reloaded.readActive('spades-normal')) == null);
    check('L05', (await counters(reloaded, 'spades-normal')).completed === 1);
    check('L05', (await counters(reloaded, 'king-normal')).completed === 0);
    matrix.L05 = true;
    await reloaded.releaseWriter();
    reloaded.backend.close();

    const untouchedName = `${databaseName}-untouched`;
    const untouched = await openIndexedDbPersistence({
      databaseName: untouchedName,
      writerId: 'f35a-untouched'
    });
    const isolated = new MatchPersistenceCoordinator(
      await openIndexedDbPersistence({ isolated: true, writerId: 'f35a-isolated' })
    );
    const fixture = await isolated.openMatch({ config: configFor('sueca'), state: { fixture: true } });
    check('L12', fixture.status === 'opened');
    check('L12', isolated.gateway.backend.kind === 'memory');
    check('L12', (await untouched.readActive('sueca')) == null);
    check('L12', authorValidationRequested() === false);
    const authorDb: string = AUTHOR_VALIDATION_DB;
    check('L12', authorDb !== 'suecaoPersistence');
    const near = suecaNearEndState(['Ana', 'Bruno', 'Carla', 'Duarte'], {
      playDirection: 'right',
      aiDifficulty: 'medium',
      rulesPresetId: 'sueca-pt-normal'
    });
    check('L12', near != null && near.isGameOver === false && near.players[0]?.hand.length === 1);
    matrix.L12 = true;
    await isolated.dispose();
    untouched.backend.close();
    await deleteIndexedDb(untouchedName);
    await deleteIndexedDb(databaseName);
    return matrix;
  } catch (error) {
    try {
      await gateway.releaseWriter();
    } catch {
      /* the failed probe still closes */
    }
    gateway.backend.close();
    throw error;
  }
}
