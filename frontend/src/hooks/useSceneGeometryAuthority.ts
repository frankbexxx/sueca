/**
 * Authoritative runtime owner for SceneGeometryResult.
 *
 * Lifecycle:
 *   shell / visualViewport / orientation / resize event
 *   → measureGameplayShell
 *   → computeAuthoritativeSceneGeometry(layoutProfile)
 *   → publish only when result key changes
 *
 * layoutProfile comes from renderer-selection authority (Sueca Phaser → V3).
 * Does not resize the Phaser host (Step 2 = snapshot plumbing only).
 */

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { GeometryLayoutProfile, SceneGeometryResult } from '../scene/sceneGeometry';
import { computeAuthoritativeSceneGeometry } from '../runtime/computeAuthoritativeSceneGeometry';
import { measureGameplayShell } from '../runtime/measureGameplayShell';

/**
 * Intrinsic HUD block height plus chrome padding, in CSS px.
 * Reads the panel, not the clipped scores box, so a short band still reports
 * the full content. Returns null when the HUD is not mounted.
 */
export function readPortraitHudContentMinPx(shell: HTMLElement): number | null {
  const chrome = shell.querySelector<HTMLElement>('.in-game-hud-chrome');
  const scores = chrome?.querySelector<HTMLElement>('.in-game-hud-chrome__scores');
  if (!chrome || !scores) return null;
  const panel = scores.querySelector<HTMLElement>('.game-status-panel');
  const strip = scores.querySelector<HTMLElement>('.top-strip');
  const block = panel ?? strip;
  if (!block || block.offsetHeight <= 0) return null;
  const stripStyle = strip ? getComputedStyle(strip) : null;
  const stripPad =
    panel && stripStyle
      ? (parseFloat(stripStyle.paddingTop) || 0) + (parseFloat(stripStyle.paddingBottom) || 0)
      : 0;
  const chromeStyle = getComputedStyle(chrome);
  const chromePad =
    (parseFloat(chromeStyle.paddingTop) || 0) +
    (parseFloat(chromeStyle.paddingBottom) || 0) +
    (parseFloat(chromeStyle.borderTopWidth) || 0) +
    (parseFloat(chromeStyle.borderBottomWidth) || 0);
  return Math.ceil(block.offsetHeight + stripPad + chromePad);
}

export function useSceneGeometryAuthority(
  shellRef: RefObject<HTMLElement | null>,
  layoutProfile: GeometryLayoutProfile = 'default'
): SceneGeometryResult | null {
  const [snapshot, setSnapshot] = useState<SceneGeometryResult | null>(null);
  const [hudContentMinPx, setHudContentMinPx] = useState(0);
  const publishedKeyRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell || typeof ResizeObserver === 'undefined') return;

    const apply = () => {
      const needed = readPortraitHudContentMinPx(shell);
      if (needed == null) return;
      setHudContentMinPx((prev) => {
        if (needed > prev + 1) return needed;
        if (prev > 0 && needed < prev - 8) return needed;
        return prev;
      });
    };

    apply();
    const block =
      shell.querySelector<HTMLElement>('.game-status-panel') ??
      shell.querySelector<HTMLElement>('.top-strip');
    if (!block) return;
    const ro = new ResizeObserver(apply);
    ro.observe(block);
    return () => ro.disconnect();
  }, [shellRef, snapshot]);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell || typeof window === 'undefined') return;

    let cancelled = false;
    let raf = 0;

    const publish = () => {
      if (cancelled) return;
      const measured = measureGameplayShell(shell);
      const computed = computeAuthoritativeSceneGeometry(measured, layoutProfile, {
        portraitHudContentMinPx: hudContentMinPx
      });
      if (!computed.ok) {
        // Invalid raw measure — keep last good snapshot; never crash.
        return;
      }
      if (computed.key === publishedKeyRef.current) return;
      publishedKeyRef.current = computed.key;
      setSnapshot(computed.result);
    };

    /** Coalesce bursty resize/VV/orientation notifications into one measure. */
    const schedulePublish = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = 0;
        publish();
      });
    };

    publish();

    const observers: ResizeObserver[] = [];
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(schedulePublish);
      ro.observe(shell);
      observers.push(ro);
    }

    const vv = window.visualViewport;
    vv?.addEventListener('resize', schedulePublish);
    vv?.addEventListener('scroll', schedulePublish);
    window.addEventListener('resize', schedulePublish);
    window.addEventListener('orientationchange', schedulePublish);

    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      for (const ro of observers) ro.disconnect();
      vv?.removeEventListener('resize', schedulePublish);
      vv?.removeEventListener('scroll', schedulePublish);
      window.removeEventListener('resize', schedulePublish);
      window.removeEventListener('orientationchange', schedulePublish);
    };
  }, [shellRef, layoutProfile, hudContentMinPx]);

  return snapshot;
}
