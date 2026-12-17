import { describe, expect, it } from 'vitest';
import { buildCanonicalPhaserLayout } from '../renderers/phaser/buildCanonicalPhaserLayout';
import { layoutLocalHandPositions, layoutTrickSlot } from '../renderers/phaser/phaserTableLayout';
import { calculateSceneGeometry, rectsIntersect } from './calculateSceneGeometry';
import { computeCanonicalCardMetrics } from './canonicalCardMetrics';
import { normalizeViewport } from './normalizeViewport';

function frame(width: number, height: number) {
  const n = normalizeViewport({
    width,
    height,
    safeInsets: { top: 0, right: 0, bottom: 0, left: 0 }
  });
  if (!n.ok) throw new Error(n.reason);
  return n.input;
}

describe('common table geometry authority', () => {
  it('fills 360×707 without letterbox and keeps the experimental card sizes', () => {
    const result = calculateSceneGeometry(frame(360, 707), 'commonTable');
    expect(result.supported).toBe(true);
    if (!result.supported) return;
    const g = result.geometry;
    expect(g.sceneScale).toBe(1);
    expect(g.letterbox).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
    expect(g.sceneFrame.width).toBe(360);
    expect(g.sceneFrame.height).toBe(707);
    expect(g.feltRect.width).toBe(340);
    const metrics = computeCanonicalCardMetrics(g);
    expect(metrics.handDisplayHeight).toBe(90);
    expect(metrics.handDisplayWidth).toBeCloseTo(61.875, 2);
    expect(metrics.trickCardHeight).toBe(68);
    expect(metrics.opponentCardHeight).toBe(48);
    expect(rectsIntersect(g.decisionSheetRect, g.handInteractionRect)).toBe(false);
    expect(rectsIntersect(g.decisionSheetRect, g.hudRect)).toBe(false);
    expect(rectsIntersect(g.seatLabelRects.south, g.handInteractionRect)).toBe(false);
    expect(g.seatLabelRects.south.y + g.seatLabelRects.south.height).toBeLessThanOrEqual(g.feltRect.y + g.feltRect.height);
    const layout = buildCanonicalPhaserLayout(g);
    const north = layoutTrickSlot('north', layout);
    const south = layoutTrickSlot('south', layout);
    const east = layoutTrickSlot('east', layout);
    const west = layoutTrickSlot('west', layout);
    expect(south.y - north.y).toBeCloseTo(68 + 88, 1);
    expect(east.x - west.x).toBeGreaterThan(88);
    const hand = layoutLocalHandPositions(13, layout);
    expect(hand).toHaveLength(13);
    expect(hand.every((slot) => slot.rotationDeg === 0 && slot.y === hand[0].y)).toBe(true);
  });

  it('keeps a distinct HUD height per modality and the approved card size', () => {
    const sueca = calculateSceneGeometry(frame(360, 707), 'commonTable');
    const spades = calculateSceneGeometry(frame(360, 707), 'commonTableSpades');
    const hearts = calculateSceneGeometry(frame(360, 707), 'commonTableHearts');
    const king = calculateSceneGeometry(frame(360, 707), 'commonTableKing');
    expect(sueca.supported && spades.supported && hearts.supported && king.supported).toBe(true);
    if (!sueca.supported || !spades.supported || !hearts.supported || !king.supported) return;
    expect(sueca.geometry.hudRect.height).toBe(88);
    expect(spades.geometry.hudRect.height).toBe(116);
    expect(hearts.geometry.hudRect.height).toBe(140);
    expect(king.geometry.hudRect.height).toBe(hearts.geometry.hudRect.height);
    expect(spades.geometry.hudRect.height).toBeGreaterThan(sueca.geometry.hudRect.height);
    expect(hearts.geometry.hudRect.height).toBeGreaterThan(spades.geometry.hudRect.height);
    for (const result of [sueca, spades, hearts, king]) {
      expect(computeCanonicalCardMetrics(result.geometry).handDisplayHeight).toBe(90);
      expect(computeCanonicalCardMetrics(result.geometry).trickCardHeight).toBe(68);
      expect(computeCanonicalCardMetrics(result.geometry).opponentCardHeight).toBe(48);
    }
  });

  it('stays supported at the four portrait viewports', () => {
    for (const [width, height] of [
      [320, 640],
      [360, 707],
      [390, 844],
      [430, 932]
    ] as const) {
      const result = calculateSceneGeometry(frame(width, height), 'commonTable');
      expect(result.supported, `${width}x${height}`).toBe(true);
    }
  });

  it('keeps landscape on the previous zone builder', () => {
    const result = calculateSceneGeometry(frame(1280, 800), 'commonTable');
    expect(result.supported).toBe(true);
    if (!result.supported) return;
    expect(result.geometry.layoutProfile).toBe('default');
  });
});
