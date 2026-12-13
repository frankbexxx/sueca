import { describe, expect, it } from 'vitest';
import { calculateSceneGeometry } from './calculateSceneGeometry';
import { computeCanonicalCardMetrics } from './canonicalCardMetrics';
import { normalizeViewport } from './normalizeViewport';
import { PROVISIONAL_PORTRAIT_BANDS } from './provisionalSceneGeometryConstants';
import type { SceneGeometry } from './sceneGeometry';

function geometry(
  width: number,
  height: number,
  contentMin?: number,
  profile: 'default' | 'suecaPortraitV3' = 'default'
): SceneGeometry {
  const normalized = normalizeViewport({
    width,
    height,
    safeInsets: { top: 0, right: 0, bottom: 0, left: 0 }
  });
  if (!normalized.ok) throw new Error(normalized.reason);
  const result = calculateSceneGeometry(
    normalized.input,
    profile,
    contentMin == null ? undefined : { portraitHudContentMinPx: contentMin }
  );
  expect(result.supported).toBe(true);
  if (!result.supported) throw new Error('unsupported');
  return result.geometry;
}

function bandSum(g: SceneGeometry): number {
  return (
    g.hudRect.height +
    g.feltRect.height +
    g.seatZones.south.height +
    g.handRect.height +
    g.actionStatusRect.height
  );
}

describe('portrait HUD content fit', () => {
  it('keeps the 14% band when no content height is measured', () => {
    const g = geometry(390, 844);
    expect(g.hudRect.height).toBeCloseTo(g.sceneFrame.height * PROVISIONAL_PORTRAIT_BANDS.hud, 5);
    expect(g.geometryKey.includes('hudFit')).toBe(false);
  });

  it('does not grow the band when the content already fits', () => {
    const base = geometry(360, 707);
    const fitted = geometry(360, 707, base.hudRect.height - 10);
    expect(fitted.hudRect.height).toBeCloseTo(base.hudRect.height, 5);
    expect(fitted.feltRect.height).toBeCloseTo(base.feltRect.height, 5);
    expect(fitted.handRect.height).toBeCloseTo(base.handRect.height, 5);
    expect(fitted.geometryKey).toBe(base.geometryKey);
  });

  it('funds a small increase from the south gap, leaving felt and hand', () => {
    const base = geometry(360, 707);
    const fitted = geometry(360, 707, base.hudRect.height + 16);
    expect(fitted.hudRect.height).toBeGreaterThanOrEqual(base.hudRect.height + 16 - 0.05);
    expect(fitted.feltRect.height).toBeCloseTo(base.feltRect.height, 5);
    expect(fitted.handRect.height).toBeCloseTo(base.handRect.height, 5);
    expect(fitted.seatZones.south.height).toBeLessThan(base.seatZones.south.height);
    expect(fitted.actionStatusRect.height).toBeCloseTo(base.actionStatusRect.height, 5);
    expect(fitted.feltRect.y).toBeGreaterThan(base.feltRect.y);
    expect(bandSum(fitted)).toBeCloseTo(fitted.sceneFrame.height, 5);
    expect(computeCanonicalCardMetrics(fitted).handDisplayHeight).toBeCloseTo(
      computeCanonicalCardMetrics(base).handDisplayHeight,
      5
    );
    expect(computeCanonicalCardMetrics(fitted).trickCardWidth).toBeCloseTo(
      computeCanonicalCardMetrics(base).trickCardWidth,
      5
    );
  });

  it('uses action and hand slack before the felt when the panel is taller', () => {
    const base = geometry(360, 707);
    const fitted = geometry(360, 707, 160);
    expect(fitted.hudRect.height).toBeGreaterThanOrEqual(160 - 0.05);
    expect(fitted.feltRect.height).toBeCloseTo(base.feltRect.height, 5);
    expect(fitted.handRect.height).toBeLessThan(base.handRect.height);
    expect(fitted.seatZones.south.height).toBeLessThanOrEqual(52.01);
    expect(fitted.actionStatusRect.height).toBeLessThanOrEqual(56.01);
    expect(computeCanonicalCardMetrics(fitted).handDisplayHeight).toBeCloseTo(
      computeCanonicalCardMetrics(base).handDisplayHeight,
      5
    );
    expect(computeCanonicalCardMetrics(fitted).trickCardWidth).toBeCloseTo(
      computeCanonicalCardMetrics(base).trickCardWidth,
      5
    );
    expect(fitted.geometryKey).not.toBe(base.geometryKey);
  });

  it('keeps landscape on its own zones', () => {
    const land = geometry(1280, 800);
    const landFit = geometry(1280, 800, 400);
    expect(landFit.hudRect.height).toBeCloseTo(land.hudRect.height, 5);
  });

  it('keeps Sueca V3 on the locked reference when the HUD already fits', () => {
    const v3 = geometry(390, 844, undefined, 'suecaPortraitV3');
    const fitted = geometry(390, 844, 40, 'suecaPortraitV3');
    expect(fitted.hudRect).toEqual(v3.hudRect);
    expect(fitted.feltRect).toEqual(v3.feltRect);
    expect(fitted.handRect).toEqual(v3.handRect);
    expect(fitted.trickRect).toEqual(v3.trickRect);
    expect(fitted.geometryKey).toBe(v3.geometryKey);
  });

  it('grows the Sueca V3 HUD from the table air without shrinking cards', () => {
    const base = geometry(360, 707, undefined, 'suecaPortraitV3');
    const fitted = geometry(360, 707, 110, 'suecaPortraitV3');
    expect(fitted.hudRect.height).toBeGreaterThanOrEqual(110 - 0.05);
    expect(fitted.feltRect.height).toBeLessThan(base.feltRect.height);
    expect(fitted.feltRect.y).toBeGreaterThan(base.feltRect.y);
    expect(fitted.handRect).toEqual(base.handRect);
    expect(fitted.trickRect.width).toBeCloseTo(base.trickRect.width, 5);
    expect(fitted.trickRect.height).toBeCloseTo(base.trickRect.height, 5);
    expect(fitted.seatZones.south.y).toBeCloseTo(base.seatZones.south.y, 5);
    expect(fitted.actionStatusRect).toEqual(base.actionStatusRect);
    expect(computeCanonicalCardMetrics(fitted).handDisplayHeight).toBeCloseTo(
      computeCanonicalCardMetrics(base).handDisplayHeight,
      5
    );
    expect(computeCanonicalCardMetrics(fitted).trickCardWidth).toBeCloseTo(
      computeCanonicalCardMetrics(base).trickCardWidth,
      5
    );
    expect(fitted.geometryKey).toContain('hudFit:');
    expect(fitted.geometryKey).toContain('suecaPortraitV3');
  });

  it('stays supported across the portrait matrix for a tall panel', () => {
    const viewports: Array<[number, number]> = [
      [320, 640],
      [360, 707],
      [360, 800],
      [386, 849],
      [392, 844],
      [412, 905]
    ];
    for (const [width, height] of viewports) {
      const base = geometry(width, height);
      const fitted = geometry(width, height, 170);
      expect(fitted.hudRect.height).toBeGreaterThanOrEqual(Math.min(170, fitted.sceneFrame.height * 0.14));
      expect(fitted.handRect.height).toBeGreaterThanOrEqual(50);
      expect(bandSum(fitted)).toBeCloseTo(fitted.sceneFrame.height, 4);
      expect(computeCanonicalCardMetrics(fitted).handDisplayHeight).toBeCloseTo(
        computeCanonicalCardMetrics(base).handDisplayHeight,
        4
      );
    }
  });
});
