import { CARD_INTELLIGENCE_LOG_FALLBACK_KEY } from '../services/clearLocalUserData';
import { DURABLE_SCHEMA_VERSION, isDurableEnvelope } from '../services/durableLocalStorage';
import { PINNED_KEY } from '../services/gameHistoryStorage';
import {
  LAST_CONFIG_KEY,
  LEGACY_SESSION_KEY,
  SESSIONS_KEY,
  STATS_KEY
} from '../services/gameSessionStorage';
import { MATCH_HISTORY_KEY } from '../services/matchHistoryStorage';
import { SETUP_PREFS_KEY } from '../services/setupPreferences';
import type { LegacyBundle, LegacyQuarantine, LegacySlot } from './legacyMigration';

/** Keys written by the local product, including the APK 02 envelope and the bare maps. */
export const LEGACY_ARCHIVE_KEYS = [
  SESSIONS_KEY,
  LEGACY_SESSION_KEY,
  PINNED_KEY,
  STATS_KEY,
  MATCH_HISTORY_KEY,
  LAST_CONFIG_KEY,
  SETUP_PREFS_KEY,
  CARD_INTELLIGENCE_LOG_FALLBACK_KEY
] as const;

export function snapshotLegacyBytes(storage: Storage = localStorage): Record<string, string | null> {
  const bytes: Record<string, string | null> = {};
  for (const key of LEGACY_ARCHIVE_KEYS) bytes[key] = storage.getItem(key);
  return bytes;
}

type Unwrapped =
  | { ok: true; data: unknown }
  | { ok: false; reason: string };

function unwrap(raw: string): Unwrapped {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
  if (Array.isArray(parsed)) return { ok: true, data: parsed };
  if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'invalid-envelope' };
  if (isDurableEnvelope(parsed)) {
    if (parsed.schemaVersion !== DURABLE_SCHEMA_VERSION) return { ok: false, reason: 'unknown-schema' };
    if (!('data' in parsed)) return { ok: false, reason: 'invalid-envelope' };
    return { ok: true, data: parsed.data };
  }
  if ('schemaVersion' in parsed || 'data' in parsed) return { ok: false, reason: 'invalid-envelope' };
  return { ok: true, data: parsed };
}

function asSlot(value: unknown): LegacySlot {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as LegacySlot;
}

function slotsOf(data: unknown): Partial<Record<string, LegacySlot>> | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const slots: Partial<Record<string, LegacySlot>> = {};
  for (const [key, value] of Object.entries(data)) slots[key] = asSlot(value);
  return slots;
}

/**
 * Reads the legacy keys without writing them.
 * One invalid record is quarantined. The other keys are still returned.
 */
export function readLegacyArchive(storage: Storage = localStorage): { bundle: LegacyBundle; bytes: Record<string, string | null> } {
  const bytes = snapshotLegacyBytes(storage);
  const quarantine: LegacyQuarantine[] = [];
  const bundle: LegacyBundle = {};

  const sessionsRaw = bytes[SESSIONS_KEY];
  if (sessionsRaw != null) {
    const unwrapped = unwrap(sessionsRaw);
    const slots = unwrapped.ok ? slotsOf(unwrapped.data) : null;
    if (!unwrapped.ok || !slots) quarantine.push({ key: SESSIONS_KEY, reason: unwrapped.ok ? 'invalid-envelope' : unwrapped.reason, raw: sessionsRaw });
    else bundle.sessions = slots;
  }

  const singleRaw = bytes[LEGACY_SESSION_KEY];
  if (singleRaw != null) {
    const unwrapped = unwrap(singleRaw);
    const slot = unwrapped.ok ? asSlot(unwrapped.data) : null;
    const variant = slot?.config?.gameVariant;
    if (!unwrapped.ok || !slot || typeof variant !== 'string') {
      quarantine.push({ key: LEGACY_SESSION_KEY, reason: unwrapped.ok ? 'incomplete-snapshot' : unwrapped.reason, raw: singleRaw });
    } else if (!bundle.sessions?.[variant]) {
      bundle.sessions = { ...bundle.sessions, [variant]: slot };
    }
  }

  const pinsRaw = bytes[PINNED_KEY];
  if (pinsRaw != null) {
    const unwrapped = unwrap(pinsRaw);
    const slots = unwrapped.ok ? slotsOf(unwrapped.data) : null;
    if (!unwrapped.ok || !slots) quarantine.push({ key: PINNED_KEY, reason: unwrapped.ok ? 'invalid-envelope' : unwrapped.reason, raw: pinsRaw });
    else bundle.pins = slots;
  }

  const statsRaw = bytes[STATS_KEY];
  if (statsRaw != null) {
    const unwrapped = unwrap(statsRaw);
    if (!unwrapped.ok) quarantine.push({ key: STATS_KEY, reason: unwrapped.reason, raw: statsRaw });
    else bundle.stats = unwrapped.data;
  }

  const historyRaw = bytes[MATCH_HISTORY_KEY];
  if (historyRaw != null) {
    const unwrapped = unwrap(historyRaw);
    if (!unwrapped.ok) quarantine.push({ key: MATCH_HISTORY_KEY, reason: unwrapped.reason, raw: historyRaw });
    else bundle.history = unwrapped.data;
  }

  const preferences: Record<string, unknown> = {};
  for (const key of [LAST_CONFIG_KEY, SETUP_PREFS_KEY]) {
    const raw = bytes[key];
    if (raw == null) continue;
    const unwrapped = unwrap(raw);
    if (!unwrapped.ok) quarantine.push({ key, reason: unwrapped.reason, raw });
    else preferences[key] = unwrapped.data;
  }
  if (Object.keys(preferences).length > 0) bundle.preferences = preferences;

  const intelligenceRaw = bytes[CARD_INTELLIGENCE_LOG_FALLBACK_KEY];
  if (intelligenceRaw != null) {
    const unwrapped = unwrap(intelligenceRaw);
    if (!unwrapped.ok) quarantine.push({ key: CARD_INTELLIGENCE_LOG_FALLBACK_KEY, reason: unwrapped.reason, raw: intelligenceRaw });
    else bundle.cardIntelligence = unwrapped.data;
  }

  if (quarantine.length > 0) bundle.quarantine = quarantine;
  return { bundle, bytes };
}
