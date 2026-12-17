/**
 * Resolve which zone-construction layout the shared geometry pipeline should use.
 * Does not measure viewport or build zones — selection only.
 */

import type { GeometryLayoutProfile } from './sceneGeometry';
import type { TableRendererId } from '../renderers/resolveTableRenderer';

export type CommonTableLayoutProfile =
  | 'commonTable'
  | 'commonTableSpades'
  | 'commonTableHearts'
  | 'commonTableKing';

export function isCommonTableLayout(
  profile: string | undefined
): profile is CommonTableLayoutProfile {
  return (
    profile === 'commonTable' ||
    profile === 'commonTableSpades' ||
    profile === 'commonTableHearts' ||
    profile === 'commonTableKing'
  );
}

/**
 * Portrait Phaser of every modality uses the common table authority.
 * Sueca, Spades, Hearts and King each keep their own HUD height.
 * DOM (including multiplayer) stays on default.
 * `suecaPortraitV3` remains implemented as the technical rollback and is not selected here.
 */
export function resolveGeometryLayoutProfile(args: {
  variant: string;
  tableRenderer: TableRendererId;
}): GeometryLayoutProfile {
  if (args.tableRenderer !== 'phaser') return 'default';
  if (args.variant === 'king') return 'commonTableKing';
  if (args.variant === 'spades') return 'commonTableSpades';
  if (args.variant === 'hearts') return 'commonTableHearts';
  return 'commonTable';
}
