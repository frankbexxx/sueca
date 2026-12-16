import { loadPhaserBackingDensity } from './phaserBackingResolution';

/**
 * Opt-in frame aggregates for the high-DPI evaluation.
 * Samples stay in memory. A small snapshot may be copied locally.
 * Nothing is sent out, and nothing is written to the gameplay database.
 */

export type GraphicsLoad =
  | 'idle'
  | 'distribution'
  | 'human-selection'
  | 'human-play'
  | 'ai-play'
  | 'trick-collection';

export const GRAPHICS_LOADS: readonly GraphicsLoad[] = [
  'idle',
  'distribution',
  'human-selection',
  'human-play',
  'ai-play',
  'trick-collection'
];

const ENABLED_KEY = 'suecao-eval-graphics-diagnostics';
const SNAPSHOT_KEY = 'suecao-eval-graphics-snapshot';
const SAMPLE_CAP = 2400;

export interface GraphicsLoadInput {
  animatingClear: boolean;
  dragging: boolean;
  selected: boolean;
  handDelta: number;
  trickDelta: number;
  localWasActive: boolean;
  waitingForTrickEnd: boolean;
  ritual: boolean;
}

export function classifyGraphicsLoad(input: GraphicsLoadInput): GraphicsLoad {
  if (input.animatingClear || (input.waitingForTrickEnd && input.trickDelta < 0)) {
    return 'trick-collection';
  }
  if (input.ritual || input.handDelta > 0) return 'distribution';
  if (input.dragging || input.selected) return 'human-selection';
  if (input.handDelta < 0 && input.localWasActive) return 'human-play';
  if (input.trickDelta > 0 && input.localWasActive) return 'human-play';
  if (input.trickDelta > 0) return 'ai-play';
  return 'idle';
}

export interface GraphicsPhaseStats {
  samples: number;
  medianMs: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  over33: number;
  over50: number;
}

export interface GraphicsDiagnosticsSnapshot {
  enabled: boolean;
  density: 1 | 2 | 3 | null;
  devicePixelRatio: number | null;
  bitmap: { w: number; h: number } | null;
  css: { w: number; h: number } | null;
  rendererType: string | null;
  webglVendor: string | null;
  webglRenderer: string | null;
  pointerBoundsDelta: { x: number; y: number } | null;
  phases: Record<GraphicsLoad, GraphicsPhaseStats>;
}

interface PhaseBucket {
  samples: number[];
  over33: number;
  over50: number;
}

let enabledCache: boolean | null = null;
const buckets = new Map<GraphicsLoad, PhaseBucket>();
let contextReader: (() => Partial<GraphicsDiagnosticsSnapshot> | null) | null = null;
let lastPersistAt = 0;

function bucket(phase: GraphicsLoad): PhaseBucket {
  let found = buckets.get(phase);
  if (!found) {
    found = { samples: [], over33: 0, over50: 0 };
    buckets.set(phase, found);
  }
  return found;
}

export function isGraphicsDiagnosticsEnabled(): boolean {
  if (enabledCache != null) return enabledCache;
  if (typeof localStorage === 'undefined') {
    enabledCache = false;
    return false;
  }
  try {
    enabledCache = localStorage.getItem(ENABLED_KEY) === '1';
  } catch {
    enabledCache = false;
  }
  return enabledCache;
}

export function setGraphicsDiagnosticsEnabled(next: boolean): void {
  enabledCache = next;
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(ENABLED_KEY, next ? '1' : '0');
  if (!next) persistGraphicsDiagnostics();
}

export function attachGraphicsDiagnosticsContext(
  reader: (() => Partial<GraphicsDiagnosticsSnapshot> | null) | null
): void {
  contextReader = reader;
}

export function recordGraphicsFrame(deltaMs: number, phase: GraphicsLoad): void {
  if (!isGraphicsDiagnosticsEnabled()) return;
  if (!Number.isFinite(deltaMs) || deltaMs < 0 || deltaMs > 2000) return;
  const target = bucket(phase);
  target.samples.push(deltaMs);
  if (deltaMs > 33) target.over33 += 1;
  if (deltaMs > 50) target.over50 += 1;
  if (target.samples.length > SAMPLE_CAP) {
    const removed = target.samples.shift();
    if (removed != null && removed > 33) target.over33 -= 1;
    if (removed != null && removed > 50) target.over50 -= 1;
  }
  const now = Date.now();
  if (now - lastPersistAt > 2000) {
    lastPersistAt = now;
    persistGraphicsDiagnostics();
  }
}

function percentile(sorted: number[], fraction: number): number | null {
  if (sorted.length === 0) return null;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(fraction * sorted.length) - 1));
  return sorted[index];
}

function phaseStats(phase: GraphicsLoad): GraphicsPhaseStats {
  const target = buckets.get(phase);
  if (!target || target.samples.length === 0) {
    return { samples: 0, medianMs: null, p95Ms: null, p99Ms: null, over33: 0, over50: 0 };
  }
  const sorted = [...target.samples].sort((a, b) => a - b);
  return {
    samples: sorted.length,
    medianMs: percentile(sorted, 0.5),
    p95Ms: percentile(sorted, 0.95),
    p99Ms: percentile(sorted, 0.99),
    over33: target.over33,
    over50: target.over50
  };
}

export function readGraphicsDiagnostics(): GraphicsDiagnosticsSnapshot {
  const live = contextReader?.() ?? null;
  const phases = {} as Record<GraphicsLoad, GraphicsPhaseStats>;
  for (const phase of GRAPHICS_LOADS) phases[phase] = phaseStats(phase);
  return {
    enabled: isGraphicsDiagnosticsEnabled(),
    density: live?.density ?? loadPhaserBackingDensity(),
    devicePixelRatio:
      live?.devicePixelRatio ??
      (typeof window === 'undefined' ? null : window.devicePixelRatio),
    bitmap: live?.bitmap ?? null,
    css: live?.css ?? null,
    rendererType: live?.rendererType ?? null,
    webglVendor: live?.webglVendor ?? null,
    webglRenderer: live?.webglRenderer ?? null,
    pointerBoundsDelta: live?.pointerBoundsDelta ?? null,
    phases
  };
}

export function persistGraphicsDiagnostics(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(readGraphicsDiagnostics()));
  } catch {
    // The evaluation snapshot is optional. A full store must not affect the match.
  }
}

export function loadPersistedGraphicsDiagnostics(): GraphicsDiagnosticsSnapshot | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as GraphicsDiagnosticsSnapshot;
  } catch {
    return null;
  }
}

export function resetGraphicsDiagnosticsForTests(): void {
  enabledCache = null;
  buckets.clear();
  contextReader = null;
  lastPersistAt = 0;
}
