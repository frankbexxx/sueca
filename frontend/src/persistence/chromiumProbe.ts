import { deleteIndexedDb } from './indexedDbBackend';
import { PersistenceQuotaError } from './errors';
import { openIndexedDbPersistence } from './index';
import type { PersistenceGateway } from './gateway';
import { MODALITY_IDS, presetForModality, variantForModality, type ModalityId } from './modality';

function configFor(modalityId: ModalityId) {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    multiplayerEnabled: false
  };
}

function sameScore() {
  return { gameScore: { team1: 4, team2: 0 }, round: 4 };
}

let client: PersistenceGateway | null = null;

function current(): PersistenceGateway {
  if (!client) throw new Error('persistence client is not connected');
  return client;
}

export async function connect(writerId: string, databaseName: string): Promise<{ backend: string }> {
  client?.backend.close();
  client = await openIndexedDbPersistence({ writerId, databaseName });
  return { backend: client.backend.kind };
}

export async function disconnect(): Promise<void> {
  client?.backend.close();
  client = null;
}

export async function resetDatabase(databaseName: string): Promise<void> {
  await disconnect();
  await deleteIndexedDb(databaseName);
}

export function armFailure(afterPuts: number | null, quota = false): void {
  const backend = current().backend;
  backend.failAfterPuts = afterPuts;
  backend.injectedWriteError = quota ? Object.assign(new Error('quota'), { name: 'QuotaExceededError' }) : null;
}

export async function invoke(op: string, payload: Record<string, unknown> = {}): Promise<{
  ok: boolean;
  name?: string;
  value?: unknown;
}> {
  try {
    const value = await dispatch(current(), op, payload);
    return { ok: true, value };
  } catch (error) {
    return { ok: false, name: error instanceof Error ? error.name : 'Error' };
  }
}

async function dispatch(gateway: PersistenceGateway, op: string, payload: Record<string, unknown>) {
  switch (op) {
    case 'acquire':
      return gateway.acquireWriter();
    case 'release':
      await gateway.releaseWriter();
      return { released: true };
    case 'begin':
      return gateway.beginMatch({
        modalityId: payload.modalityId as ModalityId,
        config: configFor(payload.modalityId as ModalityId),
        state: payload.state,
        confirmReplace: payload.confirmReplace === true
      });
    case 'commit':
      return gateway.commitActive({
        modalityId: payload.modalityId as ModalityId,
        expectedRevision: Number(payload.expectedRevision),
        state: payload.state
      });
    case 'pin':
      return gateway.pin(payload.modalityId as ModalityId);
    case 'restore':
      return gateway.restorePin(payload.modalityId as ModalityId, payload.confirmReplace === true);
    case 'complete':
      return gateway.completeMatch(String(payload.matchId), {
        resultKind: (payload.resultKind as 'team' | 'individual') ?? 'team',
        winner: (payload.winner as number | null) ?? null,
        ...(Array.isArray(payload.tiedSeats) ? { tiedSeats: payload.tiedSeats as number[] } : {}),
        localPlayerWon: payload.localPlayerWon === true,
        finalScores: (payload.finalScores as { team1?: number; team2?: number }) ?? {},
        summary: String(payload.summary ?? '')
      });
    case 'abandon':
      return gateway.abandonMatch(String(payload.matchId));
    case 'migrate':
      return gateway.migrate(payload.bundle as never);
    case 'readActive':
      return gateway.readActive(payload.modalityId as ModalityId);
    case 'readPin':
      return gateway.readPin(payload.modalityId as ModalityId);
    case 'readMatch':
      return gateway.readMatch(String(payload.matchId));
    case 'readCompletion':
      return gateway.readCompletion(String(payload.matchId));
    case 'readAbandon':
      return gateway.readAbandon(String(payload.matchId));
    case 'readStats':
      return gateway.readStatistics();
    case 'listActive':
      return gateway.listActive();
    case 'listPins':
      return gateway.listPins();
    case 'integrity':
      return gateway.readIntegrity();
    default:
      throw new Error(`unknown operation ${op}`);
  }
}

export async function runIndexedDbSuite(databaseName: string): Promise<Record<string, boolean>> {
  const checks: Record<string, boolean> = {};
  await resetDatabase(databaseName);
  await connect('suite', databaseName);
  await invoke('acquire');

  const ids = new Map<ModalityId, string>();
  for (const modalityId of MODALITY_IDS) {
    const begun = await invoke('begin', { modalityId, state: { ...sameScore(), modalityId } });
    const value = begun.value as { matchId?: string };
    ids.set(modalityId, value.matchId ?? '');
  }
  const active = (await invoke('listActive')).value as unknown[];
  checks.I01 = active.length === 6 && new Set(ids.values()).size === 6;

  for (const modalityId of MODALITY_IDS) {
    await invoke('pin', { modalityId });
  }
  const pins = (await invoke('listPins')).value as Array<{ matchId: string; modalityId: ModalityId }>;
  checks.I02 =
    pins.length === 6 &&
    MODALITY_IDS.every((modalityId) => pins.some((pin) => pin.modalityId === modalityId && pin.matchId === ids.get(modalityId)));

  const stale = await invoke('commit', { modalityId: 'sueca', expectedRevision: 9, state: { stale: true } });
  const sueca = (await invoke('readMatch', { matchId: ids.get('sueca') })).value as { revision?: number };
  checks.I07 = stale.ok === false && stale.name === 'StaleRevisionError' && sueca.revision === 1;

  await disconnect();
  await connect('suite', databaseName);
  await invoke('acquire');
  const reopened = (await invoke('listActive')).value as unknown[];
  checks.I10 = reopened.length === 6;

  const beforeFail = (await invoke('readMatch', { matchId: ids.get('hearts') })).value as { revision?: number };
  armFailure(0, false);
  const aborted = await invoke('commit', { modalityId: 'hearts', expectedRevision: 1, state: { lost: true } });
  armFailure(null, false);
  const afterAbort = (await invoke('readMatch', { matchId: ids.get('hearts') })).value as { revision?: number; state?: unknown };
  checks.I03 = aborted.ok === false && afterAbort.revision === beforeFail.revision;

  const retried = await invoke('commit', { modalityId: 'hearts', expectedRevision: 1, state: { kept: true } });
  const again = await invoke('commit', { modalityId: 'hearts', expectedRevision: 1, state: { duplicate: true } });
  const hearts = (await invoke('readMatch', { matchId: ids.get('hearts') })).value as { revision?: number };
  checks.I04 = retried.ok === true && again.ok === false && hearts.revision === 2;

  armFailure(0, true);
  const quota = await invoke('commit', { modalityId: 'spades-normal', expectedRevision: 1, state: { quota: true } });
  armFailure(null, false);
  const spades = (await invoke('readActive', { modalityId: 'spades-normal' })).value as { state?: { quota?: boolean } };
  checks.quotaPreserved =
    quota.ok === false && quota.name === PersistenceQuotaError.name && spades.state?.quota !== true;

  const origin = {
    sessions: { king: { config: configFor('king-normal'), state: { legacy: true }, savedAt: 5 } },
    history: [{ id: 'origin-history' }],
    preferences: { language: 'pt' },
    cardIntelligence: { events: 1 },
    stats: {
      gamesPlayed: 160,
      wins: 70,
      byVariant: { sueca: { played: 0, wins: 0 }, hearts: { played: 0, wins: 0 }, spades: { played: 0, wins: 0 }, king: { played: 160, wins: 70 } }
    }
  };
  const before = JSON.stringify(origin);
  const migrated = await invoke('migrate', { bundle: origin });
  const repeated = await invoke('migrate', { bundle: origin });
  const migratedValue = migrated.value as { imported?: unknown[]; conflicts?: unknown[]; statsSealed?: boolean };
  const repeatedValue = repeated.value as { imported?: unknown[] };
  checks.I08 = repeated.ok === true && (repeatedValue.imported?.length ?? 0) === 0 && (migratedValue.conflicts?.length ?? 0) === 1;
  checks.I09 = JSON.stringify(origin) === before;
  const stats = (await invoke('readStats')).value as {
    legacyBaseline?: { gamesPlayed?: number };
    byModality?: Record<string, { completed: number; wins: number; abandoned: number }>;
  };
  checks.I12 =
    migratedValue.statsSealed === true &&
    stats.legacyBaseline?.gamesPlayed === 160 &&
    stats.byModality?.['king-normal']?.completed === 0 &&
    stats.byModality?.['king-synthetic']?.completed === 0;

  const finishedA = await invoke('complete', {
    matchId: ids.get('spades-normal'),
    localPlayerWon: true,
    summary: 'same',
    finalScores: { team1: 4, team2: 0 }
  });
  const finishedB = await invoke('complete', {
    matchId: ids.get('spades-nil'),
    localPlayerWon: true,
    summary: 'same',
    finalScores: { team1: 4, team2: 0 }
  });
  const recordA = (await invoke('readCompletion', { matchId: ids.get('spades-normal') })).value as { matchId?: string };
  const recordB = (await invoke('readCompletion', { matchId: ids.get('spades-nil') })).value as { matchId?: string };
  checks.I11 =
    finishedA.ok === true &&
    finishedB.ok === true &&
    ids.get('spades-normal') !== ids.get('spades-nil') &&
    recordA.matchId === ids.get('spades-normal') &&
    recordB.matchId === ids.get('spades-nil');

  const once = await invoke('complete', { matchId: ids.get('sueca'), localPlayerWon: false, summary: 'once' });
  const twice = await invoke('complete', { matchId: ids.get('sueca'), localPlayerWon: false, summary: 'twice' });
  checks.I05 = once.ok === true && twice.ok === false && twice.name === 'ExclusiveLifecycleError';

  const heartsDone = await invoke('complete', { matchId: ids.get('hearts'), localPlayerWon: false, summary: 'hearts' });
  const heartsAbandon = await invoke('abandon', { matchId: ids.get('hearts') });
  checks.I06 = heartsDone.ok === true && heartsAbandon.ok === false && heartsAbandon.name === 'ExclusiveLifecycleError';

  const shared = await invoke('complete', {
    matchId: ids.get('king-synthetic'),
    resultKind: 'individual',
    winner: null,
    tiedSeats: [0, 1],
    localPlayerWon: true,
    summary: 'shared',
    finalScores: { team1: 10, team2: 10 }
  });
  const afterShared = (await invoke('readStats')).value as {
    byModality?: Record<string, { wins: number; completed: number; abandoned: number }>;
  };
  checks.I13 = shared.ok === true && (afterShared.byModality?.['king-synthetic']?.wins ?? 0) === 1;

  const winsBefore = afterShared.byModality?.['king-normal']?.wins ?? 0;
  const abandoned = await invoke('abandon', { matchId: ids.get('king-normal') });
  const afterAbandon = (await invoke('readStats')).value as {
    byModality?: Record<string, { wins: number; abandoned: number }>;
  };
  const abandonRecord = (await invoke('readAbandon', { matchId: ids.get('king-normal') })).value as { matchId?: string };
  const noCompletion = await invoke('readCompletion', { matchId: ids.get('king-normal') });
  checks.I14 =
    abandoned.ok === true &&
    afterAbandon.byModality?.['king-normal']?.wins === winsBefore &&
    afterAbandon.byModality?.['king-normal']?.abandoned === 1 &&
    abandonRecord.matchId === ids.get('king-normal') &&
    noCompletion.value == null;

  const integrity = (await invoke('integrity')).value as { schemaVersion?: number };
  checks.schema = integrity.schemaVersion === 1 && current().backend.kind === 'indexeddb';
  await resetDatabase(databaseName);
  return checks;
}

export async function expectOpenRejected(kind: 'error' | 'blocked'): Promise<{ name: string }> {
  const real = indexedDB.open.bind(indexedDB);
  indexedDB.open = (() => {
    const request = {
      result: null,
      error: Object.assign(new Error('denied'), { name: 'UnknownError' }),
      onsuccess: null as null | (() => void),
      onerror: null as null | (() => void),
      onblocked: null as null | (() => void),
      onupgradeneeded: null as null | (() => void)
    };
    queueMicrotask(() => {
      if (kind === 'blocked') request.onblocked?.();
      else request.onerror?.();
    });
    return request;
  }) as unknown as typeof indexedDB.open;
  try {
    await openIndexedDbPersistence({ databaseName: 'suecaoPersistence-f32a-denied', isolated: false });
    return { name: 'opened' };
  } catch (error) {
    return { name: error instanceof Error ? error.name : 'Error' };
  } finally {
    indexedDB.open = real;
  }
}

/** Compatibility probe kept for the F3.2 script shape. */
export async function runProbe(): Promise<{
  schemaVersion: number;
  databaseName: string;
  stores: readonly string[];
  backend: string;
  identitiesDiffer: boolean;
  revision: number;
}> {
  const databaseName = 'suecaoPersistence-f32a-probe';
  await connect('probe', databaseName);
  try {
    const integrity = await current().readIntegrity();
    await current().acquireWriter();
    const state = sameScore();
    const sueca = await current().beginMatch({ modalityId: 'sueca', config: configFor('sueca'), state });
    const hearts = await current().beginMatch({ modalityId: 'hearts', config: configFor('hearts'), state });
    const committed = await current().commitActive({
      modalityId: 'sueca',
      expectedRevision: 1,
      state: { ...state, committed: true }
    });
    return {
      schemaVersion: integrity?.schemaVersion ?? 0,
      databaseName: integrity?.databaseName ?? '',
      stores: integrity?.stores ?? [],
      backend: current().backend.kind,
      identitiesDiffer: sueca.matchId !== hearts.matchId,
      revision: committed.revision
    };
  } finally {
    await resetDatabase(databaseName);
  }
}
