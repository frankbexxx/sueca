import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryBackend } from './backend';
import { Game } from '../models/Game';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingPtGame, getKingPtState } from '../models/games/KingPtGame';
import { SpadesGame } from '../models/games/SpadesGame';
import { KING_TOTAL_GAMES } from '../models/games/king/kingContracts';
import { completionFromEngine } from './completionPayload';
import { indexedContinueFromGateway } from './continueCatalog';
import {
  ExclusiveLifecycleError,
  NotWriterError,
  StaleRevisionError,
  StaleWriterError
} from './errors';
import { PersistenceGateway } from './gateway';
import { MatchPersistenceCoordinator } from './matchCoordinator';
import { emptyCounter } from './legacyMigration';
import { MODALITY_IDS, presetForModality, variantForModality, type ModalityId } from './modality';
import {
  mergeFinishedHistory,
  presentStatistics,
  visibleFinishedHistory
} from './presentedStatistics';
import { legacyMatchEvidence, reconcileTerminalSlot } from './terminalReconcile';
import { openMemoryPersistence } from './index';
import type { GameState } from '../types/game';
import { loadLocalStats } from '../services/gameSessionStorage';
import { loadMatchHistory, recordMatchHistory } from '../services/matchHistoryStorage';

const names = ['Ana', 'Bruno', 'Carla', 'Duarte'];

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
    finalScores: { team1: localPlayerWon ? 4 : 1, team2: localPlayerWon ? 1 : 4 },
    summary
  };
}

async function writer(databaseName = 'completion'): Promise<PersistenceGateway> {
  const gateway = openMemoryPersistence({ databaseName, writerId: 'owner' });
  await gateway.acquireWriter();
  return gateway;
}

async function open(gateway: PersistenceGateway, modalityId: ModalityId, state: unknown) {
  return gateway.beginMatch({ modalityId, config: configFor(modalityId), state });
}

describe('F3.5 transactional completion', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('I01 I02 I03 I12 one completion per match, and equal results stay distinct', async () => {
    const gateway = await writer();
    const first = await open(gateway, 'sueca', { deal: 1 });
    const done = await gateway.finishMatch({
      matchId: first.matchId,
      expectedRevision: 1,
      state: { isGameOver: true },
      result: resultOf('same', true)
    });
    const again = await gateway.finishMatch({
      matchId: first.matchId,
      expectedRevision: 9,
      state: { isGameOver: true },
      result: resultOf('other', false)
    });
    expect(done.already).toBe(false);
    expect(again.already).toBe(true);
    expect(again.record.summary).toBe('same');
    expect(await gateway.listCompletions()).toHaveLength(1);
    const second = await open(gateway, 'hearts', { deal: 1 });
    await gateway.finishMatch({
      matchId: second.matchId,
      expectedRevision: 1,
      state: { isGameOver: true },
      result: resultOf('same', true)
    });
    expect(first.matchId).not.toBe(second.matchId);
    expect(await gateway.listCompletions()).toHaveLength(2);
    expect((await gateway.readStatistics())?.byModality.sueca.completed).toBe(1);
    expect((await gateway.readStatistics())?.byModality.hearts.completed).toBe(1);
  });

  it('I04 I05 I06 I07 a failed transaction rolls back and the retry counts once', async () => {
    const gateway = await writer('rollback');
    const created = await open(gateway, 'sueca', { live: true });
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
    gateway.backend.failAfterPuts = 1;
    await expect(
      gateway.finishMatch({
        matchId: created.matchId,
        expectedRevision: 1,
        state: { isGameOver: true },
        result: resultOf('pending', true)
      })
    ).rejects.toThrow(/injected-write-failure/);
    expect((await gateway.readMatch(created.matchId))?.revision).toBe(1);
    expect((await gateway.readMatch(created.matchId))?.lifecycleStatus).toBe('active');
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
    expect(await gateway.readStatistics()).toBeUndefined();
    expect((await gateway.readActive('sueca'))?.state).toEqual({ live: true });
    gateway.backend.failAfterPuts = null;
    const finished = await gateway.finishMatch({
      matchId: created.matchId,
      expectedRevision: 1,
      state: { isGameOver: true, score: 4 },
      result: resultOf('kept', true)
    });
    const repeated = await gateway.finishMatch({
      matchId: created.matchId,
      expectedRevision: 1,
      state: { isGameOver: true },
      result: resultOf('duplicate', false)
    });
    expect(finished.already).toBe(false);
    expect(repeated.already).toBe(true);
    expect(repeated.record.summary).toBe('kept');
    expect((await gateway.readStatistics())?.byModality.sueca).toEqual({
      ...emptyCounter(),
      completed: 1,
      wins: 1
    });
    expect(await gateway.readActive('sueca')).toBeUndefined();
  });

  it('I08 I09 I10 a stale revision or a foreign epoch does not complete', async () => {
    const backend = new MemoryBackend('fences');
    const owner = new PersistenceGateway(backend, 'owner', () => 1_700_000_000_000, false);
    const other = new PersistenceGateway(backend, 'other', () => 1_700_000_000_000, false);
    await owner.acquireWriter();
    const created = await open(owner, 'spades-normal', { live: true });
    await owner.commitActive({
      modalityId: 'spades-normal',
      expectedRevision: 1,
      state: { later: true }
    });
    await expect(
      owner.finishMatch({
        matchId: created.matchId,
        expectedRevision: 1,
        state: { isGameOver: true },
        result: resultOf('stale')
      })
    ).rejects.toBeInstanceOf(StaleRevisionError);
    expect(await owner.readCompletion(created.matchId)).toBeUndefined();
    expect((await other.acquireWriter()).role).toBe('reader');
    await expect(
      other.finishMatch({
        matchId: created.matchId,
        expectedRevision: 2,
        state: { isGameOver: true },
        result: resultOf('stolen')
      })
    ).rejects.toBeInstanceOf(NotWriterError);
    const thief = new PersistenceGateway(backend, 'thief', () => 1_700_000_000_000, false);
    expect((await thief.acquireWriter({ takeover: true })).role).toBe('writer');
    await expect(
      owner.finishMatch({
        matchId: created.matchId,
        expectedRevision: 2,
        state: { isGameOver: true },
        result: resultOf('expired')
      })
    ).rejects.toBeInstanceOf(StaleWriterError);
    expect(await owner.readCompletion(created.matchId)).toBeUndefined();
    const finished = await thief.finishMatch({
      matchId: created.matchId,
      expectedRevision: 2,
      state: { isGameOver: true },
      result: resultOf('current', true)
    });
    expect(finished.already).toBe(false);
    expect(await owner.listCompletions()).toHaveLength(1);
  });

  it('I11 I13 I15 I29 history and totals do not use the display cap or count the legacy base twice', async () => {
    const legacy = loadLocalStats();
    legacy.gamesPlayed = 40;
    legacy.wins = 10;
    const projection = {
      id: 'projection' as const,
      schemaVersion: 1 as const,
      legacyBaseline: { gamesPlayed: 40, wins: 10, byVariant: legacy.byVariant },
      byModality: {
        sueca: { ...emptyCounter(), completed: 1, wins: 1 },
        hearts: emptyCounter(),
        'spades-normal': emptyCounter(),
        'spades-nil': emptyCounter(),
        'king-normal': emptyCounter(),
        'king-synthetic': emptyCounter()
      },
      sealedAt: null
    };
    const presented = presentStatistics(legacy, projection);
    expect(presented.gamesPlayed).toBe(41);
    expect(presented.wins).toBe(11);
    expect(presented.byVariant.sueca.played).toBe(legacy.byVariant.sueca.played + 1);
    expect(presented.byVariant.king.played).toBe(legacy.byVariant.king.played);
    recordMatchHistory({
      id: 'legacy-row',
      gameVariant: 'sueca',
      players: names.map((name, index) => ({ index, name })),
      localPlayerIndex: 0,
      playerWon: true,
      finalScores: { team1: 4, team2: 0 },
      summary: 'legacy'
    });
    const completions = [
      {
        matchId: 'legacy-row',
        modalityId: 'sueca' as const,
        completedAt: '2026-12-14T00:00:00.000Z',
        revision: 1,
        resultKind: 'team' as const,
        winner: 1,
        localPlayerWon: true,
        finalScores: { team1: 4, team2: 0 },
        summary: 'same-id'
      },
      {
        matchId: 'indexed-only',
        modalityId: 'hearts' as const,
        completedAt: '2026-12-14T01:00:00.000Z',
        revision: 1,
        resultKind: 'individual' as const,
        winner: 0,
        localPlayerWon: true,
        finalScores: { players: [1, 2, 3, 4] },
        summary: 'indexed'
      }
    ];
    const merged = mergeFinishedHistory(loadMatchHistory(), completions);
    expect(merged.filter((row) => row.id === 'legacy-row')).toHaveLength(1);
    expect(merged.some((row) => row.id === 'indexed-only' && row.source === 'indexeddb')).toBe(true);
    const visible = visibleFinishedHistory(merged, 0);
    expect(visible.some((row) => row.id === 'indexed-only')).toBe(true);
    expect(presented.gamesPlayed).not.toBe(visible.length);
  });

  it('I14 I16 I17 I18 I19 I20 modality counters, shared wins and exclusive abandon', async () => {
    const gateway = await writer('counters');
    for (const modalityId of MODALITY_IDS) {
      const created = await open(gateway, modalityId, { live: modalityId });
      const shared = modalityId === 'king-normal';
      const localLoss = modalityId === 'king-synthetic';
      await gateway.finishMatch({
        matchId: created.matchId,
        expectedRevision: 1,
        state: { isGameOver: true },
        result: shared
          ? {
              resultKind: 'individual',
              winner: null,
              tiedSeats: [0, 2],
              localPlayerWon: true,
              finalScores: { players: [10, 0, 10, 0] },
              summary: 'shared'
            }
          : localLoss
            ? {
                resultKind: 'individual',
                winner: null,
                tiedSeats: [1, 3],
                localPlayerWon: false,
                finalScores: { players: [0, 10, 0, 10] },
                summary: 'others'
              }
            : resultOf(modalityId, true)
      });
    }
    const stats = await gateway.readStatistics();
    expect(stats?.byModality.sueca).toMatchObject({ completed: 1, wins: 1, losses: 0 });
    expect(stats?.byModality['king-normal']).toEqual({
      ...emptyCounter(),
      completed: 1,
      wins: 1,
      sharedWins: 1
    });
    expect(stats?.byModality['king-synthetic']).toEqual({
      ...emptyCounter(),
      completed: 1,
      losses: 1
    });
    const global = MODALITY_IDS.reduce(
      (sum, modalityId) => sum + (stats?.byModality[modalityId].completed ?? 0),
      0
    );
    expect(global).toBe(6);
    const abandoned = await open(gateway, 'hearts', { left: true });
    await gateway.abandonMatch(abandoned.matchId, 'explicit');
    const secondAbandon = await gateway.abandonMatch(abandoned.matchId, 'explicit');
    expect(secondAbandon.matchId).toBe(abandoned.matchId);
    expect((await gateway.readStatistics())?.byModality.hearts).toMatchObject({
      completed: 1,
      abandoned: 1,
      wins: 1,
      losses: 0
    });
    await expect(gateway.completeMatch(abandoned.matchId, resultOf('no'))).rejects.toBeInstanceOf(
      ExclusiveLifecycleError
    );
    const finished = await gateway.readCompletion(
      (await gateway.listCompletions()).find((row) => row.modalityId === 'sueca')!.matchId
    );
    await expect(gateway.abandonMatch(finished!.matchId)).rejects.toBeInstanceOf(ExclusiveLifecycleError);
  });

  it('I21 I22 cancel leaves the match, and confirmation abandons it without a loss', async () => {
    const gateway = await writer('replace');
    const coordinator = new MatchPersistenceCoordinator(gateway);
    const first = await coordinator.openMatch({ config: configFor('spades-nil'), state: { old: true } });
    const cancelled = await coordinator.openMatch({
      config: configFor('spades-nil'),
      state: { next: true }
    });
    expect(cancelled.status).toBe('needs-confirmation');
    if (first.status !== 'opened') throw new Error('missing match');
    expect(await gateway.readAbandon(first.matchId)).toBeUndefined();
    const replaced = await coordinator.openMatch({
      config: configFor('spades-nil'),
      state: { next: true },
      confirmReplace: true
    });
    expect(replaced.status).toBe('opened');
    expect((await gateway.readAbandon(first.matchId))?.reason).toBe('new-match');
    expect(await gateway.readCompletion(first.matchId)).toBeUndefined();
    expect((await gateway.readStatistics())?.byModality['spades-nil']).toMatchObject({
      completed: 0,
      wins: 0,
      losses: 0,
      abandoned: 1
    });
    await coordinator.dispose();
  });

  it('I23 I24 I25 I26 a finished or abandoned pin is not playable, and a new match can start', async () => {
    const gateway = await writer('pins');
    const finished = await open(gateway, 'sueca', { live: true });
    await gateway.pin('sueca');
    await gateway.finishMatch({
      matchId: finished.matchId,
      expectedRevision: 1,
      state: { isGameOver: true, players: [] },
      result: resultOf('done', true)
    });
    expect(await gateway.readPin('sueca')).toBeUndefined();
    expect(await gateway.readCompletion(finished.matchId)).toBeTruthy();
    const next = await open(gateway, 'sueca', { fresh: true });
    expect(next.matchId).not.toBe(finished.matchId);
    const left = await open(gateway, 'hearts', { live: true });
    await gateway.pin('hearts');
    await gateway.abandonMatch(left.matchId);
    expect(await gateway.readPin('hearts')).toBeUndefined();
    expect(await gateway.readCompletion(left.matchId)).toBeUndefined();
    const held = await open(gateway, 'king-normal', {
      isGameOver: true,
      players: names.map((name, index) => ({ name, hand: [], team: index % 2 === 0 ? 1 : 2 })),
      matchResult: null
    });
    const catalog = await indexedContinueFromGateway(gateway);
    expect(catalog.active.find((row) => row.matchId === held.matchId)?.playable).toBe(false);
    const unresolved = await reconcileTerminalSlot(gateway, 'king-normal', []);
    expect(unresolved.status).toBe('archived-unresolved');
    expect(await gateway.readActive('king-normal')).toBeUndefined();
    expect(await gateway.readCompletion(held.matchId)).toBeUndefined();
    expect((await gateway.readStatistics())?.byModality['king-normal']).toEqual({
      completed: 0,
      wins: 0,
      losses: 0,
      abandoned: 0,
      sharedWins: 0
    });
  });

  it('I27 I28 an exact legacy id is not counted again, and a similar score is not imported', async () => {
    const gateway = await writer('legacy-id');
    const created = await open(gateway, 'sueca', {
      isGameOver: true,
      players: [{ name: 'Ana', hand: [], team: 1 }],
      gameScore: { team1: 4, team2: 1 },
      matchResult: { kind: 'team', winnerTeam: 1, draw: false }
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
    recordMatchHistory({
      id: 'other-match',
      gameVariant: 'sueca',
      players: [{ index: 0, name: 'Ana' }],
      localPlayerIndex: 0,
      playerWon: true,
      finalScores: { team1: 4, team2: 1 },
      summary: 'Nós · 4-1'
    });
    expect(legacyMatchEvidence(created.matchId, loadMatchHistory())).toBe(true);
    expect(legacyMatchEvidence('other-match', [{ id: 'nope' }])).toBe(false);
    const archived = await reconcileTerminalSlot(gateway, 'sueca', loadMatchHistory());
    expect(archived.status).toBe('archived-legacy');
    expect((await gateway.readStatistics())?.byModality.sueca.completed ?? 0).toBe(0);
    expect(await gateway.readActive('sueca')).toBeUndefined();
    const ambiguous = await open(gateway, 'hearts', {
      isGameOver: true,
      players: [{ name: 'Ana', hand: [] }],
      gameScore: { team1: 4, team2: 1 }
    });
    const held = await reconcileTerminalSlot(gateway, 'hearts', loadMatchHistory());
    expect(held.status).toBe('archived-unresolved');
    expect(ambiguous.matchId).not.toBe('other-match');
    expect(await gateway.readCompletion(ambiguous.matchId)).toBeUndefined();
    expect(await gateway.readActive('hearts')).toBeUndefined();
    expect((await gateway.readStatistics())?.byModality.hearts.completed ?? 0).toBe(0);
    expect(loadMatchHistory().some((row) => row.id === 'other-match')).toBe(true);
  });

  it('keeps a completed match that has no record and no engine result', async () => {
    const gateway = await writer('hole');
    const created = await open(gateway, 'spades-normal', { isGameOver: true });
    expect(await gateway.vacateTerminalSlot('spades-normal')).toBe(true);
    expect(await gateway.readCompletion(created.matchId)).toBeUndefined();
    expect((await gateway.readMatch(created.matchId))?.lifecycleStatus).toBe('completed');
    const holes = [];
    for (const match of await gateway.listMatches()) {
      if (match.lifecycleStatus === 'completed' && !(await gateway.readCompletion(match.matchId))) {
        holes.push(match.matchId);
      }
    }
    expect(holes).toEqual([created.matchId]);
    expect(await reconcileTerminalSlot(gateway, 'spades-normal', [])).toEqual({ status: 'missing' });
    expect(await gateway.readStatistics()).toBeUndefined();
    const next = await open(gateway, 'spades-normal', { fresh: true });
    expect(next.matchId).not.toBe(created.matchId);
  });

  it('I30 a fixture coordinator does not write the product database', async () => {
    const product = openMemoryPersistence({ databaseName: 'suecaoPersistence' });
    const isolated = new MatchPersistenceCoordinator(
      openMemoryPersistence({ databaseName: 'suecaoPersistence-isolated', isolated: true })
    );
    const opened = await isolated.openMatch({ config: configFor('sueca'), state: { fixture: true } });
    if (opened.status !== 'opened') throw new Error('fixture did not open');
    await isolated.finish({ isGameOver: true }, resultOf('fixture', true));
    expect(await isolated.gateway.readCompletion(opened.matchId)).toBeTruthy();
    expect(await product.readActive('sueca')).toBeUndefined();
    expect(await product.readStatistics()).toBeUndefined();
    expect(loadLocalStats().gamesPlayed).toBe(0);
    await isolated.dispose();
    const source = readFileSync(join(process.cwd(), 'src/components/GameBoard.tsx'), 'utf8');
    const finishAt = source.indexOf('coordinatorRef.current.finish(');
    const legacyAt = source.indexOf('recordMatchHistory(');
    expect(finishAt).toBeGreaterThan(-1);
    expect(finishAt).toBeLessThan(legacyAt);
    expect(source.includes('resolveMatchCompletionId')).toBe(true);
  });
});

describe('F3.5 regulatory conclusions', () => {
  it('records one Sueca win, and a 60-60 multiplier, from the engine', async () => {
    const gateway = await writer('sueca-engine');
    const game = new Game(names);
    game.startRound();
    const internal = game as unknown as { state: GameState; endRound: () => void };
    internal.state.scores = { team1: 60, team2: 60 };
    internal.endRound();
    expect(internal.state.pendingRoundMultiplier).toBe(2);
    expect(internal.state.isGameOver).toBe(false);
    expect(internal.state.matchResult ?? null).toBeNull();
    internal.state.scores = { team1: 91, team2: 29 };
    internal.state.gameScore = { team1: 0, team2: 0 };
    internal.endRound();
    expect(internal.state.isGameOver).toBe(true);
    expect(internal.state.gameScore.team1).toBe(4);
    expect(internal.state.matchResult).toEqual({ kind: 'team', winnerTeam: 1, draw: false });
    const created = await open(gateway, 'sueca', internal.state);
    const result = internal.state.matchResult;
    if (!result) throw new Error('missing result');
    await gateway.finishMatch({
      matchId: created.matchId,
      expectedRevision: 1,
      state: internal.state,
      result: completionFromEngine({
        modalityId: 'sueca',
        result,
        localPlayerIndex: 0,
        localTeam: 1,
        finalScores: { team1: internal.state.gameScore.team1, team2: internal.state.gameScore.team2 },
        summary: 'sueca'
      })
    });
    expect((await gateway.readStatistics())?.byModality.sueca.wins).toBe(1);
    expect(await gateway.listCompletions()).toHaveLength(1);
  });

  it('records a Hearts moon that ends, and does not complete a tied score', async () => {
    const gateway = await writer('hearts-engine');
    const game = new HeartsGame();
    game.initialize(names, { rulesPresetId: 'hearts-us-normal' });
    const internal = game as unknown as {
      state: GameState;
      endRound: (s: GameState) => void;
    };
    const tied = getHeartsState(internal.state);
    tied.playerScores = [100, 40, 100, 40];
    tied.roundPoints = [0, 0, 0, 0];
    internal.state.variantState = { ...internal.state.variantState, hearts: tied };
    internal.endRound(internal.state);
    expect(internal.state.isGameOver).toBe(false);
    const moon = new HeartsGame();
    moon.initialize(names, { rulesPresetId: 'hearts-us-normal' });
    const moonInternal = moon as unknown as {
      state: GameState;
      endRound: (s: GameState) => void;
    };
    const hearts = getHeartsState(moonInternal.state);
    hearts.playerScores = [10, 90, 80, 70];
    hearts.roundPoints = [0, 26, 0, 0];
    moonInternal.state.variantState = { ...moonInternal.state.variantState, hearts };
    moonInternal.state.players.forEach((player) => {
      player.hand = [];
    });
    moonInternal.endRound(moonInternal.state);
    const after = getHeartsState(moon.getCurrentState());
    expect(after.lastRoundDeltas).toEqual([26, 0, 26, 26]);
    expect(moonInternal.state.isGameOver).toBe(true);
    expect(moonInternal.state.matchResult).toEqual({
      kind: 'individual',
      winnerSeats: [0],
      draw: false
    });
    const created = await open(gateway, 'hearts', moonInternal.state);
    const result = moonInternal.state.matchResult;
    if (!result) throw new Error('missing result');
    await gateway.finishMatch({
      matchId: created.matchId,
      expectedRevision: 1,
      state: moonInternal.state,
      result: completionFromEngine({
        modalityId: 'hearts',
        result,
        localPlayerIndex: 0,
        localTeam: null,
        finalScores: { players: [...after.playerScores] },
        summary: 'moon'
      })
    });
    expect((await gateway.readCompletion(created.matchId))?.localPlayerWon).toBe(true);
    expect(await gateway.listCompletions()).toHaveLength(1);
  });

  it('records Spades bags and a Nil bonus from the engine', async () => {
    const gateway = await writer('spades-engine');
    const normal = finishSpades(
      { team1: 600, team2: 200 },
      { team1Bid: 1, team1Tricks: 11, team2Bid: 5, team2Tricks: 2, team1Bags: 0, team2Bags: 0 }
    );
    expect(normal.isGameOver).toBe(true);
    const normalSpades = normal.variantState?.spades as { team1Bags: number };
    expect(normal.gameScore.team1).toBe(520);
    expect(normalSpades.team1Bags).toBe(0);
    const nil = finishSpades(
      { team1: 400, team2: 200 },
      { team1Bid: 5, team1Tricks: 5, team2Bid: 5, team2Tricks: 5, team1Bags: 0, team2Bags: 0 },
      { bidType: 'nil', tricks: 0 }
    );
    expect(nil.isGameOver).toBe(true);
    expect(nil.matchResult).toEqual({ kind: 'team', winnerTeam: 1, draw: false });
    const blind = finishSpades(
      { team1: 300, team2: 200 },
      { team1Bid: 4, team1Tricks: 4, team2Bid: 5, team2Tricks: 5, team1Bags: 0, team2Bags: 0 },
      { bidType: 'blindNil', tricks: 0 }
    );
    expect(blind.gameScore.team1).toBeGreaterThan(250);
    const created = await open(gateway, 'spades-nil', nil);
    const result = nil.matchResult;
    if (!result) throw new Error('missing result');
    await gateway.finishMatch({
      matchId: created.matchId,
      expectedRevision: 1,
      state: nil,
      result: completionFromEngine({
        modalityId: 'spades-nil',
        result,
        localPlayerIndex: 0,
        localTeam: 1,
        finalScores: { team1: nil.gameScore.team1, team2: nil.gameScore.team2 },
        summary: 'nil'
      })
    });
    expect((await gateway.readStatistics())?.byModality['spades-nil'].completed).toBe(1);
    expect(normal.matchResult).toEqual({ kind: 'team', winnerTeam: 1, draw: false });
    expect(blind.matchResult?.kind).toBe('team');
  });

  it('records one King win and one shared local win without a second conclusion', async () => {
    const gateway = await writer('king-engine');
    const unique = finishKing([10, 20, 30, 80], 'king-pt-normal');
    const shared = finishKing([80, 10, 80, 5], 'king-pt-synthetic');
    expect(unique.matchResult).toEqual({ kind: 'individual', winnerSeats: [3], draw: false });
    expect(shared.matchResult).toEqual({ kind: 'individual', winnerSeats: [0, 2], draw: true });
    const normal = await open(gateway, 'king-normal', unique);
    const synthetic = await open(gateway, 'king-synthetic', shared);
    const uniqueResult = unique.matchResult;
    const sharedResult = shared.matchResult;
    if (!uniqueResult || !sharedResult) throw new Error('missing result');
    await gateway.finishMatch({
      matchId: normal.matchId,
      expectedRevision: 1,
      state: unique,
      result: completionFromEngine({
        modalityId: 'king-normal',
        result: uniqueResult,
        localPlayerIndex: 3,
        localTeam: null,
        finalScores: { players: [10, 20, 30, 80] },
        summary: 'king'
      })
    });
    await gateway.finishMatch({
      matchId: synthetic.matchId,
      expectedRevision: 1,
      state: shared,
      result: completionFromEngine({
        modalityId: 'king-synthetic',
        result: sharedResult,
        localPlayerIndex: 0,
        localTeam: null,
        finalScores: { players: [80, 10, 80, 5] },
        summary: 'shared'
      })
    });
    await gateway.finishMatch({
      matchId: synthetic.matchId,
      expectedRevision: 1,
      state: shared,
      result: completionFromEngine({
        modalityId: 'king-synthetic',
        result: sharedResult,
        localPlayerIndex: 0,
        localTeam: null,
        finalScores: { players: [80, 10, 80, 5] },
        summary: 'shared-again'
      })
    });
    expect((await gateway.readCompletion(synthetic.matchId))?.tiedSeats).toEqual([0, 2]);
    expect((await gateway.readCompletion(synthetic.matchId))?.localPlayerWon).toBe(true);
    expect((await gateway.readStatistics())?.byModality['king-synthetic']).toMatchObject({
      completed: 1,
      wins: 1,
      sharedWins: 1
    });
    expect((await gateway.readStatistics())?.byModality['king-normal'].wins).toBe(1);
    expect(await gateway.listCompletions()).toHaveLength(2);
  });
});

function finishKing(scores: number[], rulesPresetId: string): GameState {
  const game = new KingPtGame();
  game.initialize(names, { rulesPresetId });
  const internal = game as unknown as {
    state: GameState;
    advanceOrFinish: (king: ReturnType<typeof getKingPtState>) => void;
  };
  const king = getKingPtState(internal.state);
  king.gameIndex = KING_TOTAL_GAMES - 1;
  king.playerScores = [...scores];
  internal.advanceOrFinish(king);
  return internal.state;
}

function finishSpades(
  start: { team1: number; team2: number },
  bids: {
    team1Bid: number;
    team1Tricks: number;
    team2Bid: number;
    team2Tricks: number;
    team1Bags: number;
    team2Bags: number;
  },
  nil?: { bidType: 'nil' | 'blindNil'; tricks: number }
): GameState {
  const game = new SpadesGame();
  game.initialize(names, {});
  const internal = game as unknown as {
    state: GameState;
    endRound: (s: GameState) => void;
  };
  internal.state.gameScore = { ...start };
  const spades = internal.state.variantState?.spades as {
    team1Bid: number;
    team1Tricks: number;
    team2Bid: number;
    team2Tricks: number;
    team1Bags: number;
    team2Bags: number;
    playerBidTypes: string[];
    playerTricks: number[];
  };
  Object.assign(spades, bids);
  if (nil) {
    spades.playerBidTypes = [nil.bidType, 'normal', 'normal', 'normal'];
    spades.playerTricks = [nil.tricks, 0, 0, 0];
  }
  internal.endRound(internal.state);
  return internal.state;
}
