import type { PersistenceGateway } from './gateway';
import { authorValidationRequested, AUTHOR_VALIDATION_DB } from './authorValidation';
import { openIndexedDbPersistence } from './index';
import { MODALITY_IDS, type ModalityId } from './modality';
import { indexedDbPresent } from './soloSessionAuthority';
import { preparePersistentArchive } from './startupMigration';
import { classifyPersistedSession, snapshotIsTerminal, type SessionClass } from './terminalClass';
import type { LifecycleStatus } from './types';

export interface IndexedResumeRequest {
  modalityId: ModalityId;
  pin: boolean;
}

export interface CatalogEntry {
  source: 'indexeddb';
  kind: 'active' | 'pin';
  playable: boolean;
  blocked?: 'terminal' | 'abandoned' | 'ambiguous' | 'invalid';
  sessionClass: SessionClass;
  modalityId: ModalityId;
  matchId: string;
  updatedAt: number;
}

export interface IndexedContinueCatalog {
  active: CatalogEntry[];
  pins: CatalogEntry[];
  /** Legacy variants already copied. They stay in storage and are not a second playable session. */
  archivedVariants: { active: string[]; pins: string[] };
  openError: boolean;
}

function emptyCatalog(openError: boolean): IndexedContinueCatalog {
  return { active: [], pins: [], archivedVariants: { active: [], pins: [] }, openError };
}

function updatedAtMs(value: string | undefined): number {
  const parsed = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

function entryFor(input: {
  kind: 'active' | 'pin';
  modalityId: ModalityId;
  matchId: string;
  updatedAt: string;
  lifecycleStatus: LifecycleStatus;
  state: unknown;
  schemaOk: boolean;
  ambiguous: boolean;
}): CatalogEntry {
  const terminal = snapshotIsTerminal(input.state);
  const sessionClass = classifyPersistedSession({
    lifecycleStatus: input.lifecycleStatus,
    isGameOver: terminal,
    legacyResultEvidenced: false
  });
  let blocked: CatalogEntry['blocked'];
  if (!input.schemaOk || !Array.isArray((input.state as { players?: unknown } | null)?.players)) {
    blocked = 'invalid';
  } else if (input.ambiguous) {
    blocked = 'ambiguous';
  } else if (sessionClass === 'D') {
    blocked = 'abandoned';
  } else if (sessionClass === 'B' || sessionClass === 'C') {
    blocked = 'terminal';
  }
  return {
    source: 'indexeddb',
    kind: input.kind,
    playable: blocked == null && sessionClass === 'A',
    blocked,
    sessionClass,
    modalityId: input.modalityId,
    matchId: input.matchId,
    updatedAt: updatedAtMs(input.updatedAt)
  };
}

export async function indexedContinueFromGateway(
  gateway: PersistenceGateway
): Promise<IndexedContinueCatalog> {
  const ledger = await gateway.listMigrationLedger();
  const ambiguous = new Set(
    ledger
      .filter((row) => row.reason === 'pin-association-ambiguous')
      .map((row) => row.assignedMatchId)
  );
  const active: CatalogEntry[] = [];
  const pins: CatalogEntry[] = [];
  for (const modalityId of MODALITY_IDS) {
    const session = await gateway.readActive(modalityId);
    if (session) {
      const match = await gateway.readMatch(session.matchId);
      active.push(
        entryFor({
          kind: 'active',
          modalityId,
          matchId: session.matchId,
          updatedAt: session.updatedAt,
          lifecycleStatus: match?.lifecycleStatus ?? 'active',
          state: session.state,
          schemaOk: match?.schemaVersion === 1 && match.modalityId === modalityId,
          ambiguous: ambiguous.has(session.matchId)
        })
      );
    }
    const pin = await gateway.readPin(modalityId);
    if (!pin) continue;
    const match = await gateway.readMatch(pin.matchId);
    pins.push(
      entryFor({
        kind: 'pin',
        modalityId,
        matchId: pin.matchId,
        updatedAt: pin.pinnedAt,
        lifecycleStatus: match?.lifecycleStatus ?? 'active',
        state: pin.state,
        schemaOk: match?.schemaVersion === 1 && match.modalityId === modalityId,
        ambiguous: ambiguous.has(pin.matchId)
      })
    );
  }
  const archivedVariants = { active: [] as string[], pins: [] as string[] };
  for (const row of ledger) {
    if (row.status !== 'imported' && row.status !== 'conflict') continue;
    if (row.sourceKey === 'active') archivedVariants.active.push(row.legacyVariant);
    if (row.sourceKey === 'pin') archivedVariants.pins.push(row.legacyVariant);
  }
  return { active, pins, archivedVariants, openError: false };
}

export async function listIndexedContinue(): Promise<IndexedContinueCatalog> {
  if (!indexedDbPresent()) return emptyCatalog(false);
  await preparePersistentArchive();
  let gateway: PersistenceGateway;
  try {
    gateway = await openIndexedDbPersistence(
      authorValidationRequested() ? { databaseName: AUTHOR_VALIDATION_DB } : {}
    );
  } catch {
    return emptyCatalog(true);
  }
  try {
    return await indexedContinueFromGateway(gateway);
  } catch {
    return emptyCatalog(true);
  } finally {
    gateway.backend.close();
  }
}
