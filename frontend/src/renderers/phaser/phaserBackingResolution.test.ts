import { beforeEach, describe, expect, it } from 'vitest';
import {
  backingBitmapSize,
  backingCameraScroll,
  backingWorldOrigin,
  loadPhaserBackingDensity,
  PHASER_BACKING_DENSITY_KEY,
  readPhaserBackingResolution,
  savePhaserBackingDensity
} from './phaserBackingResolution';

describe('phaser backing resolution', () => {
  const widths = [326.6875, 360];
  const heights = [707];

  beforeEach(() => {
    localStorage.clear();
    delete (window as Window & { __SUECAO_PHASER_RESOLUTION__?: unknown }).__SUECAO_PHASER_RESOLUTION__;
  });

  it('defaults to 2× and keeps 1× only as an internal override', () => {
    expect(readPhaserBackingResolution()).toBe(2);
    expect(localStorage.getItem(PHASER_BACKING_DENSITY_KEY)).toBe('2');
    (window as Window & { __SUECAO_PHASER_RESOLUTION__?: unknown }).__SUECAO_PHASER_RESOLUTION__ = 1;
    expect(readPhaserBackingResolution()).toBe(1);
    (window as Window & { __SUECAO_PHASER_RESOLUTION__?: unknown }).__SUECAO_PHASER_RESOLUTION__ = 3;
    expect(readPhaserBackingResolution()).toBe(3);
    (window as Window & { __SUECAO_PHASER_RESOLUTION__?: unknown }).__SUECAO_PHASER_RESOLUTION__ = 4;
    expect(readPhaserBackingResolution()).toBe(2);
    delete (window as Window & { __SUECAO_PHASER_RESOLUTION__?: unknown }).__SUECAO_PHASER_RESOLUTION__;
  });

  it('migrates a stored 1× to 2× and keeps a stored 3×', () => {
    localStorage.setItem(PHASER_BACKING_DENSITY_KEY, '1');
    expect(loadPhaserBackingDensity()).toBe(2);
    expect(localStorage.getItem(PHASER_BACKING_DENSITY_KEY)).toBe('2');
    localStorage.setItem(PHASER_BACKING_DENSITY_KEY, '3');
    expect(loadPhaserBackingDensity()).toBe(3);
    savePhaserBackingDensity(2);
    expect(readPhaserBackingResolution()).toBe(2);
    localStorage.setItem(PHASER_BACKING_DENSITY_KEY, '9');
    expect(loadPhaserBackingDensity()).toBe(2);
  });

  it('keeps the world origin at 0 for 2× and 3× on the reference viewport', () => {
    for (const logical of [...widths, ...heights]) {
      for (const resolution of [2, 3] as const) {
        const bitmap = backingBitmapSize(logical, resolution);
        expect(backingWorldOrigin(logical, bitmap, resolution)).toBe(0);
        expect(backingCameraScroll(logical, bitmap)).toBeCloseTo(logical / 2 - bitmap / 2, 6);
      }
    }
  });
});
