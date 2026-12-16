/**
 * Experimental backing-store density for the Phaser table.
 *
 * Phaser 3.80.1 has no game-config `resolution`. Scale.RESIZE sets the canvas
 * bitmap to the CSS size. A density above 1 enlarges only that bitmap and the
 * camera zoom, so world coordinates, CSS size and pointer mapping stay put.
 * Density 2 is the player default. Density 1 stays available only as an
 * internal emergency override (`window.__SUECAO_PHASER_RESOLUTION__ = 1`).
 *
 * The saved value lives in localStorage, apart from the gameplay database.
 * It is read when the next table mounts. It does not rebuild an active match.
 */

export type PhaserBackingDensity = 1 | 2 | 3;
export type PlayerGraphicsQuality = 2 | 3;

/** Evaluation preference. Not a gameplay persistence key. */
export const PHASER_BACKING_DENSITY_KEY = 'suecao-eval-render-density';

export function readPhaserBackingResolution(): PhaserBackingDensity {
  if (typeof window !== 'undefined') {
    const raw = (window as Window & { __SUECAO_PHASER_RESOLUTION__?: unknown })
      .__SUECAO_PHASER_RESOLUTION__;
    if (raw === 1 || raw === 2 || raw === 3) return raw;
  }
  return loadPhaserBackingDensity();
}

/** Player preference. Missing, 1× and invalid values become 2×. */
export function loadPhaserBackingDensity(): PlayerGraphicsQuality {
  if (typeof localStorage === 'undefined') return 2;
  try {
    const stored = localStorage.getItem(PHASER_BACKING_DENSITY_KEY);
    if (stored === '2' || stored === '3') return Number(stored) as PlayerGraphicsQuality;
    localStorage.setItem(PHASER_BACKING_DENSITY_KEY, '2');
  } catch {
    return 2;
  }
  return 2;
}

export function savePhaserBackingDensity(density: PlayerGraphicsQuality): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(PHASER_BACKING_DENSITY_KEY, String(density));
  if (typeof window !== 'undefined') {
    delete (window as Window & { __SUECAO_PHASER_RESOLUTION__?: unknown })
      .__SUECAO_PHASER_RESOLUTION__;
  }
}

export function backingBitmapSize(logical: number, resolution: PhaserBackingDensity): number {
  return Math.round(logical * resolution);
}

/** Scroll that keeps world origin at the camera corner after the bitmap zoom. */
export function backingCameraScroll(logical: number, bitmap: number): number {
  return logical / 2 - bitmap / 2;
}

/** Matches Camera.preRender's floored world-view origin. */
export function backingWorldOrigin(logical: number, bitmap: number, zoom: number): number {
  const scroll = backingCameraScroll(logical, bitmap);
  const mid = scroll + bitmap / 2;
  const display = bitmap / zoom;
  return Math.floor(mid - display / 2);
}
