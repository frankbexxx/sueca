import { contentHash, toJson } from './jsonValue';
import { deleteIndexedDb } from './indexedDbBackend';
import { openIndexedDbPersistence } from './index';
import { MatchPersistenceCoordinator } from './matchCoordinator';
import { MODALITY_IDS, presetForModality, variantForModality, type ModalityId } from './modality';
import { openingSteps } from './regulatoryDrive';

export interface ModalitySaveReport {
  modalityId: ModalityId;
  matchId: string | null;
  revision: number | null;
  hash: string | null;
  labels: string[];
  acceptedWrites: number;
  elapsedMs: number;
  equal: boolean;
}

function configFor(modalityId: ModalityId) {
  return {
    gameVariant: variantForModality(modalityId),
    rulesPresetId: presetForModality(modalityId),
    playerNames: ['Ana', 'Bruno', 'Carla', 'Duarte'],
    aiDifficulty: 'medium',
    playDirection: 'right'
  };
}

export async function resetAutosaveDatabase(databaseName: string): Promise<void> {
  await deleteIndexedDb(databaseName);
}

/** Real engine mutations, awaited commits, then the caller may kill the page. */
export async function saveSixModalities(databaseName: string): Promise<ModalitySaveReport[]> {
  const reports: ModalitySaveReport[] = [];
  for (const modalityId of MODALITY_IDS) {
    const gateway = await openIndexedDbPersistence({
      databaseName,
      writerId: `f33-${modalityId}`
    });
    const coordinator = new MatchPersistenceCoordinator(gateway);
    const steps = openingSteps(modalityId);
    const started = performance.now();
    const opened = await coordinator.openMatch({
      config: configFor(modalityId),
      state: steps[0].state
    });
    if (opened.status !== 'opened') {
      await coordinator.dispose();
      throw new Error(`${modalityId} did not open: ${opened.status}`);
    }
    for (const step of steps.slice(1)) {
      await coordinator.noteBoundary(step.state);
    }
    const elapsedMs = Math.round(performance.now() - started);
    const active = await gateway.readActive(modalityId);
    const logical = toJson(steps[steps.length - 1].state);
    reports.push({
      modalityId,
      matchId: active?.matchId ?? null,
      revision: active?.revision ?? null,
      hash: active ? contentHash(active.state) : null,
      labels: steps.map((step) => step.label),
      acceptedWrites: coordinator.acceptedWrites,
      elapsedMs,
      equal: Boolean(active) && contentHash(active?.state) === contentHash(logical)
    });
    await coordinator.dispose();
  }
  return reports;
}

/** Reads the last confirmed rows. Does not restore play and does not tick AI. */
export async function readConfirmed(databaseName: string): Promise<
  Array<{ modalityId: ModalityId; matchId: string | null; revision: number | null; hash: string | null }>
> {
  const gateway = await openIndexedDbPersistence({
    databaseName,
    writerId: 'f33-reader'
  });
  const rows = [];
  for (const modalityId of MODALITY_IDS) {
    const active = await gateway.readActive(modalityId);
    rows.push({
      modalityId,
      matchId: active?.matchId ?? null,
      revision: active?.revision ?? null,
      hash: active ? contentHash(active.state) : null
    });
  }
  gateway.backend.close();
  return rows;
}
