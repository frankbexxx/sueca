import {
  isObsoleteKingPresetId,
  RULES_PRESETS,
  type RulesPresetId
} from '../constants/rulesPresets';
import type { GameVariant } from '../types/game';

export const MODALITY_IDS = [
  'sueca',
  'hearts',
  'spades-normal',
  'spades-nil',
  'king-normal',
  'king-synthetic'
] as const;

export type ModalityId = (typeof MODALITY_IDS)[number];

export const LEGACY_VARIANTS = ['sueca', 'hearts', 'spades', 'king'] as const;
export type LegacyVariant = (typeof LEGACY_VARIANTS)[number];

const PRESET_BY_MODALITY: Record<ModalityId, RulesPresetId> = {
  sueca: 'sueca-pt-normal',
  hearts: 'hearts-us-normal',
  'spades-normal': 'spades-pt-normal',
  'spades-nil': 'spades-pt-nil',
  'king-normal': 'king-pt-normal',
  'king-synthetic': 'king-pt-synthetic'
};

const MODALITY_BY_PRESET: Record<RulesPresetId, ModalityId> = {
  'sueca-pt-normal': 'sueca',
  'hearts-us-normal': 'hearts',
  'spades-pt-normal': 'spades-normal',
  'spades-pt-nil': 'spades-nil',
  'king-pt-normal': 'king-normal',
  'king-pt-synthetic': 'king-synthetic'
};

export function isModalityId(value: string): value is ModalityId {
  return (MODALITY_IDS as readonly string[]).includes(value);
}

export function isLegacyVariant(value: string): value is LegacyVariant {
  return (LEGACY_VARIANTS as readonly string[]).includes(value);
}

export function presetForModality(modalityId: ModalityId): RulesPresetId {
  return PRESET_BY_MODALITY[modalityId];
}

export function variantForModality(modalityId: ModalityId): GameVariant {
  return RULES_PRESETS[PRESET_BY_MODALITY[modalityId]].variant;
}

export type ModalityResolution =
  | { ok: true; modalityId: ModalityId }
  | { ok: false; reason: 'missing-preset' | 'unknown-preset' | 'obsolete-preset' | 'variant-mismatch' };

/**
 * Maps a stored preset onto a slot. Obsolete and unknown presets stay unmapped.
 * resolvePresetId() may substitute a default for launching; this function does not.
 */
export function resolveLegacyModality(
  gameVariant: string | undefined,
  rulesPresetId: string | undefined
): ModalityResolution {
  if (!rulesPresetId) return { ok: false, reason: 'missing-preset' };
  if (isObsoleteKingPresetId(rulesPresetId)) return { ok: false, reason: 'obsolete-preset' };
  if (!(rulesPresetId in MODALITY_BY_PRESET)) return { ok: false, reason: 'unknown-preset' };
  const modalityId = MODALITY_BY_PRESET[rulesPresetId as RulesPresetId];
  const expected = variantForModality(modalityId);
  if (gameVariant !== expected) return { ok: false, reason: 'variant-mismatch' };
  return { ok: true, modalityId };
}
