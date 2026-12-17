/**
 * Common table geometry (F4.2C).
 * Approved decisions D01–D18 are fixed. The pixel values in
 * F42A_EXPERIMENTAL_DEFAULTS are the accepted experimental baseline, not production sizes.
 * Portrait Phaser tables use this calculator. The previous zone builders stay in the tree
 * as the technical rollback and are not a second active authority for that path.
 */

import type { CommonTableLayoutProfile } from './geometryLayoutProfile';

export const CARD_SOURCE_WIDTH = 352;
export const CARD_SOURCE_HEIGHT = 512;
export const CARD_ASPECT = CARD_SOURCE_WIDTH / CARD_SOURCE_HEIGHT;

/** Provisional values chosen by the author in the browser on 2026-12-16. Not production sizes. */
export const F42A_EXPERIMENTAL_DEFAULTS = {
  margin: 10,
  localCardHeight: 90,
  trickCardHeight: 68,
  crossGap: 88,
  opponentCardHeight: 48,
  feltRadius: 14,
  crossShift: 0,
  opponentShift: 0
} as const;

export type F42aModality =
  | 'sueca'
  | 'hearts'
  | 'spades'
  | 'spades-nil'
  | 'blind-nil'
  | 'king'
  | 'king-synthetic';

export interface F42aGeometryRequest {
  frameWidth: number;
  frameHeight: number;
  textScale: number;
  margin: number;
  localCardHeight: number;
  trickCardHeight: number;
  crossGap: number;
  opponentCardHeight: number;
  /** Vertical offset of the cross centre from the useful-area centre. */
  crossShift: number;
  /** Vertical offset of the side opponents from the felt midline. */
  opponentShift: number;
  modality: F42aModality;
  handCount: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface F42aGeometry {
  requested: {
    localCardHeight: number;
    trickCardHeight: number;
    opponentCardHeight: number;
    crossGap: number;
  };
  applied: {
    localCardHeight: number;
    trickCardHeight: number;
    opponentCardHeight: number;
    crossGap: number;
    crossShift: number;
    opponentShift: number;
    localCardWidth: number;
    trickCardWidth: number;
    opponentCardWidth: number;
  };
  zones: { hud: Rect; table: Rect; hand: Rect; controls: Rect };
  felt: Rect;
  liftPx: number;
  namePx: number;
  handStep: number;
  handFullySeparated: boolean;
  visibleStrip: number;
  avatarSlot: Rect;
  hudRows: number;
  trickCenters: { north: Point; east: Point; south: Point; west: Point };
  opponentAnchors: { north: Point; west: Point; east: Point };
  localCardCenters: Point[];
  trickOverlaps: boolean;
  /** Last-trick panel size after fitting the same trick parameters into the felt. */
  lastTrick: { cardWidth: number; cardHeight: number; gap: number; caption: number };
  warnings: string[];
}

const MIN_CARD = 28;

export function hudRowsFor(modality: F42aModality): number {
  return modality === 'king' || modality === 'king-synthetic' ? 3 : 2;
}

export function cardWidth(height: number): number {
  return height * CARD_ASPECT;
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function scoreTableModality(modality: F42aModality): boolean {
  return modality === 'hearts' || modality === 'king' || modality === 'king-synthetic';
}

function spadesModality(modality: F42aModality): boolean {
  return modality === 'spades' || modality === 'spades-nil' || modality === 'blind-nil';
}

/**
 * D23–D26. Heights follow the content, not a shared band.
 * Sueca: three blocks. Spades: the same three blocks plus vazas, bags and the centre line.
 * Hearts and both King modes share the five-column table plus context,
 * so King negatives and Festas keep the same HUD height.
 */
function hudHeight(modality: F42aModality, textScale: number): number {
  const pad = Math.round(6 * textScale);
  if (scoreTableModality(modality)) {
    const table = Math.round(72 * textScale);
    const context = Math.round(24 * textScale);
    const action = Math.round(24 * textScale);
    return pad * 2 + table + context + action + Math.round(8 * textScale);
  }
  const block = Math.round((spadesModality(modality) ? 104 : 76) * textScale);
  return pad * 2 + block;
}

function controlsHeight(textScale: number): number {
  const button = Math.max(44, Math.round(48 * textScale));
  const pad = Math.round(8 * textScale);
  return pad * 2 + button;
}

function handBandHeight(localCardHeight: number, textScale: number): { height: number; lift: number; name: number } {
  const lift = Math.round(localCardHeight * 0.16);
  const name = Math.round(22 * textScale);
  // D22 — the local name lives in the felt, above the hand. The lift stays
  // inside this band so a raised card does not meet the name.
  const height = 8 + lift + localCardHeight + 8;
  return { height, lift, name };
}

function crossOverlaps(_trickHeight: number, crossGap: number): boolean {
  return crossGap < 0;
}

function neededTableHeight(trickHeight: number, opponentHeight: number, crossGap: number, textScale: number): number {
  const name = Math.round(16 * textScale);
  const oppBlock = opponentHeight + 4 + name;
  const crossVertical = trickHeight + Math.max(crossGap, 0) + trickHeight;
  return 8 + oppBlock + 8 + crossVertical + 8;
}

export function resolveF42aGeometry(request: F42aGeometryRequest): F42aGeometry {
  const warnings: string[] = [];
  const textScale = request.textScale > 0 ? request.textScale : 1;
  const margin = Math.max(0, request.margin);
  let local = Math.max(MIN_CARD, request.localCardHeight);
  let trick = Math.max(MIN_CARD, request.trickCardHeight);
  let opponent = Math.max(20, request.opponentCardHeight);
  let gap = Math.max(0, request.crossGap);

  if (local <= trick) {
    local = trick + 8;
    warnings.push('local-not-larger');
  }

  const frameW = request.frameWidth;
  const frameH = request.frameHeight;
  const rows = hudRowsFor(request.modality);
  const hudH = hudHeight(request.modality, textScale);
  const controlsH = controlsHeight(textScale);

  for (let i = 0; i < 10; i += 1) {
    const hand = handBandHeight(local, textScale);
    const tableH = frameH - hudH - hand.height - controlsH;
    const need = neededTableHeight(trick, opponent, gap, textScale);
    if (tableH >= need) break;
    const factor = Math.max(0.82, Math.min(0.94, tableH / Math.max(need, 1)));
    const nextLocal = Math.max(MIN_CARD, local * factor);
    const nextTrick = Math.max(MIN_CARD, trick * factor);
    const nextOpp = Math.max(20, opponent * factor);
    if (nextLocal === local && nextTrick === trick && nextOpp === opponent) {
      warnings.push('fit-short');
      break;
    }
    local = nextLocal;
    trick = nextTrick;
    opponent = nextOpp;
    if (local <= trick) local = trick + 8;
    warnings.push('fitted-to-frame');
  }

  const hand = handBandHeight(local, textScale);
  const tableH = Math.max(0, frameH - hudH - hand.height - controlsH);
  const need = neededTableHeight(trick, opponent, gap, textScale);
  if (tableH + 0.5 < need) warnings.push('table-short');

  const zones = {
    hud: { x: 0, y: 0, width: frameW, height: hudH },
    table: { x: 0, y: hudH, width: frameW, height: tableH },
    hand: { x: 0, y: hudH + tableH, width: frameW, height: hand.height },
    controls: { x: 0, y: hudH + tableH + hand.height, width: frameW, height: controlsH }
  };
  const felt: Rect = {
    x: margin,
    y: hudH,
    width: Math.max(0, frameW - margin * 2),
    height: tableH
  };

  const localW = cardWidth(local);
  const oppW = cardWidth(opponent);
  const count = Math.max(0, Math.floor(request.handCount));
  const inner = felt.width;
  let handStep = 0;
  let fully = true;
  if (count > 1) {
    const fitStep = (inner - localW) / (count - 1);
    handStep = Math.min(localW, Math.max(0, fitStep));
    fully = fitStep + 0.01 >= localW;
  }
  const visibleStrip = count <= 1 ? localW : Math.min(localW, handStep);
  if (count > 1 && visibleStrip < 44) warnings.push('touch-strip');

  let trickOverlaps = false;

  const feltCx = felt.x + felt.width / 2;
  const nameLine = Math.round(16 * textScale);
  const stackHalf = oppW / 2 + 5;
  const nameHalf = 34;
  const sideInset = Math.max(stackHalf, nameHalf) + 4;
  const northAnchorY = felt.y + 10 + opponent / 2;
  const sideBase = felt.y + felt.height * 0.5 + request.opponentShift;
  const sideMin = felt.y + opponent / 2 + nameLine + 12;
  const sideMax = felt.y + felt.height - nameLine - 8;
  const sideY = Math.min(sideMax, Math.max(sideMin, sideBase));
  if (Math.abs(sideY - sideBase) > 0.5) warnings.push('opponent-clamped');
  const opponentAnchors = {
    north: { x: round(feltCx), y: round(northAnchorY) },
    west: { x: round(felt.x + sideInset), y: round(sideY) },
    east: { x: round(felt.x + felt.width - sideInset), y: round(sideY) }
  };

  const usefulTop = northAnchorY + opponent / 2 + 4 + nameLine + 12;
  const usefulBottom = felt.y + felt.height - 8;
  const usefulCy = (usefulTop + usefulBottom) / 2 + request.crossShift;
  const layoutCross = (crossGap: number, cardH: number) => {
    const cardW = cardWidth(cardH);
    const ax = crossGap / 2 + cardW / 2;
    const ay = crossGap / 2 + cardH / 2;
    const lowCy = felt.y + 8 + ay + cardH / 2;
    const highCy = felt.y + felt.height - 8 - ay - cardH / 2;
    const cy = Math.min(highCy, Math.max(lowCy, usefulCy));
    const lowCx = felt.x + 8 + ax + cardW / 2;
    const highCx = felt.x + felt.width - 8 - ax - cardW / 2;
    const cx = Math.min(highCx, Math.max(lowCx, feltCx));
    return {
      cardW,
      clamped: Math.abs(cy - usefulCy) > 0.5 || Math.abs(cx - feltCx) > 0.5,
      north: { x: round(cx), y: round(cy - ay) },
      south: { x: round(cx), y: round(cy + ay) },
      west: { x: round(cx - ax), y: round(cy) },
      east: { x: round(cx + ax), y: round(cy) }
    };
  };
  const opponentBlocks = (['north', 'west', 'east'] as const).flatMap((seat) => {
    const anchor = opponentAnchors[seat];
    const pillY = anchor.y + opponent / 2 + 8 + 9;
    return [
      { x: anchor.x, y: anchor.y, hw: stackHalf, hh: opponent / 2 },
      { x: anchor.x, y: pillY, hw: 34, hh: 9 }
    ];
  });
  const hitsOpponent = (centers: Point[], cardW: number, cardH: number) => centers.some((card) =>
    opponentBlocks.some((box) =>
      Math.abs(card.x - box.x) < cardW / 2 + box.hw + 3 &&
      Math.abs(card.y - box.y) < cardH / 2 + box.hh + 3
    )
  );
  let fitGap = gap;
  let fitTrick = trick;
  let placed = layoutCross(fitGap, fitTrick);
  let fitted = false;
  for (let step = 0; step < 28 && hitsOpponent([placed.north, placed.east, placed.south, placed.west], placed.cardW, fitTrick); step += 1) {
    fitted = true;
    if (fitGap > 12) fitGap = Math.max(12, fitGap * 0.9);
    else fitTrick = Math.max(MIN_CARD, fitTrick * 0.94);
    placed = layoutCross(fitGap, fitTrick);
  }
  if (fitted) warnings.push(hitsOpponent([placed.north, placed.east, placed.south, placed.west], placed.cardW, fitTrick) ? 'cross-opponent' : 'cross-fitted');
  if (placed.clamped) warnings.push('cross-clamped');
  const north = placed.north;
  const south = placed.south;
  const west = placed.west;
  const east = placed.east;
  const trickWFit = placed.cardW;
  const trickFit = fitTrick;
  const gapFit = fitGap;
  trickOverlaps = crossOverlaps(trickFit, gapFit);
  if (trickOverlaps) warnings.push('trick-overlap');

  const restY = zones.hand.y + 8 + hand.lift + local / 2;
  const rowWidth = count <= 1 ? localW : localW + (count - 1) * handStep;
  const rowLeft = felt.x + (felt.width - rowWidth) / 2;
  const localCardCenters: Point[] = [];
  for (let i = 0; i < count; i += 1) {
    localCardCenters.push({
      x: round(rowLeft + localW / 2 + i * handStep),
      y: round(restY)
    });
  }

  const avatarSlot: Rect = {
    x: felt.x + 8,
    y: felt.y + felt.height - hand.name - 6,
    width: 28,
    height: hand.name
  };

  const westLabelLeft = opponentAnchors.west.x - 34;
  const eastLabelLeft = opponentAnchors.east.x - 34;
  if (westLabelLeft < felt.x || eastLabelLeft + 68 > felt.x + felt.width) {
    warnings.push('opponent-label-edge');
  }

  const caption = Math.round(16 * textScale);
  const lastMaxW = Math.max(80, felt.width - 24);
  const lastMaxH = Math.max(80, felt.height - 156);
  let lastH = trickFit;
  let lastGap = gapFit;
  for (let guard = 0; guard < 10; guard += 1) {
    const neededW = 3 * cardWidth(lastH) + 2 * lastGap;
    const neededH = 3 * lastH + 2 * lastGap + caption;
    if (neededW <= lastMaxW && neededH <= lastMaxH && lastGap >= caption + 4) break;
    const factor = Math.min(lastMaxW / Math.max(neededW, 1), lastMaxH / Math.max(neededH, 1), 0.96);
    const scaled = Math.max(0.78, factor);
    if (lastGap > caption + 4) lastGap = Math.max(caption + 4, lastGap * scaled);
    lastH *= scaled;
  }

  return {
    requested: {
      localCardHeight: request.localCardHeight,
      trickCardHeight: request.trickCardHeight,
      opponentCardHeight: request.opponentCardHeight,
      crossGap: request.crossGap
    },
    applied: {
      localCardHeight: round(local),
      trickCardHeight: round(trickFit),
      opponentCardHeight: round(opponent),
      crossGap: round(gapFit),
      crossShift: round(request.crossShift),
      opponentShift: round(request.opponentShift),
      localCardWidth: round(localW),
      trickCardWidth: round(trickWFit),
      opponentCardWidth: round(oppW)
    },
    zones,
    felt,
    liftPx: hand.lift,
    namePx: hand.name,
    handStep: round(handStep),
    handFullySeparated: fully,
    visibleStrip: round(visibleStrip),
    avatarSlot,
    hudRows: rows,
    trickCenters: { north, east, south, west },
    opponentAnchors,
    localCardCenters,
    trickOverlaps,
    lastTrick: {
      cardWidth: round(cardWidth(lastH)),
      cardHeight: round(lastH),
      gap: round(lastGap),
      caption
    },
    warnings
  };
}

function modalityForProfile(profile: CommonTableLayoutProfile): F42aModality {
  if (profile === 'commonTableKing') return 'king';
  if (profile === 'commonTableHearts') return 'hearts';
  if (profile === 'commonTableSpades') return 'spades';
  return 'sueca';
}

export function commonTableRequestForScene(
  frameWidth: number,
  frameHeight: number,
  profile: CommonTableLayoutProfile
): F42aGeometryRequest {
  return defaultGeometryRequest({
    frameWidth,
    frameHeight,
    textScale: 1,
    modality: modalityForProfile(profile),
    handCount: 10
  });
}

export function defaultGeometryRequest(
  partial: Partial<F42aGeometryRequest> = {}
): F42aGeometryRequest {
  return {
    frameWidth: 360,
    frameHeight: 707,
    textScale: 1,
    margin: F42A_EXPERIMENTAL_DEFAULTS.margin,
    localCardHeight: F42A_EXPERIMENTAL_DEFAULTS.localCardHeight,
    trickCardHeight: F42A_EXPERIMENTAL_DEFAULTS.trickCardHeight,
    crossGap: F42A_EXPERIMENTAL_DEFAULTS.crossGap,
    opponentCardHeight: F42A_EXPERIMENTAL_DEFAULTS.opponentCardHeight,
    crossShift: F42A_EXPERIMENTAL_DEFAULTS.crossShift,
    opponentShift: F42A_EXPERIMENTAL_DEFAULTS.opponentShift,
    modality: 'sueca',
    handCount: 10,
    ...partial
  };
}
