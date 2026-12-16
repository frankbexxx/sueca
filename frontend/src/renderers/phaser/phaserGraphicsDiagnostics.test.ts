/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  classifyGraphicsLoad,
  isGraphicsDiagnosticsEnabled,
  readGraphicsDiagnostics,
  recordGraphicsFrame,
  resetGraphicsDiagnosticsForTests,
  setGraphicsDiagnosticsEnabled
} from './phaserGraphicsDiagnostics';

describe('graphics evaluation diagnostics', () => {
  beforeEach(() => {
    localStorage.clear();
    resetGraphicsDiagnosticsForTests();
  });

  it('stays off until the evaluation toggle is explicit', () => {
    expect(isGraphicsDiagnosticsEnabled()).toBe(false);
    recordGraphicsFrame(20, 'idle');
    expect(readGraphicsDiagnostics().phases.idle.samples).toBe(0);
    setGraphicsDiagnosticsEnabled(true);
    expect(isGraphicsDiagnosticsEnabled()).toBe(true);
    recordGraphicsFrame(20, 'idle');
    recordGraphicsFrame(40, 'idle');
    recordGraphicsFrame(60, 'human-play');
    const snapshot = readGraphicsDiagnostics();
    expect(snapshot.phases.idle.samples).toBe(2);
    expect(snapshot.phases.idle.over33).toBe(1);
    expect(snapshot.phases.idle.over50).toBe(0);
    expect(snapshot.phases['human-play'].over50).toBe(1);
    expect(snapshot.phases['human-play'].medianMs).toBe(60);
    expect(JSON.stringify(snapshot)).not.toMatch(/Player|password|pin/i);
  });

  it('classifies the table workload without reading a frame log', () => {
    expect(
      classifyGraphicsLoad({
        animatingClear: false,
        dragging: false,
        selected: false,
        handDelta: 1,
        trickDelta: 0,
        localWasActive: false,
        waitingForTrickEnd: false,
        ritual: false
      })
    ).toBe('distribution');
    expect(
      classifyGraphicsLoad({
        animatingClear: false,
        dragging: true,
        selected: false,
        handDelta: 0,
        trickDelta: 0,
        localWasActive: true,
        waitingForTrickEnd: false,
        ritual: false
      })
    ).toBe('human-selection');
    expect(
      classifyGraphicsLoad({
        animatingClear: true,
        dragging: false,
        selected: false,
        handDelta: 0,
        trickDelta: -1,
        localWasActive: false,
        waitingForTrickEnd: true,
        ritual: false
      })
    ).toBe('trick-collection');
    expect(
      classifyGraphicsLoad({
        animatingClear: false,
        dragging: false,
        selected: false,
        handDelta: 0,
        trickDelta: 1,
        localWasActive: false,
        waitingForTrickEnd: false,
        ritual: false
      })
    ).toBe('ai-play');
  });
});
