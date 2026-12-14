import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { SuecaGame } from '../models/games/SuecaGame';
import { devFixtureBlocksUserDataWrites } from '../dev/devFixtureIsolation';
import { blankLocalStats, loadLocalStats, recordGameResult } from '../services/gameSessionStorage';
import { loadMatchHistory, recordMatchHistory } from '../services/matchHistoryStorage';
import { authorValidationRequested, AUTHOR_VALIDATION_DB } from './authorValidation';
import { ExclusiveLifecycleError } from './errors';
import { PersistenceGateway } from './gateway';
import { toJson } from './jsonValue';
import { indexedContinueFromGateway } from './continueCatalog';
import { MatchPersistenceCoordinator } from './matchCoordinator';
import { presetForModality, variantForModality, type ModalityId } from './modality';
import { openMemoryPersistence } from './index';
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

async function writer(databaseName: string): Promise<PersistenceGateway> {
  const gateway = openMemoryPersistence({ databaseName, writerId: 'owner' });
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

function counters(gateway: PersistenceGateway, modalityId: ModalityId): Promise<ModalityCounters> {
  return gateway.readStatistics().then((stats) => stats?.byModality[modalityId] ?? zeros());
}

describe('F3.5A legacy completion reconciliation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('L01 a legacy result identified by matchId is not counted again', async () => {
    const gateway = await writer('l01');
    const created = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: terminalState()
    });
    recordMatchHistory({
      id: created.matchId,
      gameVariant: 'sueca',
      players: [{ index: 0, name: 'Ana' }],
      localPlayerIndex: 0,
      playerWon: true,
      finalScores: { team1: 4, team2: 1 },
      summary: 'Nós · 4-1'
    });
    const archived = await reconcileTerminalSlot(gateway, 'sueca', loadMatchHistory());
    expect(archived.status).toBe('archived-legacy');
    expect(await counters(gateway, 'sueca')).toEqual(zeros());
    expect((await gateway.readMatch(created.matchId))?.reconciliation).toBe('legacy-registered');
    expect(await gateway.readActive('sueca')).toBeUndefined();
  });

  it('L02 an indexed match that never wrote legacy completes once', async () => {
    const gateway = await writer('l02');
    const created = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: terminalState()
    });
    expect((await gateway.readMatch(created.matchId))?.resultAuthority).toBe('indexed-exclusive');
    const finished = await reconcileTerminalSlot(gateway, 'sueca', []);
    expect(finished).toEqual({ status: 'completed', matchId: created.matchId, already: false });
    expect(await counters(gateway, 'sueca')).toEqual({ ...zeros(), completed: 1, wins: 1 });
    expect(await reconcileTerminalSlot(gateway, 'sueca', [])).toEqual({ status: 'missing' });
    expect(await counters(gateway, 'sueca')).toEqual({ ...zeros(), completed: 1, wins: 1 });
  });

  it('L03 an unknown terminal result is archived without any counter', async () => {
    const gateway = await writer('l03');
    const state = terminalState();
    const created = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state
    });
    await dropAuthority(gateway, created.matchId);
    await gateway.pin('sueca');
    recordMatchHistory({
      id: 'fingerprint-other',
      gameVariant: 'sueca',
      players: [{ index: 0, name: 'Ana' }],
      localPlayerIndex: 0,
      playerWon: true,
      finalScores: { team1: 4, team2: 1 },
      summary: 'Nós · 4-1'
    });
    recordGameResult('sueca', true);
    const before = loadLocalStats().gamesPlayed;
    const archived = await reconcileTerminalSlot(gateway, 'sueca', loadMatchHistory());
    expect(archived).toEqual({
      status: 'archived-ambiguous',
      matchId: created.matchId,
      already: false
    });
    expect(await counters(gateway, 'sueca')).toEqual(zeros());
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
    expect(await gateway.readAbandon(created.matchId)).toBeUndefined();
    expect(loadLocalStats().gamesPlayed).toBe(before);
    expect(loadMatchHistory().some((row) => row.id === 'fingerprint-other')).toBe(true);
    const kept = await gateway.readMatch(created.matchId);
    expect(kept?.reconciliation).toBe('ambiguous');
    expect(kept?.preservedState).toEqual(toJson(state));
    expect(kept?.matchId).toBe(created.matchId);
  });

  it('L04 repeating an ambiguous result does not count', async () => {
    const gateway = await writer('l04');
    const created = await gateway.beginMatch({
      modalityId: 'hearts',
      config: configFor('hearts'),
      state: terminalState()
    });
    await dropAuthority(gateway, created.matchId);
    await reconcileTerminalSlot(gateway, 'hearts', []);
    expect(await reconcileTerminalSlot(gateway, 'hearts', [])).toEqual({ status: 'missing' });
    await expect(
      gateway.finishMatch({
        matchId: created.matchId,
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
      })
    ).rejects.toBeInstanceOf(ExclusiveLifecycleError);
    expect(await counters(gateway, 'hearts')).toEqual(zeros());
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
  });

  it('L05 a reloaded gateway keeps the archive and the counters', async () => {
    const gateway = await writer('l05');
    const state = terminalState();
    const created = await gateway.beginMatch({
      modalityId: 'spades-normal',
      config: configFor('spades-normal'),
      state
    });
    await dropAuthority(gateway, created.matchId);
    await reconcileTerminalSlot(gateway, 'spades-normal', []);
    await gateway.releaseWriter();
    const reloaded = new PersistenceGateway(gateway.backend, 'reloaded', Date.now, false);
    await reloaded.acquireWriter();
    const kept = await reloaded.readMatch(created.matchId);
    expect(kept?.reconciliation).toBe('ambiguous');
    expect(kept?.preservedState).toEqual(toJson(state));
    expect(await reloaded.readActive('spades-normal')).toBeUndefined();
    expect(await counters(reloaded, 'spades-normal')).toEqual(zeros());
    expect(await reconcileTerminalSlot(reloaded, 'spades-normal', [])).toEqual({ status: 'missing' });
  });

  it('L06 legacy totals stay unchanged', async () => {
    const gateway = await writer('l06');
    recordGameResult('king', true);
    recordGameResult('king', false);
    const before = loadLocalStats();
    const created = await gateway.beginMatch({
      modalityId: 'king-normal',
      config: configFor('king-normal'),
      state: terminalState()
    });
    await dropAuthority(gateway, created.matchId);
    await reconcileTerminalSlot(gateway, 'king-normal', []);
    expect(loadLocalStats()).toEqual(before);
    expect(await counters(gateway, 'king-normal')).toEqual(zeros());
  });

  it('L07 L08 L09 the modality is free, a new match can finish, and the old pin is not playable', async () => {
    const gateway = await writer('l07');
    const coordinator = new MatchPersistenceCoordinator(gateway);
    const created = await gateway.beginMatch({
      modalityId: 'sueca',
      config: configFor('sueca'),
      state: terminalState()
    });
    await dropAuthority(gateway, created.matchId);
    await gateway.pin('sueca');
    await reconcileTerminalSlot(gateway, 'sueca', []);
    expect(await gateway.readActive('sueca')).toBeUndefined();
    expect(await gateway.readPin('sueca')).toBeUndefined();
    const catalog = await indexedContinueFromGateway(gateway);
    expect(catalog.pins).toEqual([]);
    expect(catalog.active.find((row) => row.matchId === created.matchId)).toBeUndefined();
    const opened = await coordinator.openMatch({
      config: configFor('sueca'),
      state: { fresh: true }
    });
    expect(opened.status).toBe('opened');
    if (opened.status !== 'opened') return;
    expect(opened.matchId).not.toBe(created.matchId);
    await coordinator.finish({ isGameOver: true }, {
      resultKind: 'team',
      winner: 1,
      localPlayerWon: true,
      finalScores: { team1: 4, team2: 1 },
      summary: 'new'
    });
    expect(await counters(gateway, 'sueca')).toEqual({ ...zeros(), completed: 1, wins: 1 });
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
    expect(await gateway.readCompletion(opened.matchId)).toBeTruthy();
  });

  it('L10 keeps the snapshot and the unrelated legacy row', async () => {
    const gateway = await writer('l10');
    const state = terminalState();
    const created = await gateway.beginMatch({
      modalityId: 'spades-nil',
      config: configFor('spades-nil'),
      state
    });
    await dropAuthority(gateway, created.matchId);
    recordMatchHistory({
      id: 'unrelated-row',
      gameVariant: 'spades',
      players: [{ index: 0, name: 'Ana' }],
      localPlayerIndex: 0,
      playerWon: true,
      finalScores: { team1: 4, team2: 1 },
      summary: 'Nós · 4-1'
    });
    await reconcileTerminalSlot(gateway, 'spades-nil', loadMatchHistory());
    const kept = await gateway.readMatch(created.matchId);
    expect(kept?.lifecycleStatus).toBe('completed');
    expect(kept?.preservedState).toEqual(toJson(state));
    expect(kept?.reconciliation).toBe('ambiguous');
    expect(loadMatchHistory().map((row) => row.id)).toEqual(['unrelated-row']);
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
  });

  it('L11 a failed archive rolls back and the retry archives once', async () => {
    const gateway = await writer('l11');
    const created = await gateway.beginMatch({
      modalityId: 'king-synthetic',
      config: configFor('king-synthetic'),
      state: terminalState()
    });
    await dropAuthority(gateway, created.matchId);
    gateway.backend.failAfterPuts = 1;
    await expect(reconcileTerminalSlot(gateway, 'king-synthetic', [])).rejects.toThrow(
      'injected-write-failure'
    );
    gateway.backend.failAfterPuts = null;
    expect((await gateway.readMatch(created.matchId))?.lifecycleStatus).toBe('active');
    expect((await gateway.readMatch(created.matchId))?.reconciliation).toBeUndefined();
    expect(await gateway.readActive('king-synthetic')).toBeTruthy();
    expect(await counters(gateway, 'king-synthetic')).toEqual(zeros());
    const archived = await reconcileTerminalSlot(gateway, 'king-synthetic', []);
    expect(archived.status).toBe('archived-ambiguous');
    expect(await counters(gateway, 'king-synthetic')).toEqual(zeros());
    expect(await gateway.readActive('king-synthetic')).toBeUndefined();
    expect((await gateway.readMatch(created.matchId))?.reconciliation).toBe('ambiguous');
  });

  it('L12 a fixture and the author table do not write the product database', async () => {
    const product = openMemoryPersistence({ databaseName: 'suecaoPersistence' });
    const isolated = new MatchPersistenceCoordinator(
      openMemoryPersistence({ databaseName: 'suecaoPersistence-isolated', isolated: true })
    );
    const opened = await isolated.openMatch({
      config: configFor('sueca'),
      state: { fixture: true }
    });
    expect(opened.status).toBe('opened');
    expect(devFixtureBlocksUserDataWrites(true)).toBe(true);
    expect(authorValidationRequested()).toBe(false);
    expect(AUTHOR_VALIDATION_DB).not.toBe('suecaoPersistence');
    expect(await product.readActive('sueca')).toBeUndefined();
    expect(await product.readStatistics()).toBeUndefined();
    expect(blankLocalStats().gamesPlayed).toBe(0);
    const source = readFileSync(join(process.cwd(), 'src/components/GameBoard.tsx'), 'utf8');
    expect(source.includes('AUTHOR_VALIDATION_DB')).toBe(true);
    expect(source.includes("authorValidationRequested() ? [] : loadMatchHistory()")).toBe(true);
    await isolated.dispose();
  });

  it('builds a legal Sueca position on the last trick', async () => {
    const names = ['Ana', 'Bruno', 'Carla', 'Duarte'];
    const near = suecaNearEndState(names, {
      playDirection: 'right',
      aiDifficulty: 'medium',
      rulesPresetId: 'sueca-pt-normal'
    });
    expect(near).toBeTruthy();
    if (!near) return;
    expect(near.isGameOver).toBe(false);
    expect(near.currentPlayerIndex).toBe(0);
    expect(near.players[0]?.hand.length).toBe(1);
    expect(near.players.reduce((sum, player) => sum + player.hand.length, 0)).toBeLessThanOrEqual(4);
    const game = new SuecaGame();
    game.restoreState(near);
    expect(game.canPlayCard(game.getCurrentState(), 0, 0)).toBe(true);
    expect(game.playCard(game.getCurrentState(), 0, 0)).toBe(true);
    for (let guard = 0; guard < 20 && !game.getCurrentState().isGameOver; guard += 1) {
      const state = game.getCurrentState();
      if (state.waitingForTrickEnd) {
        game.finishTrick(state);
        continue;
      }
      if (state.waitingForRoundEnd) break;
      const seat = state.currentPlayerIndex;
      const hand = state.players[seat]?.hand ?? [];
      let played = false;
      for (let index = 0; index < hand.length; index += 1) {
        if (!game.canPlayCard(state, seat, index)) continue;
        played = game.playCard(state, seat, index);
        if (played) break;
      }
      if (!played) break;
    }
    expect(game.getCurrentState().isGameOver).toBe(true);
    expect(game.getCurrentState().matchResult).toBeTruthy();
  });
});
