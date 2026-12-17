/**
 * Pure deterministic scene geometry calculator.
 * Input: ViewportGeometryInput, plus an optional measured HUD content height.
 * No game/phase/variant/DOM/Phaser.
 */

import {
  PROVISIONAL_CARD_METRICS,
  PROVISIONAL_DESIGN_FRAMES,
  PROVISIONAL_FELT_LAYOUT,
  PROVISIONAL_GEOMETRY_MINIMUMS,
  PROVISIONAL_LANDSCAPE_BANDS,
  PROVISIONAL_LANDSCAPE_MIN_SHELL,
  PROVISIONAL_LOCAL_LAYOUT,
  PROVISIONAL_PORTRAIT_BANDS,
  PROVISIONAL_PORTRAIT_HUD_FIT,
  PROVISIONAL_SUECA_V3_HUD_FIT,
  PROVISIONAL_PROFILE_THRESHOLDS,
  PROVISIONAL_UNSUPPORTED_LIMITS,
  SUECA_PORTRAIT_V3_REF
} from './provisionalSceneGeometryConstants';
import {
  commonTableRequestForScene,
  resolveF42aGeometry
} from './commonTableGeometry';
import type { CommonTableLayoutProfile } from './geometryLayoutProfile';
import type {
  GeometryLayoutProfile,
  Point,
  Rect,
  SceneGeometry,
  SceneGeometryResult,
  SceneProfile,
  ViewportGeometryInput
} from './sceneGeometry';
import { viewportGeometryKey } from './sceneGeometryEquality';

function rect(x: number, y: number, width: number, height: number): Rect {
  return { x, y, width, height };
}

function centerOf(r: Rect): Point {
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

function intersects(a: Rect, b: Rect): boolean {
  return !(
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y
  );
}

function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x - 1e-6 &&
    inner.y >= outer.y - 1e-6 &&
    inner.x + inner.width <= outer.x + outer.width + 1e-6 &&
    inner.y + inner.height <= outer.y + outer.height + 1e-6
  );
}

function numberKey(value: number): string {
  if (Object.is(value, -0)) return '0';
  return String(value);
}

/**
 * Profile from usable safe size + orientation (same usable basis as orientation).
 */
function selectProfile(
  orientation: ViewportGeometryInput['orientation'],
  safeWidth: number,
  safeHeight: number
): SceneProfile {
  const t = PROVISIONAL_PROFILE_THRESHOLDS;
  if (orientation === 'portrait') {
    if (safeWidth <= t.portraitCompactMaxWidth || safeHeight <= t.portraitCompactMaxHeight) {
      return 'portraitCompact';
    }
    return 'portraitStandard';
  }
  if (safeWidth <= t.landscapeCompactMaxWidth || safeHeight <= t.landscapeCompactMaxHeight) {
    return 'landscapeCompact';
  }
  return 'landscapeStandard';
}

function labelRectForSeat(seat: Rect): Rect {
  const w = seat.width * PROVISIONAL_LOCAL_LAYOUT.labelWidthOfSeat;
  const h = seat.height * PROVISIONAL_LOCAL_LAYOUT.labelHeightOfSeat;
  return rect(seat.x + (seat.width - w) / 2, seat.y + (seat.height - h) / 2, w, h);
}

type SeatRectBag = {
  north: Rect;
  west: Rect;
  east: Rect;
  south: Rect;
};

type InternalZones = {
  hudRect: Rect;
  feltRect: Rect;
  seatZones: SeatRectBag;
  seatAnchors: {
    north: Point;
    west: Point;
    east: Point;
    south: Point;
  };
  seatLabelRects: SeatRectBag;
  seatExclusionRects: SeatRectBag;
  trickRect: Rect;
  trickCenter: Point;
  handRect: Rect;
  handBaseline: number;
  handInteractionRect: Rect;
  actionStatusRect: Rect;
  decisionRect: Rect;
  decisionSheetRect: Rect;
  statusPlaqueRect: Rect | null;
  fullSceneModalRect: Rect;
  overlaySafeRect: Rect;
  overlayExclusions: {
    northSeatLabel: Rect;
    westSeatLabel: Rect;
    eastSeatLabel: Rect;
    hand: Rect;
  };
};

function finishZones(
  sceneW: number,
  sceneH: number,
  parts: {
    hudRect: Rect;
    feltRect: Rect;
    northSeat: Rect;
    westSeat: Rect;
    eastSeat: Rect;
    southSeat: Rect;
    trickRect: Rect;
    handRect: Rect;
    handInteractionRect: Rect;
    actionStatusRect: Rect;
    decisionRect: Rect;
    decisionSheetRect: Rect;
    statusPlaqueRect: Rect | null;
  }
): InternalZones {
  const seatZones = {
    north: parts.northSeat,
    west: parts.westSeat,
    east: parts.eastSeat,
    south: parts.southSeat
  };
  const seatLabelRects = {
    north: labelRectForSeat(parts.northSeat),
    west: labelRectForSeat(parts.westSeat),
    east: labelRectForSeat(parts.eastSeat),
    south: labelRectForSeat(parts.southSeat)
  };
  return {
    hudRect: parts.hudRect,
    feltRect: parts.feltRect,
    seatZones,
    seatAnchors: {
      north: centerOf(parts.northSeat),
      west: centerOf(parts.westSeat),
      east: centerOf(parts.eastSeat),
      south: centerOf(parts.southSeat)
    },
    seatLabelRects,
    seatExclusionRects: { ...seatLabelRects },
    trickRect: parts.trickRect,
    trickCenter: centerOf(parts.trickRect),
    handRect: parts.handRect,
    handBaseline: parts.handRect.y + parts.handRect.height,
    handInteractionRect: parts.handInteractionRect,
    actionStatusRect: parts.actionStatusRect,
    decisionRect: parts.decisionRect,
    decisionSheetRect: parts.decisionSheetRect,
    statusPlaqueRect: parts.statusPlaqueRect,
    fullSceneModalRect: rect(0, 0, sceneW, sceneH),
    overlaySafeRect: parts.feltRect,
    overlayExclusions: {
      northSeatLabel: seatLabelRects.north,
      westSeatLabel: seatLabelRects.west,
      eastSeatLabel: seatLabelRects.east,
      hand: parts.handRect
    }
  };
}

function scaleRef(
  r: { x: number; y: number; w: number; h: number },
  sceneScale: number
): Rect {
  return rect(r.x * sceneScale, r.y * sceneScale, r.w * sceneScale, r.h * sceneScale);
}

/** Optional measured HUD content height. Does not select a game or a phase. */
export interface SceneGeometryFitOptions {
  /**
   * CSS px needed by the portrait HUD (panel or team strip + chrome padding).
   * Portrait default bands and Sueca V3 grow to fit it. Absent, non-finite,
   * or already inside the band: zones stay on their reference.
   */
  readonly portraitHudContentMinPx?: number;
}

/**
 * Hand band may shrink only while nominal cards and the selected-card lift
 * still fit in the interaction envelope.
 */
function portraitHandFloorPx(sceneScale: number): number {
  const m = PROVISIONAL_CARD_METRICS;
  const baseCardH = Math.round(m.baseCardWidthAtScale1 * m.aspectHeightOverWidth) * sceneScale;
  const nominalHandDisplayH = baseCardH * m.handPresenceScale;
  const pad = PROVISIONAL_LOCAL_LAYOUT.handInteractionPadY;
  const cardFloor = (nominalHandDisplayH + m.selectedLiftPad) / (1 + 2 * pad);
  return Math.max(PROVISIONAL_GEOMETRY_MINIMUMS.minHandZoneHeightPx, cardFloor);
}

/** Felt floor implied by the existing label and decision minimums. */
function portraitFeltFloorPx(): number {
  const felt = PROVISIONAL_FELT_LAYOUT;
  const mins = PROVISIONAL_GEOMETRY_MINIMUMS;
  const labelNeed =
    mins.minExclusionLabelHeightPx /
    (felt.northSeatHeight * PROVISIONAL_LOCAL_LAYOUT.labelHeightOfSeat);
  const decisionNeed = mins.minDecisionZonePx / felt.decisionHeight;
  return Math.max(labelNeed, decisionNeed);
}

function consumeBand(
  size: number,
  floor: number,
  need: number
): { size: number; need: number } {
  const spare = Math.max(0, size - floor);
  const used = Math.min(spare, Math.max(0, need));
  return { size: size - used, need: need - used };
}

/**
 * Grow the portrait HUD above 14% up to the measured content height.
 * Spends south, then action, then hand slack, then felt.
 */
function fitPortraitBands(
  sceneH: number,
  sceneScale: number,
  contentMinPx: number
): { hudH: number; feltH: number; southH: number; handH: number; actionH: number } {
  const bands = PROVISIONAL_PORTRAIT_BANDS;
  let hudH = sceneH * bands.hud;
  let feltH = sceneH * bands.felt;
  let southH = sceneH * bands.southSeat;
  let handH = sceneH * bands.hand;
  let actionH = sceneH * bands.actionStatus;
  const need0 = contentMinPx - hudH;
  if (!(need0 > 0)) {
    return { hudH, feltH, southH, handH, actionH };
  }
  let need = need0;
  const south = consumeBand(
    southH,
    Math.min(southH, PROVISIONAL_PORTRAIT_HUD_FIT.southFloorPx),
    need
  );
  southH = south.size;
  need = south.need;
  const action = consumeBand(
    actionH,
    Math.min(actionH, PROVISIONAL_PORTRAIT_HUD_FIT.actionFloorPx),
    need
  );
  actionH = action.size;
  need = action.need;
  const hand = consumeBand(handH, Math.min(handH, portraitHandFloorPx(sceneScale)), need);
  handH = hand.size;
  need = hand.need;
  const felt = consumeBand(feltH, Math.min(feltH, portraitFeltFloorPx()), need);
  feltH = felt.size;
  need = felt.need;
  hudH = sceneH - feltH - southH - handH - actionH;
  return { hudH, feltH, southH, handH, actionH };
}

/** DEFAULT zone construction — numerically identical to pre-layoutProfile bands unless the portrait HUD content is taller than 14%. */
function buildDefaultInternalZones(
  sceneW: number,
  sceneH: number,
  portrait: boolean,
  sceneScale: number,
  hudContentMinPx?: number
): InternalZones {
  const bands = portrait ? PROVISIONAL_PORTRAIT_BANDS : PROVISIONAL_LANDSCAPE_BANDS;
  const fitted =
    portrait && hudContentMinPx != null && Number.isFinite(hudContentMinPx)
      ? fitPortraitBands(sceneH, sceneScale, hudContentMinPx)
      : null;
  const hudH = fitted ? fitted.hudH : sceneH * bands.hud;
  const feltH = fitted ? fitted.feltH : sceneH * bands.felt;
  const southH = fitted ? fitted.southH : sceneH * bands.southSeat;
  const handH = fitted ? fitted.handH : sceneH * bands.hand;
  const actionH = fitted ? fitted.actionH : sceneH * bands.actionStatus;

  const hudRect = rect(0, 0, sceneW, hudH);
  const feltRect = rect(0, hudH, sceneW, feltH);
  const southBandY = hudH + feltH;
  const handY = southBandY + southH;
  const actionY = handY + handH;

  const southW = sceneW * PROVISIONAL_LOCAL_LAYOUT.southSeatWidth;
  const southSeat = rect((sceneW - southW) / 2, southBandY, southW, southH);
  const handRect = rect(0, handY, sceneW, handH);
  const actionStatusRect = rect(0, actionY, sceneW, actionH);

  const felt = PROVISIONAL_FELT_LAYOUT;
  const northH = feltRect.height * felt.northSeatHeight;
  const northW = sceneW * felt.northSeatWidth;
  const northSeat = rect((sceneW - northW) / 2, feltRect.y, northW, northH);

  const sideW = feltRect.width * felt.sideSeatWidth;
  const sideH = feltRect.height * felt.sideSeatHeight;
  const sideY = feltRect.y + feltRect.height * felt.sideSeatCenterY - sideH / 2;
  const insetX = feltRect.width * felt.sideSeatInsetX;
  const westSeat = rect(feltRect.x + insetX, sideY, sideW, sideH);
  const eastSeat = rect(feltRect.x + feltRect.width - insetX - sideW, sideY, sideW, sideH);

  const decisionH = feltRect.height * felt.decisionHeight;
  const decisionW = feltRect.width * felt.decisionWidth;
  const decisionRect = rect(
    feltRect.x + (feltRect.width - decisionW) / 2,
    feltRect.y + feltRect.height - decisionH,
    decisionW,
    decisionH
  );

  const trickSize = Math.min(feltRect.width, feltRect.height) * felt.trickSize;
  const trickTop = northSeat.y + northSeat.height;
  const trickBottom = decisionRect.y;
  const trickBandH = Math.max(0, trickBottom - trickTop);
  const trickY = trickTop + (trickBandH - trickSize) / 2;
  const trickRect = rect((sceneW - trickSize) / 2, trickY, trickSize, trickSize);

  const padX = handRect.width * PROVISIONAL_LOCAL_LAYOUT.handInteractionPadX;
  const padY = handRect.height * PROVISIONAL_LOCAL_LAYOUT.handInteractionPadY;
  const handInteractionRect = rect(
    handRect.x + padX,
    Math.max(0, handRect.y - padY),
    handRect.width - padX * 2,
    Math.min(sceneH - Math.max(0, handRect.y - padY), handRect.height + padY * 2)
  );

  const hudBottom = hudRect.y + hudRect.height;
  const decisionSheetRect = rect(
    0,
    hudBottom,
    sceneW,
    Math.max(0, handInteractionRect.y - hudBottom)
  );

  return finishZones(sceneW, sceneH, {
    hudRect,
    feltRect,
    northSeat,
    westSeat,
    eastSeat,
    southSeat,
    trickRect,
    handRect,
    handInteractionRect,
    actionStatusRect,
    decisionRect,
    decisionSheetRect,
    statusPlaqueRect: null
  });
}

function movedY(target: Rect, dy: number): Rect {
  return rect(target.x, target.y + dy, target.width, target.height);
}

/**
 * Grow the V3 HUD to the measured content height. South, hand and action
 * stay put, so nominal cards do not shrink. The trick block drops only
 * through the gap above the south seat; any remainder compresses the gap
 * under the north seat. The felt then stops at the hand.
 */
function fitSuecaPortraitV3Hud(
  parts: {
    hudRect: Rect;
    feltRect: Rect;
    northSeat: Rect;
    westSeat: Rect;
    eastSeat: Rect;
    southSeat: Rect;
    trickRect: Rect;
    handRect: Rect;
    decisionRect: Rect;
    decisionSheetRect: Rect;
    statusPlaqueRect: Rect | null;
  },
  contentMinPx: number | undefined
): void {
  if (contentMinPx == null || !Number.isFinite(contentMinPx)) return;
  const wanted = contentMinPx - parts.hudRect.height;
  if (!(wanted > 0.5)) return;

  const floors = PROVISIONAL_SUECA_V3_HUD_FIT;
  const northBottom = parts.northSeat.y + parts.northSeat.height;
  const upperSlack = Math.max(0, parts.trickRect.y - northBottom - floors.northToTrickFloorPx);
  const trickBottom = parts.trickRect.y + parts.trickRect.height;
  const sideBottom = Math.max(
    parts.westSeat.y + parts.westSeat.height,
    parts.eastSeat.y + parts.eastSeat.height
  );
  const lowerSlack = Math.max(
    0,
    parts.southSeat.y - Math.max(trickBottom, sideBottom) - floors.trickToSouthFloorPx
  );
  const decisionBottom = parts.decisionRect.y + parts.decisionRect.height;
  const decisionSlack = Math.max(
    0,
    parts.handRect.y - decisionBottom - PROVISIONAL_GEOMETRY_MINIMUMS.minDecisionToHandGapPx
  );
  const extra = Math.min(wanted, upperSlack + lowerSlack, decisionSlack);
  if (!(extra > 0.5)) return;

  const upperUsed = Math.min(upperSlack, Math.max(0, extra - lowerSlack));
  const blockShift = extra - upperUsed;

  parts.hudRect = rect(parts.hudRect.x, parts.hudRect.y, parts.hudRect.width, parts.hudRect.height + extra);
  parts.feltRect = rect(
    parts.feltRect.x,
    parts.feltRect.y + extra,
    parts.feltRect.width,
    parts.feltRect.height - extra
  );
  parts.northSeat = movedY(parts.northSeat, extra);
  parts.westSeat = movedY(parts.westSeat, blockShift);
  parts.eastSeat = movedY(parts.eastSeat, blockShift);
  parts.trickRect = movedY(parts.trickRect, blockShift);
  parts.decisionRect = movedY(parts.decisionRect, blockShift);
  parts.decisionSheetRect = movedY(parts.decisionSheetRect, blockShift);
  if (parts.statusPlaqueRect) parts.statusPlaqueRect = movedY(parts.statusPlaqueRect, blockShift);

  const contentBottom = Math.max(
    parts.decisionRect.y + parts.decisionRect.height,
    parts.trickRect.y + parts.trickRect.height,
    parts.westSeat.y + parts.westSeat.height,
    parts.eastSeat.y + parts.eastSeat.height,
    parts.northSeat.y + parts.northSeat.height,
    parts.southSeat.y + parts.southSeat.height
  );
  const feltBottom = parts.feltRect.y + parts.feltRect.height;
  const trimmedBottom = Math.min(feltBottom, Math.max(contentBottom, parts.handRect.y));
  if (trimmedBottom > parts.feltRect.y && trimmedBottom < feltBottom - 0.5) {
    parts.feltRect = rect(
      parts.feltRect.x,
      parts.feltRect.y,
      parts.feltRect.width,
      trimmedBottom - parts.feltRect.y
    );
  }
}

/** Approved Sueca portrait V3 zones from design-frame reference × sceneScale. */
function buildSuecaPortraitV3Zones(
  sceneScale: number,
  sceneW: number,
  sceneH: number,
  hudContentMinPx?: number
): InternalZones {
  const ref = SUECA_PORTRAIT_V3_REF;
  const handRect = scaleRef(ref.hand, sceneScale);
  const parts = {
    hudRect: scaleRef(ref.hud, sceneScale),
    feltRect: scaleRef(ref.felt, sceneScale),
    northSeat: scaleRef(ref.north, sceneScale),
    westSeat: scaleRef(ref.west, sceneScale),
    eastSeat: scaleRef(ref.east, sceneScale),
    southSeat: scaleRef(ref.south, sceneScale),
    trickRect: scaleRef(ref.trick, sceneScale),
    handRect,
    handInteractionRect: handRect,
    actionStatusRect: scaleRef(ref.action, sceneScale),
    decisionRect: scaleRef(ref.decision, sceneScale),
    decisionSheetRect: scaleRef(ref.sheet, sceneScale),
    statusPlaqueRect: scaleRef(ref.statusPlaque, sceneScale)
  };
  fitSuecaPortraitV3Hud(parts, hudContentMinPx);
  return finishZones(sceneW, sceneH, parts);
}

function isCommonTableProfile(
  layoutProfile: GeometryLayoutProfile
): layoutProfile is CommonTableLayoutProfile {
  return (
    layoutProfile === 'commonTable' ||
    layoutProfile === 'commonTableSpades' ||
    layoutProfile === 'commonTableHearts' ||
    layoutProfile === 'commonTableKing'
  );
}

function clampSeat(anchor: Point, felt: Rect, w: number, h: number): Rect {
  const x = Math.min(felt.x + felt.width - w, Math.max(felt.x, anchor.x - w / 2));
  const y = Math.min(felt.y + felt.height - h, Math.max(felt.y, anchor.y - h / 2));
  return rect(x, y, w, h);
}

function namePill(anchor: Point, below: number): Rect {
  const w = 68;
  const h = 18;
  return rect(anchor.x - w / 2, below, w, h);
}

/**
 * Portrait zones from the common table calculator.
 * HUD height is modality-stable. Measured content does not grow the band.
 */
function buildCommonTableZones(
  sceneW: number,
  sceneH: number,
  layoutProfile: CommonTableLayoutProfile
): InternalZones {
  const resolved = resolveF42aGeometry(
    commonTableRequestForScene(sceneW, sceneH, layoutProfile)
  );
  const felt = resolved.felt;
  const seatW = 62;
  const seatH = 42;
  const oppH = resolved.applied.opponentCardHeight;
  const north = clampSeat(resolved.opponentAnchors.north, felt, seatW, seatH);
  const west = clampSeat(resolved.opponentAnchors.west, felt, seatW, seatH);
  const east = clampSeat(resolved.opponentAnchors.east, felt, seatW, seatH);
  const southW = Math.min(168, felt.width - 16);
  const southH = Math.max(20, resolved.namePx);
  const south = rect(
    felt.x + (felt.width - southW) / 2,
    Math.max(felt.y, felt.y + felt.height - southH - 6),
    southW,
    southH
  );
  const trickHalfW = resolved.applied.trickCardWidth / 2;
  const trickHalfH = resolved.applied.trickCardHeight / 2;
  const centers = [
    resolved.trickCenters.north,
    resolved.trickCenters.east,
    resolved.trickCenters.south,
    resolved.trickCenters.west
  ];
  let minX = felt.x + felt.width;
  let minY = felt.y + felt.height;
  let maxX = felt.x;
  let maxY = felt.y;
  for (const point of centers) {
    minX = Math.min(minX, point.x - trickHalfW);
    maxX = Math.max(maxX, point.x + trickHalfW);
    minY = Math.min(minY, point.y - trickHalfH);
    maxY = Math.max(maxY, point.y + trickHalfH);
  }
  minX = Math.max(felt.x, minX);
  minY = Math.max(felt.y, minY);
  maxX = Math.min(felt.x + felt.width, maxX);
  maxY = Math.min(felt.y + felt.height, maxY);
  const trickRect = rect(minX, minY, Math.max(1, maxX - minX), Math.max(1, maxY - minY));
  const crossCenter = {
    x: resolved.trickCenters.north.x,
    y: (resolved.trickCenters.north.y + resolved.trickCenters.south.y) / 2
  };
  const gap = PROVISIONAL_GEOMETRY_MINIMUMS.minDecisionToHandGapPx;
  const decisionRect = rect(felt.x, felt.y, felt.width, Math.max(36, felt.height - gap));
  const handRect = resolved.zones.hand;
  const seatLabelRects = {
    north: namePill(resolved.opponentAnchors.north, resolved.opponentAnchors.north.y + oppH / 2 + 8),
    west: namePill(resolved.opponentAnchors.west, resolved.opponentAnchors.west.y + oppH / 2 + 8),
    east: namePill(resolved.opponentAnchors.east, resolved.opponentAnchors.east.y + oppH / 2 + 8),
    south
  };
  const seatZones = { north, west, east, south };
  return {
    hudRect: resolved.zones.hud,
    feltRect: felt,
    seatZones,
    seatAnchors: {
      north: resolved.opponentAnchors.north,
      west: resolved.opponentAnchors.west,
      east: resolved.opponentAnchors.east,
      south: { x: south.x + south.width / 2, y: south.y + south.height / 2 }
    },
    seatLabelRects,
    seatExclusionRects: { ...seatLabelRects },
    trickRect,
    trickCenter: crossCenter,
    handRect,
    handBaseline: handRect.y + handRect.height,
    handInteractionRect: handRect,
    actionStatusRect: resolved.zones.controls,
    decisionRect,
    decisionSheetRect: felt,
    statusPlaqueRect: null,
    fullSceneModalRect: rect(0, 0, sceneW, sceneH),
    overlaySafeRect: felt,
    overlayExclusions: {
      northSeatLabel: seatLabelRects.north,
      westSeatLabel: seatLabelRects.west,
      eastSeatLabel: seatLabelRects.east,
      hand: handRect
    }
  };
}

function buildInternalZones(
  sceneW: number,
  sceneH: number,
  portrait: boolean,
  layoutProfile: GeometryLayoutProfile,
  sceneScale: number,
  hudContentMinPx?: number
): { zones: InternalZones; effectiveLayout: GeometryLayoutProfile } {
  if (layoutProfile === 'suecaPortraitV3' && portrait) {
    return {
      zones: buildSuecaPortraitV3Zones(sceneScale, sceneW, sceneH, hudContentMinPx),
      effectiveLayout: 'suecaPortraitV3'
    };
  }
  return {
    zones: buildDefaultInternalZones(sceneW, sceneH, portrait, sceneScale, hudContentMinPx),
    effectiveLayout: 'default'
  };
}

/**
 * Enforce every GeometryMinimums field against the zone it names.
 * Also apply PROVISIONAL_UNSUPPORTED_LIMITS scene-size floors.
 *
 * Check order (first failure wins inside this helper):
 * scene width → scene height → decision zone → hand zone →
 * N/W/E exclusion labels → decision-to-hand gap.
 */
function minimumsSatisfied(sceneW: number, sceneH: number, zones: InternalZones): boolean {
  const m = PROVISIONAL_GEOMETRY_MINIMUMS;
  const limits = PROVISIONAL_UNSUPPORTED_LIMITS;

  if (sceneW < limits.minSceneWidthPx) return false;
  if (sceneH < limits.minSceneHeightPx) return false;

  if (zones.decisionRect.width < m.minDecisionZonePx) return false;
  if (zones.decisionRect.height < m.minDecisionZonePx) return false;

  if (zones.handRect.height < m.minHandZoneHeightPx) return false;

  // N/W/E only — south label height is not claimed under landscape provisional bands.
  for (const label of [
    zones.seatLabelRects.north,
    zones.seatLabelRects.west,
    zones.seatLabelRects.east
  ]) {
    if (label.width < m.minExclusionLabelWidthPx) return false;
    if (label.height < m.minExclusionLabelHeightPx) return false;
  }

  const decisionBottom = zones.decisionRect.y + zones.decisionRect.height;
  const gap = zones.handRect.y - decisionBottom;
  if (gap < m.minDecisionToHandGapPx) return false;

  return true;
}

function invariantsHold(zones: InternalZones, layoutProfile: GeometryLayoutProfile): boolean {
  const scene = zones.fullSceneModalRect;
  if (!contains(scene, zones.hudRect)) return false;
  if (!contains(scene, zones.feltRect)) return false;
  if (!contains(scene, zones.handRect)) return false;
  if (!contains(scene, zones.actionStatusRect)) return false;
  if (!contains(zones.feltRect, zones.trickRect)) return false;
  if (!contains(zones.feltRect, zones.decisionRect)) return false;
  if (!contains(zones.feltRect, zones.seatZones.north)) return false;
  if (!contains(zones.feltRect, zones.seatZones.west)) return false;
  if (!contains(zones.feltRect, zones.seatZones.east)) return false;
  if (!contains(scene, zones.seatZones.south)) return false;
  if (!contains(scene, zones.decisionSheetRect)) return false;
  if (zones.decisionSheetRect.height <= 0) return false;
  // Step 3C hard rules — overlay may cover felt/seats; never HUD or hand interaction.
  if (intersects(zones.decisionSheetRect, zones.hudRect)) return false;
  if (intersects(zones.decisionSheetRect, zones.handInteractionRect)) return false;
  if (intersects(zones.decisionRect, zones.handRect)) return false;
  if (layoutProfile === 'default') {
    // DEFAULT: decision plaque must not cover N/W/E exclusion labels.
    if (intersects(zones.decisionRect, zones.seatExclusionRects.north)) return false;
    if (intersects(zones.decisionRect, zones.seatExclusionRects.west)) return false;
    if (intersects(zones.decisionRect, zones.seatExclusionRects.east)) return false;
  }
  // V3: overlays may intentionally cover seats/felt/trick; hand∩felt allowed.
  if (zones.statusPlaqueRect) {
    if (!contains(scene, zones.statusPlaqueRect)) return false;
  }
  return true;
}

/**
 * Calculate immutable scene geometry from a normalized viewport input.
 * Optional layoutProfile selects zone construction (default preserves legacy bands).
 * Optional fit options may raise the portrait HUD to a measured content height.
 * Does not accept game phase.
 */
export function calculateSceneGeometry(
  input: ViewportGeometryInput,
  layoutProfile: GeometryLayoutProfile = 'default',
  options?: SceneGeometryFitOptions
): SceneGeometryResult {
  const safeRect = rect(
    input.safeInsets.left,
    input.safeInsets.top,
    input.width - input.safeInsets.left - input.safeInsets.right,
    input.height - input.safeInsets.top - input.safeInsets.bottom
  );

  // Unsupported reason precedence:
  // 1) non-positive safe rect → viewport_too_small
  // 2) landscape below tablet shell gate → viewport_too_small
  // 3) sceneScale below floor → viewport_too_small
  // 4) topology invariants fail → minimums_unsatisfied
  // 5) zone / scene-size minimums fail → minimums_unsatisfied
  if (safeRect.width <= 0 || safeRect.height <= 0) {
    return { supported: false, reason: 'viewport_too_small', input };
  }

  // input.orientation must be derived from usable safe size (see normalizeViewport).
  // Landscape tablet gate uses measured shell width/height (product: W≥1024 ∧ H≥600).
  if (
    input.orientation === 'landscape' &&
    (input.width < PROVISIONAL_LANDSCAPE_MIN_SHELL.width ||
      input.height < PROVISIONAL_LANDSCAPE_MIN_SHELL.height)
  ) {
    return { supported: false, reason: 'viewport_too_small', input };
  }

  const profile = selectProfile(input.orientation, safeRect.width, safeRect.height);
  const designFrame = PROVISIONAL_DESIGN_FRAMES[profile];
  const sceneScale = Math.min(
    safeRect.width / designFrame.width,
    safeRect.height / designFrame.height
  );

  if (sceneScale < PROVISIONAL_UNSUPPORTED_LIMITS.minSceneScale) {
    return { supported: false, reason: 'viewport_too_small', input };
  }

  const sceneW = designFrame.width * sceneScale;
  const sceneH = designFrame.height * sceneScale;
  const sceneFrame = rect(
    safeRect.x + (safeRect.width - sceneW) / 2,
    safeRect.y + (safeRect.height - sceneH) / 2,
    sceneW,
    sceneH
  );

  const letterbox = {
    left: sceneFrame.x - safeRect.x,
    top: sceneFrame.y - safeRect.y,
    right: safeRect.x + safeRect.width - (sceneFrame.x + sceneFrame.width),
    bottom: safeRect.y + safeRect.height - (sceneFrame.y + sceneFrame.height)
  };

  if (isCommonTableProfile(layoutProfile) && input.orientation === 'portrait') {
    const sceneW = safeRect.width;
    const sceneH = safeRect.height;
    const sceneFrame = rect(safeRect.x, safeRect.y, sceneW, sceneH);
    const zones = buildCommonTableZones(sceneW, sceneH, layoutProfile);
    const portraitInput = input;
    if (!invariantsHold(zones, layoutProfile) || !minimumsSatisfied(sceneW, sceneH, zones)) {
      return { supported: false, reason: 'minimums_unsatisfied', input: portraitInput };
    }
    const geometryKey = [
      'v1',
      'common',
      viewportGeometryKey(input),
      layoutProfile,
      numberKey(zones.hudRect.height)
    ].join('::');
    const geometry: SceneGeometry = {
      geometryVersion: 1,
      geometryKey,
      viewport: input,
      safeInsets: input.safeInsets,
      orientation: input.orientation,
      profile: selectProfile(input.orientation, sceneW, sceneH),
      layoutProfile,
      designFrame: { width: sceneW, height: sceneH },
      sceneFrame,
      sceneScale: 1,
      letterbox: { left: 0, top: 0, right: 0, bottom: 0 },
      safeRect,
      ...zones,
      minimums: PROVISIONAL_GEOMETRY_MINIMUMS
    };
    return { supported: true, geometry };
  }

  const portrait = input.orientation === 'portrait';
  const hudContentMinPx = options?.portraitHudContentMinPx;
  const { zones, effectiveLayout } = buildInternalZones(
    sceneW,
    sceneH,
    portrait,
    layoutProfile,
    sceneScale,
    hudContentMinPx
  );

  if (!invariantsHold(zones, effectiveLayout)) {
    return { supported: false, reason: 'minimums_unsatisfied', input };
  }
  if (!minimumsSatisfied(sceneW, sceneH, zones)) {
    return { supported: false, reason: 'minimums_unsatisfied', input };
  }

  const baselineHud =
    effectiveLayout === 'suecaPortraitV3'
      ? SUECA_PORTRAIT_V3_REF.hud.h * sceneScale
      : portrait && effectiveLayout === 'default'
        ? sceneH * PROVISIONAL_PORTRAIT_BANDS.hud
        : null;
  const hudFitted = baselineHud != null && Math.abs(zones.hudRect.height - baselineHud) > 0.05;
  // DEFAULT keys stay v1::…; V3 appends layout suffix only when effective.
  // hudFit is appended only when the measured content actually raised the band.
  const geometryKey = [
    'v1',
    profile,
    viewportGeometryKey(input),
    numberKey(sceneScale),
    ...(effectiveLayout === 'default' ? [] : [effectiveLayout]),
    ...(hudFitted ? [`hudFit:${numberKey(zones.hudRect.height)}`] : [])
  ].join('::');

  const geometry: SceneGeometry = {
    geometryVersion: 1,
    geometryKey,
    viewport: input,
    safeInsets: input.safeInsets,
    orientation: input.orientation,
    profile,
    layoutProfile: effectiveLayout,
    designFrame,
    sceneFrame,
    sceneScale,
    letterbox,
    safeRect,
    ...zones,
    minimums: PROVISIONAL_GEOMETRY_MINIMUMS
  };

  return { supported: true, geometry };
}

/** Test/helper: whether two scene-local rects intersect. */
export function rectsIntersect(a: Rect, b: Rect): boolean {
  return intersects(a, b);
}

/** Test/helper: whether outer contains inner. */
export function rectContains(outer: Rect, inner: Rect): boolean {
  return contains(outer, inner);
}
