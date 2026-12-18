/**
 * Pure mapping: TableRenderModel → Phaser view entities (no Phaser runtime).
 * Shared by Sueca / Spades / Hearts / King Phaser tables.
 */

import type { Card } from '../../types/game';
import type { KingBid } from '../../models/games/king/kingContracts';
import { formatAuctionActionShort } from '../../models/games/king/kingAuction';
import type { SceneGeometry } from '../../scene/sceneGeometry';
import type { TableRenderModel } from '../../table/tableRenderModel';
import { shouldShowTeamLabel } from '../../utils/playerSeatHelpers';
import { buildCanonicalPhaserLayout } from './buildCanonicalPhaserLayout';
import {
  buildPhaserTableLayout,
  layoutLocalHandPositions,
  layoutOpponentBackPositions,
  layoutOpponentCountBadgePosition,
  layoutTrickSlot,
  playerIndexToCompass,
  resolveAspectMode,
  resolveBottomChromePx,
  PhaserCompass,
  PhaserHandSlot,
  PhaserPoint,
  PhaserTableLayout
} from './phaserTableLayout';
import { computeSeatPresentation } from './phaserSeatPresentation';
import {
  computeTableBannerPresentation,
  trumpSymbolForSuit
} from './phaserTableBanner';
import {
  DEFAULT_RITUAL_ROLE_LABELS,
  ritualRoleChipLabel,
  type RitualRoleLabels
} from '../../table/ritualRoleLabel';

export { formatKingTableBanner, trumpSymbolForSuit } from './phaserTableBanner';
export { computeSeatPresentation } from './phaserSeatPresentation';
export { computeTableBannerPresentation } from './phaserTableBanner';

export type PhaserCardVisualState = 'legal' | 'illegal' | 'inactive';

export interface PhaserHandCardEntity {
  cardIndex: number;
  card: Card;
  textureKey: string;
  position: PhaserHandSlot;
  selected: boolean;
  playableHint: boolean;
  visualState: PhaserCardVisualState;
  canDrag: boolean;
}

export interface PhaserSeatEntity {
  seatIndex: number;
  compass: PhaserCompass;
  name: string;
  teamLabel: string | null;
  /** Spades bid / King auction or role badge. */
  bidLabel: string | null;
  /** Preformatted single-line chrome (shared across variants). */
  labelText: string;
  /** Single-letter presence mark. */
  monogram: string;
  handCount: number;
  isLocal: boolean;
  isActive: boolean;
  isDealer: boolean;
  showActiveHighlight: boolean;
  /** UX-SUECA-03 — ritual focus (independent of trick turn). */
  showRitualHighlight: boolean;
  ritualRole: 'shuffler' | 'cutter' | 'dealer' | 'first-player' | null;
  /** GLOBAL-UI-03 — localized cue when active (null when inactive). */
  turnCueLabel: string | null;
  backPositions: PhaserPoint[];
  labelPosition: PhaserPoint;
  /** Canonical name zone. The pill stays inside it and clear of trick cards. */
  labelZone?: { x: number; y: number; width: number; height: number } | null;
  /**
   * Mini remaining-card count chip (opponents only; null when local or empty).
   * Source: seat.handCount — not a seat number.
   */
  countBadgePosition: PhaserPoint | null;
}

export interface PhaserTrickCardEntity {
  card: Card;
  textureKey: string;
  playerIndex: number;
  compass: PhaserCompass;
  position: PhaserPoint;
  /** Where the card should appear to fly from (seat or hand). */
  origin: PhaserPoint;
  orderIndex: number;
  /** Short winner pulse while waiting for continue. */
  isWinner: boolean;
}

export interface PhaserTableViewModel {
  layout: PhaserTableLayout;
  localHand: PhaserHandCardEntity[];
  seats: PhaserSeatEntity[];
  opponents: PhaserSeatEntity[];
  trick: PhaserTrickCardEntity[];
  activeSeat: number | null;
  /** UX-SUECA-03 — ritual focus seat (null when not in ritual). */
  ritualFocusSeat: number | null;
  ritualRole: 'shuffler' | 'cutter' | 'dealer' | 'first-player' | null;
  dealerSeat: number;
  trumpSuit: string | null;
  trumpLabel: string;
  trumpSymbol: string;
  /** When false, hide the large suit glyph (React strip owns status). */
  showTrumpSymbol: boolean;
  /** When true, trump badge uses accent (e.g. Spades/Hearts broken). */
  bannerAccent: boolean;
  waitingForTrickEnd: boolean;
  /** Seat index that won the last completed trick (presentation). */
  lastTrickWinner: number | null;
  interactionEnabled: boolean;
  /** Manual pause only. Auto-pause does not set this. */
  manualPause: boolean;
  /** Hearts pass: tap toggles selection; no trick drag/play. */
  passSelectionEnabled: boolean;
  localIsActive: boolean;
  spadesBidPhase: boolean;
  spadesBroken: boolean;
  heartsPassPhase: boolean;
  heartsBroken: boolean;
  kingFestaPhase: boolean;
  kingWaitingForChoice: boolean;
  /** Full Spades bid covers the felt. Blind Nil preview does not. */
  spadesFeltBid: boolean;
}

export function cardTextureKey(card: Card): string {
  return `face:${card.rank}_${card.suit}`;
}

/** Pure Spades bid badge text for seat chrome. */
export function formatSpadesBidBadge(
  bid: number | null | undefined,
  bidType: string | undefined,
  waitingForBids: boolean,
  tricksTaken?: number
): string | null {
  const failed = !waitingForBids && (tricksTaken ?? 0) > 0;
  if (bidType === 'nil') return failed ? 'Nil falhado' : 'Nil';
  if (bidType === 'blindNil') return failed ? 'Blind Nil falhado' : 'Blind Nil';
  if (bid == null || bid === undefined) {
    // Pending bids are shown via active seat + HUD — no “…” seat noise.
    return null;
  }
  void waitingForBids;
  return String(bid);
}

function seatLabelRect(
  compass: PhaserCompass,
  geometry?: SceneGeometry | null
): { x: number; y: number; width: number; height: number } | null {
  if (!geometry) return null;
  const label =
    compass === 'north'
      ? geometry.seatLabelRects.north
      : compass === 'west'
        ? geometry.seatLabelRects.west
        : compass === 'east'
          ? geometry.seatLabelRects.east
          : geometry.seatLabelRects.south;
  return { x: label.x, y: label.y, width: label.width, height: label.height };
}

function seatLabelPosition(
  compass: PhaserCompass,
  layout: PhaserTableLayout,
  geometry?: SceneGeometry | null
): PhaserPoint {
  // Step 3B — canonical label regions when SceneGeometry is authoritative.
  if (geometry) {
    const label =
      compass === 'north'
        ? geometry.seatLabelRects.north
        : compass === 'west'
          ? geometry.seatLabelRects.west
          : compass === 'east'
            ? geometry.seatLabelRects.east
            : geometry.seatLabelRects.south;
    return { x: label.x + label.width / 2, y: label.y + label.height / 2 };
  }

  const anchor = layout.seatAnchor[compass];
  if (compass === 'south') {
    return { x: anchor.x, y: anchor.y - layout.cardHeight * 0.55 };
  }
  if (compass === 'north') {
    // UX-P3.4b: more air between identity chrome and the opponent fan.
    return {
      x: anchor.x,
      y: Math.max(12, anchor.y - layout.opponentCardHeight * 1.12)
    };
  }
  // Side labels sit above the vertical stack so backs don't cover names.
  // UX-SEAT-LABELS-02: inward nudge on portrait sides so auction suffixes stay on-canvas
  // (panel clamp in SuecaTableScene is the hard safety net).
  if (compass === 'west' || compass === 'east') {
    const portraitSide =
      layout.aspect === 'portrait' || layout.compactSideSeats;
    if (portraitSide) {
      const inset = layout.compactSideSeats
        ? Math.max(22, layout.opponentCardHeight * 0.28)
        : Math.max(14, layout.opponentCardHeight * 0.2);
      const inward = compass === 'west' ? inset : -inset;
      return {
        x: anchor.x + inward,
        y: anchor.y - layout.opponentCardHeight * 0.95
      };
    }
  }
  return {
    x: anchor.x,
    y: anchor.y - layout.opponentCardHeight * 1.05
  };
}

export function mapTableModelToPhaserView(options: {
  model: TableRenderModel;
  width: number;
  height: number;
  selectedCardIndex?: number | null;
  isLocalCardPlayable?: (cardIndex: number) => boolean;
  getTeamName?: (team: 1 | 2) => string;
  /** Localized active-turn cue (GLOBAL-UI-03), e.g. A JOGAR. */
  activeTurnLabel?: string | null;
  /**
   * Localized Sueca ritual chips. Defaults to Portuguese, the same keys the DOM uses.
   */
  ritualRoleLabels?: RitualRoleLabels;
  /** Window/host size for aspect classification (sheet-safe). Legacy path only. */
  orientationReference?: { width?: number; height?: number } | null;
  /**
   * Step 3B — authoritative SceneGeometry. When provided, felt/seats/trick/hand
   * come from canonical zones (no bottomChromePx / orientationReference).
   */
  sceneGeometry?: SceneGeometry | null;
}): PhaserTableViewModel {
  const {
    model,
    width,
    height,
    selectedCardIndex = null,
    isLocalCardPlayable,
    getTeamName,
    activeTurnLabel = null,
    ritualRoleLabels = DEFAULT_RITUAL_ROLE_LABELS,
    orientationReference = null,
    sceneGeometry = null
  } = options;
  const local = model.localPlayerIndex;
  const spadesUi = model.variantUi.spades;
  const heartsUi = model.variantUi.hearts;
  const kingUi = model.variantUi.king;
  const spadesBidPhase = model.status.spadesBidActive || model.chrome.spadesBidPhase;
  const heartsPassPhase = model.status.heartsPassActive;
  const kingFestaPhase = model.status.festaSheetActive;
  const spadesFeltBid = Boolean(spadesUi?.fullBidPanel);

  let layout: PhaserTableLayout;
  if (sceneGeometry) {
    // Canonical path: ignore phase chrome and orientationReference for geometry.
    layout = buildCanonicalPhaserLayout(sceneGeometry);
  } else {
    const aspect = resolveAspectMode(width, height, orientationReference);
    const bottomChromePx = resolveBottomChromePx(height, aspect, {
      sheetActive: heartsPassPhase || spadesBidPhase || kingFestaPhase,
      // Spades bid: short overlay dock. Hearts pass: panel docks below host (no interior chrome).
      compactSheet: spadesBidPhase,
      dockedBelowHost: heartsPassPhase,
      festaChrome: kingFestaPhase ? model.status.festaSheetChrome : null
    });
    layout = buildPhaserTableLayout(width, height, {
      bottomChromePx,
      orientationReference
    });
  }
  const kingWaitingForChoice = Boolean(kingUi?.waitingForChoice);
  const spadesBroken = Boolean(spadesUi?.spadesBroken);
  const heartsBroken = Boolean(heartsUi?.heartsBroken);
  const passIndices = model.variantUi.heartsPassIndices ?? [];
  const auctionLocale = model.chrome.auctionLocale;
  const auctionActions = model.variantUi.auctionActions;

  const passSelectionEnabled =
    heartsPassPhase &&
    !model.status.isPaused &&
    !model.status.isGameOver;

  const interactionEnabled =
    !model.status.isPaused &&
    !model.status.isGameOver &&
    !model.status.waitingForTrickEnd &&
    !model.status.waitingForRoundStart &&
    !model.status.waitingForRoundEnd &&
    !model.status.waitingForGameStart &&
    !model.status.waitingForEarlyEnd &&
    !model.chrome.handReadOnly &&
    !model.presentation.playLocked &&
    !spadesBidPhase &&
    !heartsPassPhase &&
    !kingFestaPhase;

  const localIsActive =
    interactionEnabled && model.activeSeat === model.localPlayerIndex;

  const handSlots = layoutLocalHandPositions(model.localHand.length, layout);
  const localHand: PhaserHandCardEntity[] = model.localHand.map((card, cardIndex) => {
    const playableHint = isLocalCardPlayable
      ? Boolean(isLocalCardPlayable(cardIndex))
      : true;
    let visualState: PhaserCardVisualState = 'inactive';
    let selected = false;
    if (passSelectionEnabled) {
      visualState = 'legal';
      selected = passIndices.includes(cardIndex);
    } else if (localIsActive) {
      visualState = playableHint ? 'legal' : 'illegal';
      selected = selectedCardIndex === cardIndex;
    } else {
      visualState = 'inactive';
    }
    return {
      cardIndex,
      card,
      textureKey: cardTextureKey(card),
      position: handSlots[cardIndex] ?? {
        x: layout.width / 2,
        y: layout.handY,
        rotationDeg: 0,
        depth: 20
      },
      selected,
      playableHint: passSelectionEnabled ? true : playableHint,
      visualState,
      canDrag: localIsActive && playableHint
    };
  });

  const showTeam = shouldShowTeamLabel(model.variant, model.chrome.showTeamLabels);
  const seats: PhaserSeatEntity[] = model.seats.map((seat) => {
    const compass = playerIndexToCompass(seat.index, local);
    const showActiveHighlight =
      seat.isActive &&
      model.ritualFocusSeat == null &&
      !model.status.isPaused &&
      !model.status.isGameOver &&
      !model.status.waitingForTrickEnd &&
      !heartsPassPhase &&
      !kingFestaPhase &&
      (interactionEnabled || spadesBidPhase);

    const showRitualHighlight = model.ritualFocusSeat === seat.index;
    const ritualRole = showRitualHighlight ? model.ritualRole : null;
    let bidLabel: string | null = null;
    if (showRitualHighlight && ritualRole) {
      bidLabel = ritualRoleChipLabel(ritualRole, ritualRoleLabels);
    } else if (spadesUi && (spadesBidPhase || !spadesUi.waitingForBids)) {
      bidLabel = formatSpadesBidBadge(
        spadesUi.playerBids[seat.index],
        spadesUi.playerBidTypes[seat.index],
        spadesUi.waitingForBids,
        spadesUi.playerTricks?.[seat.index]
      );
    } else if (model.chrome.showAuctionBadges && auctionActions) {
      const action = auctionActions[seat.index] as KingBid | 'pass' | undefined;
      if (action) {
        bidLabel = formatAuctionActionShort(action, auctionLocale);
      }
    } else if (
      kingUi &&
      !kingWaitingForChoice &&
      (kingUi.festaMode || kingUi.phase === 'festa_play')
    ) {
      // One role token max — prefer bidder over beneficiary if same seat.
      if (kingUi.bidderIndex === seat.index) bidLabel = 'Comprador';
      else if (kingUi.beneficiaryIndex === seat.index) bidLabel = 'Beneficiário';
    }

    const teamLabel = showTeam && getTeamName ? getTeamName(seat.team) : null;
    const presentation = computeSeatPresentation({
      name: seat.name,
      handCount: seat.handCount,
      isLocal: seat.isLocal,
      isDealer: seat.isDealer,
      teamLabel,
      secondaryBadge: bidLabel,
      showActiveHighlight,
      // No A JOGAR during ritual — ritual chip is separate chrome.
      activeTurnLabel: showRitualHighlight ? null : activeTurnLabel,
      aspect: layout.aspect,
      compactSide: layout.compactSideSeats && (compass === 'west' || compass === 'east'),
      // Top seat: identity only — team already in score strip for Sueca.
      omitTeam: compass === 'north',
      suppressDealerMark: showRitualHighlight
    });

    const backPositions = seat.isLocal
      ? []
      : layoutOpponentBackPositions(seat.handCount, compass, layout);
    const countBadgePosition =
      !seat.isLocal && seat.handCount > 0
        ? layoutOpponentCountBadgePosition(compass, layout, backPositions)
        : null;

    return {
      seatIndex: seat.index,
      compass,
      name: seat.name,
      teamLabel,
      bidLabel,
      labelText: presentation.labelText,
      monogram: presentation.monogram,
      handCount: seat.handCount,
      isLocal: seat.isLocal,
      isActive: seat.isActive,
      isDealer: seat.isDealer,
      showActiveHighlight: presentation.showActiveRing,
      showRitualHighlight,
      ritualRole,
      turnCueLabel: presentation.turnCueLabel,
      backPositions,
      labelPosition: seatLabelPosition(compass, layout, sceneGeometry),
      labelZone: seatLabelRect(compass, sceneGeometry),
      countBadgePosition
    };
  });

  const opponents = seats.filter((s) => !s.isLocal);

  const trick: PhaserTrickCardEntity[] = model.currentTrick.map((entry) => {
    const compass = playerIndexToCompass(entry.playerIndex, local);
    const origin =
      entry.playerIndex === local
        ? { x: layout.width / 2, y: layout.handY }
        : { ...layout.seatAnchor[compass] };
    return {
      card: entry.card,
      textureKey: cardTextureKey(entry.card),
      playerIndex: entry.playerIndex,
      compass,
      position: layoutTrickSlot(compass, layout),
      origin,
      orderIndex: entry.orderIndex,
      isWinner:
        model.status.waitingForTrickEnd &&
        model.lastTrickWinner != null &&
        entry.playerIndex === model.lastTrickWinner
    };
  });

  const trumpSuit = model.trumpSuit;
  const trumpSymbol = trumpSymbolForSuit(trumpSuit);
  const banner = computeTableBannerPresentation({
    variant: model.variant,
    trumpSuit,
    heartsPassPhase,
    kingFestaPhase,
    kingUi,
    auctionLocale
  });
  const trumpLabel = banner.label;
  const bannerAccent = banner.accent;

  return {
    layout,
    localHand,
    seats,
    opponents,
    trick,
    activeSeat: model.activeSeat,
    ritualFocusSeat: model.ritualFocusSeat,
    ritualRole: model.ritualRole,
    dealerSeat: model.dealerSeat,
    trumpSuit,
    trumpLabel,
    trumpSymbol,
    showTrumpSymbol: banner.showSymbol,
    bannerAccent,
    waitingForTrickEnd: model.status.waitingForTrickEnd,
    lastTrickWinner: model.lastTrickWinner,
    interactionEnabled,
    manualPause: model.status.isPaused,
    passSelectionEnabled,
    localIsActive,
    spadesBidPhase,
    spadesBroken,
    heartsPassPhase,
    heartsBroken,
    kingFestaPhase,
    kingWaitingForChoice,
    spadesFeltBid
  };
}
