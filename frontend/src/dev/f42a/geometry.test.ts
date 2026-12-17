import { describe, expect, it } from 'vitest';
import {
  CARD_ASPECT,
  defaultGeometryRequest,
  resolveF42aGeometry
} from './geometry';

function zonesCover(frameW: number, frameH: number, modality: 'sueca' | 'king' = 'sueca', handCount = 10) {
  const geometry = resolveF42aGeometry(defaultGeometryRequest({ frameWidth: frameW, frameHeight: frameH, modality, handCount }));
  const { hud, table, hand, controls } = geometry.zones;
  expect(hud.y).toBe(0);
  expect(table.y).toBe(hud.height);
  expect(hand.y).toBe(hud.height + table.height);
  expect(controls.y).toBe(hud.height + table.height + hand.height);
  expect(hud.height + table.height + hand.height + controls.height).toBe(frameH);
  expect(hud.width).toBe(frameW);
  expect(table.width).toBe(frameW);
  return geometry;
}

describe('F4.2A geometry', () => {
  it('stacks four zones on the reference phone without overlap', () => {
    const geometry = zonesCover(360, 707);
    expect(geometry.warnings.filter((item) => item !== 'touch-strip')).toEqual([]);
    expect(geometry.applied.localCardHeight).toBeGreaterThan(geometry.applied.trickCardHeight);
    expect(geometry.applied.localCardWidth / geometry.applied.localCardHeight).toBeCloseTo(CARD_ASPECT, 5);
    expect(geometry.trickOverlaps).toBe(false);
    expect(geometry.felt.width).toBe(340);
  });

  it('keeps card size and grows the step as the hand shrinks', () => {
    const full = resolveF42aGeometry(defaultGeometryRequest({ handCount: 13, modality: 'hearts' }));
    const ten = resolveF42aGeometry(defaultGeometryRequest({ handCount: 10 }));
    const five = resolveF42aGeometry(defaultGeometryRequest({ handCount: 5 }));
    const one = resolveF42aGeometry(defaultGeometryRequest({ handCount: 1 }));
    expect(full.applied.localCardHeight).toBe(ten.applied.localCardHeight);
    expect(five.applied.localCardHeight).toBe(one.applied.localCardHeight);
    expect(five.handStep).toBeGreaterThan(ten.handStep);
    expect(ten.handStep).toBeGreaterThan(full.handStep);
    expect(one.localCardCenters).toHaveLength(1);
    expect(one.handFullySeparated).toBe(true);
  });

  it('gives King a taller stable HUD than Sueca', () => {
    const sueca = resolveF42aGeometry(defaultGeometryRequest({ modality: 'sueca', handCount: 10 }));
    const suecaShort = resolveF42aGeometry(defaultGeometryRequest({ modality: 'sueca', handCount: 1 }));
    const king = resolveF42aGeometry(defaultGeometryRequest({ modality: 'king', handCount: 13 }));
    expect(king.zones.hud.height).toBeGreaterThan(sueca.zones.hud.height);
    expect(sueca.zones.hud.height).toBe(suecaShort.zones.hud.height);
    expect(king.hudRows).toBe(3);
  });

  it('fits the extra viewports without overlapping zones', () => {
    for (const [w, h] of [[320, 640], [390, 844], [430, 932]] as const) {
      for (const textScale of [1, 1.15]) {
        const geometry = resolveF42aGeometry(defaultGeometryRequest({ frameWidth: w, frameHeight: h, textScale, handCount: 13, modality: 'hearts' }));
        const { hud, table, hand, controls } = geometry.zones;
        expect(hud.height + table.height + hand.height + controls.height).toBe(h);
        expect(geometry.felt.width).toBe(w - 20);
        expect(geometry.trickOverlaps).toBe(false);
      }
    }
  });

  it('keeps the experimental baseline at 360 and clears the narrow cross', () => {
    const reference = resolveF42aGeometry(defaultGeometryRequest());
    expect(reference.applied.trickCardHeight).toBe(68);
    expect(reference.applied.crossGap).toBe(88);
    expect(reference.warnings).not.toContain('cross-opponent');
    const narrow = resolveF42aGeometry(defaultGeometryRequest({ frameWidth: 320, frameHeight: 640 }));
    const narrowGap = resolveF42aGeometry(defaultGeometryRequest({ frameWidth: 320, frameHeight: 640, crossGap: 40 }));
    expect(narrow.warnings).not.toContain('cross-opponent');
    expect(narrow.trickOverlaps).toBe(false);
    expect(narrow.opponentAnchors).toEqual(narrowGap.opponentAnchors);
  });

  it('keeps opponents still when the cross opening or trick size changes', () => {
    const base = resolveF42aGeometry(defaultGeometryRequest());
    const wider = resolveF42aGeometry(defaultGeometryRequest({ crossGap: 110, trickCardHeight: 88 }));
    expect(wider.opponentAnchors).toEqual(base.opponentAnchors);
    expect(wider.trickCenters.north.y).not.toBe(base.trickCenters.north.y);
  });

  it('reserves an avatar slot and lift inside the hand zone', () => {
    const geometry = resolveF42aGeometry(defaultGeometryRequest());
    const hand = geometry.zones.hand;
    expect(geometry.avatarSlot.width).toBe(28);
    expect(geometry.avatarSlot.y + geometry.avatarSlot.height).toBeLessThanOrEqual(geometry.felt.y + geometry.felt.height);
    expect(geometry.avatarSlot.y).toBeLessThan(hand.y);
    const liftedTop = geometry.localCardCenters[0].y - geometry.applied.localCardHeight / 2 - geometry.liftPx;
    expect(liftedTop).toBeGreaterThanOrEqual(hand.y - 0.1);
  });
});
