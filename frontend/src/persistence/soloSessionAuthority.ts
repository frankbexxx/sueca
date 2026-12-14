export type SoloSessionAuthority = 'indexeddb' | 'legacy-local' | 'fixture-memory' | 'multiplayer-off';

export function indexedDbPresent(): boolean {
  return typeof indexedDB !== 'undefined';
}

/**
 * Reversible boundary for solo autosave.
 * A missing IndexedDB API keeps the legacy session path. That is not a
 * memory fallback after a failed open: a failed open stays failed.
 * A legacy Continue stays on localStorage. A new solo match resumes from IndexedDB.
 */
export function soloSessionAuthority(input: {
  multiplayer: boolean;
  fixtureIsolated: boolean;
  legacyResume: boolean;
  indexedDbPresent: boolean;
}): SoloSessionAuthority {
  if (input.multiplayer) return 'multiplayer-off';
  if (input.fixtureIsolated) return 'fixture-memory';
  if (!input.indexedDbPresent) return 'legacy-local';
  if (input.legacyResume) return 'legacy-local';
  return 'indexeddb';
}
