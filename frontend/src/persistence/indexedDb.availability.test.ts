import { deleteIndexedDb, openIndexedDbPersistence } from './index';
import { presetForModality, variantForModality } from './modality';

const databaseName = 'suecaoPersistence-vitest';
const hasIndexedDb = typeof indexedDB !== 'undefined';

describe('IndexedDB availability', () => {
  afterEach(async () => {
    await deleteIndexedDb(databaseName);
  });

  it.skipIf(!hasIndexedDb)('T01 opens suecaoPersistence schema 1 in this environment', async () => {
    const gateway = await openIndexedDbPersistence({ databaseName });
    try {
      const integrity = await gateway.readIntegrity();
      expect(integrity?.schemaVersion).toBe(1);
      expect(integrity?.databaseName).toBe('suecaoPersistence');
      expect(gateway.backend.kind).toBe('indexeddb');
      await gateway.acquireWriter();
      const session = await gateway.beginMatch({
        modalityId: 'sueca',
        config: {
          gameVariant: variantForModality('sueca'),
          rulesPresetId: presetForModality('sueca'),
          multiplayerEnabled: false
        },
        state: { round: 1 }
      });
      const loaded = await gateway.readActive('sueca');
      expect(loaded?.matchId).toBe(session.matchId);
    } finally {
      gateway.backend.close();
    }
  });
});
