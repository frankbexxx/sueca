/**
 * Sueca / Spades Phaser table scene — visual consumer of TableRenderModel only.
 * No engine imports.
 */

import Phaser from 'phaser';
import type { Card } from '../../types/game';
import type { TableRenderModel } from '../../table/tableRenderModel';
import type { SceneGeometry } from '../../scene/sceneGeometry';
import { sceneGeometryKey } from '../../scene/sceneGeometryEquality';
import { getCardBackPath, getPublicAssetPath } from '../../constants/cardAssets';
import { DEFAULT_CARD_BACK_ID } from '../../constants/cardDeckRegistry';
import {
  mapTableModelToPhaserView,
  PhaserHandCardEntity,
  PhaserTableViewModel
} from './mapTableModelToPhaserView';
import {
  getHandCardVisualPresentation,
  phaserHandSpriteYOffset,
  type HandCardVisualPresentation
} from './phaserHandVisual';
import { resolveHandHitAreaMode } from './phaserHandInput';
import {
  createCardFacePlate,
  setContainedCardArt,
  setContainedCardHitArea,
  texturePixelSize
} from './phaserCardDisplay';
import { containDisplaySize, CARD_FRAME_ASPECT } from '../../constants/cardDisplayContract';
import {
  DEFAULT_THEME,
  PhaserThemeView,
  resolvePhaserThemeFromDom,
  themesEqual
} from './phaserTheme';
import {
  isStaleGeneration,
  nextSyncGeneration,
  PLAY_CLICK_LOCK_MS
} from './phaserSyncGuards';
import { shouldCancelSelectionOnEmptyFelt } from '../../table/canonicalCardActions';
import { applyGameplayClockPause, applyGameplayTweenPause } from '../../utils/pauseGatedTimer';
import { resolveOrientationReference } from './phaserPremiumLayout';
import { clampSeatChromePanelX, pointInDropZone } from './phaserTableLayout';
import { PREMIUM_TABLE, premiumTrickDepth } from './phaserPremiumLayout';
import {
  backingBitmapSize,
  backingCameraScroll,
  readPhaserBackingResolution,
  type PhaserBackingDensity
} from './phaserBackingResolution';
import {
  classifyGraphicsLoad,
  isGraphicsDiagnosticsEnabled,
  recordGraphicsFrame,
  type GraphicsDiagnosticsSnapshot
} from './phaserGraphicsDiagnostics';
import type { RitualRoleLabels } from '../../table/ritualRoleLabel';

function handCardVisual(
  entity: PhaserHandCardEntity,
  view: PhaserTableViewModel,
  hovered = false
): HandCardVisualPresentation {
  return getHandCardVisualPresentation({
    visualState: entity.visualState,
    selected: entity.selected,
    canDrag: entity.canDrag,
    passSelectionEnabled: view.passSelectionEnabled,
    interactionEnabled: view.interactionEnabled,
    hovered,
    selectedLift: view.layout.selectedLiftPad
  });
}

export const SUECA_TABLE_SCENE_KEY = 'SuecaTableScene';

export type SuecaPhaserCardUrlResolver = (card: Card) => string;

export interface SuecaTableSceneHost {
  /** `played` commits one card. `selected` only lifts it. */
  onLocalCardClick?: (cardIndex: number) => 'played' | 'selected' | false | void;
  onEmptyTableTap?: () => void;
  getCardImage: SuecaPhaserCardUrlResolver;
  getTeamName?: (team: 1 | 2) => string;
  /** Localized active-turn cue (GLOBAL-UI-03). */
  getActiveTurnLabel?: () => string;
  /** Localized Sueca ritual chips (same keys as the DOM seat). */
  getRitualRoleLabels?: () => RitualRoleLabels;
  isLocalCardPlayable?: (cardIndex: number) => boolean;
  getSelectedCardIndex?: () => number | null;
  /** UX-SUECA-04 — fires when felt/chrome exist (may precede React subscription). */
  onTableSurfaceReady?: () => void;
}

export class SuecaTableScene extends Phaser.Scene {
  private host: SuecaTableSceneHost;
  private latestModel: TableRenderModel | null = null;
  /** Step 3B — supported canonical geometry for felt/seats/trick/hand. */
  private latestSceneGeometry: SceneGeometry | null = null;
  private latestGeometryKey: string | null = null;
  private view: PhaserTableViewModel | null = null;
  private theme: PhaserThemeView = { ...DEFAULT_THEME };
  private handSprites = new Map<string, Phaser.GameObjects.Image>();
  private trickSprites = new Map<string, Phaser.GameObjects.Image>();
  private opponentBacks: Phaser.GameObjects.GameObject[] = [];
  private opponentCountBadges: Phaser.GameObjects.GameObject[] = [];
  private seatLabels = new Map<number, Phaser.GameObjects.Text>();
  private seatTurnCues = new Map<number, Phaser.GameObjects.Text>();
  private seatTurnDots = new Map<number, Phaser.GameObjects.Graphics>();
  private seatMonograms = new Map<number, Phaser.GameObjects.Text>();
  private seatPanels = new Map<number, Phaser.GameObjects.Graphics>();
  private seatRings = new Map<number, Phaser.GameObjects.Ellipse>();
  private trumpText: Phaser.GameObjects.Text | null = null;
  private lastActiveSeat: number | null = null;
  /** True after premium surface graphics exist (replaces flat felt rect). */
  private tableReady = false;
  /** Bitmap density. 1 leaves the canvas backing store untouched. */
  private backingResolution: PhaserBackingDensity = 1;
  private exteriorGfx: Phaser.GameObjects.Graphics | null = null;
  private feltGfx: Phaser.GameObjects.Graphics | null = null;
  private vignetteGfx: Phaser.GameObjects.Graphics | null = null;
  private winnerRings = new Map<string, Phaser.GameObjects.Ellipse>();
  private cardShadows: Phaser.GameObjects.Ellipse[] = [];
  private handShadows: Phaser.GameObjects.Ellipse[] = [];
  private handEdges: Phaser.GameObjects.Rectangle[] = [];
  private trickExtras: Phaser.GameObjects.GameObject[] = [];
  private animatingClear = false;
  private backKey = 'card-back';
  /** Public texture key for QA — stable key; URL swaps with theme back. */
  static readonly CARD_BACK_TEXTURE_KEY = 'card-back';
  /** Currently loaded back id (avoids stale / duplicate textures). */
  private loadedBackId: string | null = null;
  private syncGeneration = 0;
  private clickLockUntil = 0;
  private dragCardId: string | null = null;
  private dragStart: { x: number; y: number } | null = null;
  private pointerMoveBound = false;
  private diagLastMs = 0;
  private diagHand = -1;
  private diagTrick = -1;
  private diagLocalActive = false;
  private diagHold: { phase: ReturnType<typeof classifyGraphicsLoad>; until: number } | null = null;

  constructor(host: SuecaTableSceneHost) {
    super(SUECA_TABLE_SCENE_KEY);
    this.host = host;
  }

  setHost(host: SuecaTableSceneHost): void {
    this.host = host;
  }

  /** Manual pause freezes the scene clock and every gameplay tween. */
  applyManualPause(paused: boolean): void {
    if (this.time) applyGameplayClockPause(this.time, paused);
    applyGameplayTweenPause(this.tweens, paused);
  }

  setTheme(theme: PhaserThemeView): void {
    if (themesEqual(this.theme, theme)) return;
    this.theme = theme;
    // SuecaPhaserRenderer may call setTheme before Scene.create() boots cameras.
    if (this.cameras?.main) {
      this.cameras.main.setBackgroundColor(theme.exterior);
    }
    if (this.tableReady) {
      this.drawTableSurface(true);
      if (this.trumpText) this.trumpText.setColor(theme.text);
      this.ensureCardBackTexture(theme.cardBackId, theme.cardBackPath, () => {
        if (this.latestModel) this.syncFromModel(true);
      });
    }
  }

  applyModel(model: TableRenderModel): void {
    this.latestModel = model;
    if (!this.tableReady) return;
    this.syncFromModel(false);
  }

  /**
   * Step 3B — authoritative SceneGeometry (supported only).
   * Geometry-key changes force full layout reposition.
   */
  setSceneGeometry(geometry: SceneGeometry | null): void {
    const nextKey = geometry ? sceneGeometryKey(geometry) : null;
    const keyChanged = nextKey !== this.latestGeometryKey;
    this.latestSceneGeometry = geometry;
    this.latestGeometryKey = nextKey;
    if (!this.tableReady || !this.latestModel) return;
    this.syncFromModel(keyChanged);
  }

  preload(): void {
    const backId = this.theme.cardBackId || DEFAULT_CARD_BACK_ID;
    const backPath = this.theme.cardBackPath || getCardBackPath(backId);
    const backUrl = getPublicAssetPath(backPath);
    if (!this.textures.exists(this.backKey)) {
      this.load.image(this.backKey, backUrl);
      this.loadedBackId = backId;
    }
  }

  create(): void {
    this.theme = resolvePhaserThemeFromDom();
    this.cameras.main.setBackgroundColor(this.theme.exterior);
    this.exteriorGfx = this.add.graphics().setDepth(PREMIUM_TABLE.depthTable);
    this.feltGfx = this.add.graphics().setDepth(PREMIUM_TABLE.depthTable + 1);
    this.vignetteGfx = this.add.graphics().setDepth(PREMIUM_TABLE.depthTable + 2);
    this.drawTableSurface(false);
    this.tableReady = true;
    // Notify even if React already applied a model while create() was pending.
    this.host.onTableSurfaceReady?.();

    this.trumpText = this.add
      .text(12, 10, '', {
        fontFamily: PREMIUM_TABLE.fontFamily,
        fontSize: '13px',
        fontStyle: 'bold',
        color: this.theme.text
      })
      .setDepth(PREMIUM_TABLE.depthHud)
      .setVisible(false);

    this.backingResolution = readPhaserBackingResolution();
    this.applyBackingResolution();
    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.tweens?.killAll();
    });
    this.ensureCardBackTexture(this.theme.cardBackId, this.theme.cardBackPath, () => {
      if (this.latestModel) this.syncFromModel(true);
    });
  }

  /** UX-SUECA-04 — felt/chrome created; safe for ritual overlay. */
  isTableSurfaceReady(): boolean {
    return this.tableReady;
  }

  /**
   * Swap opponent / face-down back texture when theme backId changes.
   * Keeps a stable texture key; removes + reloads source to avoid stale cache.
   */
  private ensureCardBackTexture(
    backId: string,
    backPath: string,
    onReady?: () => void
  ): void {
    const id = backId || DEFAULT_CARD_BACK_ID;
    const path = backPath || getCardBackPath(id);
    if (this.loadedBackId === id && this.textures.exists(this.backKey)) {
      onReady?.();
      return;
    }
    const url = getPublicAssetPath(path);
    if (this.textures.exists(this.backKey)) {
      this.textures.remove(this.backKey);
    }
    this.load.image(this.backKey, url);
    const finish = () => {
      this.load.off(Phaser.Loader.Events.COMPLETE, finish);
      this.loadedBackId = id;
      onReady?.();
    };
    this.load.once(Phaser.Loader.Events.COMPLETE, finish);
    if (!this.load.isLoading()) this.load.start();
  }

  private drawTableSurface(_force: boolean): void {
    if (!this.exteriorGfx || !this.feltGfx || !this.vignetteGfx) return;
    const width = this.scale.width;
    const height = this.scale.height;
    const layout = this.view?.layout;
    const margin = layout?.tableMargin ?? PREMIUM_TABLE.tableMarginPortrait;
    const radius = layout?.tableRadius ?? PREMIUM_TABLE.tableRadiusPortrait;
    const feltX = layout?.zones.felt.x ?? margin;
    const feltY = layout?.zones.felt.y ?? margin;
    const feltW = layout?.zones.felt.width ?? Math.max(120, width - margin * 2);
    const feltH = layout?.zones.felt.height ?? Math.max(160, height - margin * 2);

    this.exteriorGfx.clear();
    this.feltGfx.clear();
    this.vignetteGfx.clear();

    // Exterior mate gradient (two stacked fills).
    this.exteriorGfx.fillStyle(this.theme.exterior, 1);
    this.exteriorGfx.fillRect(0, 0, width, height);
    this.exteriorGfx.fillStyle(PREMIUM_TABLE.exteriorTop, 0.35);
    this.exteriorGfx.fillRect(0, 0, width, height * 0.45);

    // Rounded felt with edge + soft center wash.
    const r = Math.min(radius, Math.floor(Math.min(feltW, feltH) / 4));
    this.feltGfx.fillStyle(this.theme.feltEdge, 1);
    this.feltGfx.fillRoundedRect(feltX, feltY, feltW, feltH, r);
    const inset = 3;
    this.feltGfx.fillStyle(this.theme.felt, 1);
    this.feltGfx.fillRoundedRect(
      feltX + inset,
      feltY + inset,
      feltW - inset * 2,
      feltH - inset * 2,
      Math.max(8, r - 4)
    );
    this.feltGfx.fillStyle(this.theme.feltCenter, 0.28);
    this.feltGfx.fillEllipse(
      feltX + feltW / 2,
      feltY + feltH * 0.42,
      feltW * 0.72,
      feltH * 0.55
    );

    // Inner highlight (top edge) — brass under 5% visual weight.
    this.feltGfx.lineStyle(1.25, this.theme.brass, 0.22);
    this.feltGfx.strokeRoundedRect(
      feltX + 5,
      feltY + 5,
      feltW - 10,
      feltH - 10,
      Math.max(6, r - 6)
    );

    // Soft vignette (edges only).
    this.vignetteGfx.fillStyle(PREMIUM_TABLE.shadow, 0.22);
    this.vignetteGfx.fillRect(feltX, feltY, feltW, 10);
    this.vignetteGfx.fillRect(feltX, feltY + feltH - 14, feltW, 14);
    this.vignetteGfx.fillRect(feltX, feltY, 10, feltH);
    this.vignetteGfx.fillRect(feltX + feltW - 10, feltY, 10, feltH);
    this.syncFeltCancelTarget(feltX, feltY, feltW, feltH);
  }

  /** Felt behind the cards. A tap here cancels a gameplay selection. */
  private syncFeltCancelTarget(x: number, y: number, w: number, h: number): void {
    const felt = this.feltGfx;
    if (!felt) return;
    const rect = new Phaser.Geom.Rectangle(x, y, w, h);
    if (!felt.input) {
      felt.setInteractive(rect, Phaser.Geom.Rectangle.Contains);
      felt.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (
          !shouldCancelSelectionOnEmptyFelt({
            passSelectionEnabled: Boolean(this.view?.passSelectionEnabled),
            dragging: this.dragCardId != null
          })
        ) {
          return;
        }
        if (Date.now() < this.clickLockUntil) return;
        if (!this.pointerIsEmptyFelt(pointer)) return;
        this.host.onEmptyTableTap?.();
      });
      return;
    }
    felt.input.hitArea = rect;
  }

  private handleResize = (_gameSize: Phaser.Structs.Size): void => {
    this.applyBackingResolution();
    this.drawTableSurface(true);
    if (this.latestModel) this.syncFromModel(true);
  };

  /** Experimental switch. Densities other than 1, 2 or 3 stay at 1. */
  setBackingResolution(next: number): void {
    this.backingResolution = next === 2 || next === 3 ? next : 1;
    this.applyBackingResolution();
  }

  /**
   * Page coordinates to world coordinates, using the same scale and camera
   * path as a pointer. Used to confirm density does not move hit testing.
   */
  private pointerWorld(pointer: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    return this.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  /**
   * Re-reads the canvas rectangle after the page moves, without changing density.
   * The scale step otherwise keeps a stale top and shifts hit testing.
   */
  refreshPointerMapping(): void {
    if (!this.game?.canvas || !this.scale) return;
    this.scale.updateBounds();
    const canvas = this.game.canvas;
    this.syncPointerScale(canvas.width, canvas.height);
  }

  /** Canvas and GL facts for the opt-in evaluation snapshot. No player data. */
  readGraphicsContext(): Partial<GraphicsDiagnosticsSnapshot> {
    const canvas = this.game?.canvas;
    const rect = canvas?.getBoundingClientRect();
    const bounds = this.scale?.canvasBounds;
    const gl = (this.game?.renderer as { gl?: WebGLRenderingContext } | undefined)?.gl;
    let webglVendor: string | null = null;
    let webglRenderer: string | null = null;
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (info) {
        webglVendor = String(gl.getParameter(info.UNMASKED_VENDOR_WEBGL));
        webglRenderer = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
      }
    }
    const rendererType = this.game?.renderer?.type;
    return {
      density: this.backingResolution,
      devicePixelRatio: typeof window === 'undefined' ? null : window.devicePixelRatio,
      bitmap: canvas ? { w: canvas.width, h: canvas.height } : null,
      css: rect ? { w: rect.width, h: rect.height } : null,
      rendererType: rendererType === 2 ? 'webgl' : rendererType === 1 ? 'canvas' : null,
      webglVendor,
      webglRenderer,
      pointerBoundsDelta:
        rect && bounds ? { x: bounds.x - rect.left, y: bounds.y - rect.top } : null
    };
  }

  update(): void {
    if (!isGraphicsDiagnosticsEnabled()) {
      this.diagLastMs = 0;
      return;
    }
    const now = performance.now();
    if (this.diagLastMs > 0) {
      recordGraphicsFrame(now - this.diagLastMs, this.graphicsLoad(now));
    }
    this.diagLastMs = now;
  }

  private graphicsLoad(now: number): ReturnType<typeof classifyGraphicsLoad> {
    const view = this.view;
    const hand = view?.localHand.length ?? 0;
    const trick = view?.trick.length ?? 0;
    const phase = classifyGraphicsLoad({
      animatingClear: this.animatingClear,
      dragging: this.dragCardId != null,
      selected: view?.localHand.some((card) => card.selected) ?? false,
      handDelta: this.diagHand < 0 ? 0 : hand - this.diagHand,
      trickDelta: this.diagTrick < 0 ? 0 : trick - this.diagTrick,
      localWasActive: this.diagLocalActive,
      waitingForTrickEnd: view?.waitingForTrickEnd ?? false,
      ritual: view?.ritualRole != null
    });
    this.diagHand = hand;
    this.diagTrick = trick;
    this.diagLocalActive = view?.localIsActive ?? false;
    if (phase !== 'idle') this.diagHold = { phase, until: now + 400 };
    if (phase === 'idle' && this.diagHold && now < this.diagHold.until) return this.diagHold.phase;
    return phase;
  }

  debugPointerWorld(pageX: number, pageY: number): { x: number; y: number } {
    const world = this.cameras.main.getWorldPoint(
      this.scale.transformX(pageX),
      this.scale.transformY(pageY)
    );
    return { x: world.x, y: world.y };
  }

  private applyBackingResolution(): void {
    if (!this.game?.canvas || !this.cameras?.main) return;
    const logicalW = this.scale.width;
    const logicalH = this.scale.height;
    if (logicalW < 2 || logicalH < 2) return;
    const resolution = this.backingResolution;
    if (resolution === 1) {
      if (this.cameras.main.zoom !== 1) this.restoreLogicalBacking(logicalW, logicalH);
      return;
    }
    const bitmapW = backingBitmapSize(logicalW, resolution);
    const bitmapH = backingBitmapSize(logicalH, resolution);
    const canvas = this.game.canvas;
    if (canvas.width !== bitmapW || canvas.height !== bitmapH) {
      canvas.width = bitmapW;
      canvas.height = bitmapH;
    }
    // HEADLESS boots have a canvas and no renderer. The camera still tracks the bitmap.
    this.game.renderer?.resize(bitmapW, bitmapH);
    const camera = this.cameras.main;
    camera.setSize(bitmapW, bitmapH);
    camera.setZoom(resolution);
    camera.setScroll(
      backingCameraScroll(logicalW, bitmapW),
      backingCameraScroll(logicalH, bitmapH)
    );
    this.refreshCameraMatrix(camera);
    // The scale step treats a stale canvas position as a resize and writes the
    // CSS size back onto the bitmap. Refresh the bounds after the bitmap change.
    this.scale.updateBounds();
    this.syncPointerScale(bitmapW, bitmapH);
    this.applyTextResolution(resolution);
  }

  /** Puts the bitmap, camera and pointer scale back to the logical CSS size. */
  private restoreLogicalBacking(logicalW: number, logicalH: number): void {
    const canvas = this.game.canvas;
    canvas.width = logicalW;
    canvas.height = logicalH;
    this.game.renderer?.resize(logicalW, logicalH);
    const camera = this.cameras.main;
    camera.setSize(canvas.width, canvas.height);
    camera.setZoom(1);
    camera.setScroll(0, 0);
    this.refreshCameraMatrix(camera);
    this.scale.updateBounds();
    this.syncPointerScale(canvas.width, canvas.height);
    this.applyTextResolution(1);
  }

  /**
   * Phaser 3.80.1 rebuilds the camera matrix in preRender, which is protected.
   * A paused scene does not reach that step, so the call is made here.
   */
  private refreshCameraMatrix(camera: Phaser.Cameras.Scene2D.Camera): void {
    (camera as unknown as { preRender: () => void }).preRender();
  }

  /**
   * Hit testing feeds pointer coordinates through the camera. The camera viewport
   * is the bitmap, so the pointer scale must match bitmap / CSS size.
   */
  private syncPointerScale(bitmapW: number, bitmapH: number): void {
    const bounds = this.scale.canvasBounds;
    if (bounds.width <= 0 || bounds.height <= 0) return;
    this.scale.displayScale.set(bitmapW / bounds.width, bitmapH / bounds.height);
  }

  private applyTextResolution(resolution: PhaserBackingDensity): void {
    this.children.each((child: Phaser.GameObjects.GameObject) => {
      if (
        child instanceof Phaser.GameObjects.Text &&
        child.style.resolution !== resolution
      ) {
        child.setResolution(resolution);
      }
    });
  }

  private syncFromModel(forceLayout: boolean): void {
    if (!this.latestModel) return;
    const selected = this.host.getSelectedCardIndex?.() ?? null;
    const canonical = this.latestSceneGeometry;
    const nextView = mapTableModelToPhaserView({
      model: this.latestModel,
      width: this.scale.width,
      height: this.scale.height,
      selectedCardIndex: selected,
      isLocalCardPlayable: this.host.isLocalCardPlayable,
      getTeamName: this.host.getTeamName,
      activeTurnLabel: this.host.getActiveTurnLabel?.() ?? null,
      ritualRoleLabels: this.host.getRitualRoleLabels?.(),
      // Legacy fallback only when canonical geometry is absent.
      orientationReference: canonical
        ? null
        : resolveOrientationReference(this.scale.width, this.scale.height),
      sceneGeometry: canonical
    });

    const prevTrickIds = new Set((this.view?.trick ?? []).map((t) => t.card.id));
    const nextTrickIds = new Set(nextView.trick.map((t) => t.card.id));
    const trickCleared = prevTrickIds.size > 0 && nextTrickIds.size === 0;
    const addedTrick = nextView.trick.filter((t) => !prevTrickIds.has(t.card.id));
    const gen = nextSyncGeneration(this.syncGeneration);
    this.syncGeneration = gen;
    const animateIds = forceLayout ? [] : addedTrick.map((t) => t.card.id);

    if (forceLayout || this.dragCardId) {
      this.cancelDrag(true);
      this.tweens.killAll();
      // killAll can freeze mid-pulse alphas — restore seat shells immediately.
      this.seatPanels.forEach((p) => p.setAlpha(1));
      this.seatLabels.forEach((l) => l.setAlpha(1));
    }

    const prevLayout = this.view?.layout;
    const layoutChanged =
      forceLayout ||
      !prevLayout ||
      prevLayout.width !== nextView.layout.width ||
      prevLayout.height !== nextView.layout.height ||
      prevLayout.aspect !== nextView.layout.aspect ||
      prevLayout.zones.felt.x !== nextView.layout.zones.felt.x ||
      prevLayout.zones.felt.y !== nextView.layout.zones.felt.y ||
      prevLayout.zones.felt.width !== nextView.layout.zones.felt.width ||
      prevLayout.zones.felt.height !== nextView.layout.zones.felt.height;

    this.view = nextView;
    this.applyManualPause(nextView.manualPause);
    // UX-SUECA-04 — do NOT clear/redraw felt on every ritual-focus sync (causes seat flicker).
    if (layoutChanged) {
      this.drawTableSurface(true);
    }
    // Special-state banner only (festa / contract) — no trump glyph on felt.
    if (this.trumpText) {
      this.trumpText.setText(nextView.trumpLabel);
      this.trumpText.setVisible(Boolean(nextView.trumpLabel));
    }

    this.ensureTextures(nextView, () => {
      if (isStaleGeneration(gen, this.syncGeneration) || !this.view) return;
      const view = this.view;
      this.redrawOpponents(view);
      this.redrawSeatChrome(view);
      this.redrawHand(view, forceLayout);
      if (trickCleared && !forceLayout) {
        this.animateTrickClear(gen, () => {
          if (isStaleGeneration(gen, this.syncGeneration) || !this.view) return;
          this.redrawTrick(this.view, true, []);
        });
      } else {
        this.redrawTrick(view, forceLayout, animateIds);
      }
      this.applyBackingResolution();
    });
  }

  private ensureTextures(view: PhaserTableViewModel, done: () => void): void {
    const missing: Array<{ key: string; url: string }> = [];
    const consider = (key: string, card: Card) => {
      if (!this.textures.exists(key)) {
        missing.push({ key, url: this.host.getCardImage(card) });
      }
    };
    view.localHand.forEach((c) => consider(c.textureKey, c.card));
    view.trick.forEach((c) => consider(c.textureKey, c.card));

    if (missing.length === 0) {
      done();
      return;
    }

    missing.forEach(({ key, url }) => {
      if (!this.textures.exists(key)) this.load.image(key, url);
    });

    const onComplete = () => {
      this.load.off(Phaser.Loader.Events.COMPLETE, onComplete);
      done();
    };
    this.load.once(Phaser.Loader.Events.COMPLETE, onComplete);
    if (!this.load.isLoading()) this.load.start();
  }

  private redrawOpponents(view: PhaserTableViewModel): void {
    this.opponentBacks.forEach((s) => s.destroy());
    this.opponentBacks = [];
    this.opponentCountBadges.forEach((s) => s.destroy());
    this.opponentCountBadges = [];
    this.cardShadows.forEach((s) => s.destroy());
    this.cardShadows = [];
    const { opponentCardWidth: w, opponentCardHeight: h } = view.layout;
    const hasBack = this.textures.exists(this.backKey);
    const radius = Math.max(
      PREMIUM_TABLE.opponentCornerRadiusMin,
      Math.round(Math.min(w, h) * PREMIUM_TABLE.opponentCornerRadiusFraction)
    );
    const borderPx = PREMIUM_TABLE.opponentBorderPx;

    if (view.heartsPassPhase || view.kingFestaPhase || view.spadesFeltBid) return;

    view.opponents.forEach((opp) => {
      const isSide = opp.compass === 'west' || opp.compass === 'east';
      const rotateSide = isSide && !view.layout.compactOpponentStack;
      const positions = opp.backPositions;
      const n = positions.length;

      // One soft shadow under the topmost card only.
      if (n > 0) {
        const top = positions[n - 1];
        const shadow = this.add
          .ellipse(
            top.x + 1.25,
            top.y + Math.max(3, h * 0.08),
            w * 0.9,
            h * 0.22,
            PREMIUM_TABLE.shadow,
            PREMIUM_TABLE.opponentShadowAlpha
          )
          .setDepth(PREMIUM_TABLE.depthOpponentCards - 0.5);
        this.cardShadows.push(shadow);
      }

      positions.forEach((pos, index) => {
        const isTop = index === n - 1;
        // Critical: entire card i must sit below entire card i+1 so opaque
        // backs occlude covered borders (previous outline Δ0.1 broke this).
        const depth = PREMIUM_TABLE.depthOpponentCards + index * 0.05;

        // Under-cards: opaque image only — next card occludes covered borders.
        // Thin leading edge keeps peeks readable without a full contour.
        // Top card: dark plate + outline for the stack silhouette.
        const compactStack = view.layout.compactOpponentStack === true;
        if (isTop && !compactStack) {
          const plate = this.add.graphics().setDepth(depth);
          plate.fillStyle(PREMIUM_TABLE.opponentBorder, 1);
          plate.fillRoundedRect(
            -w / 2 - borderPx,
            -h / 2 - borderPx,
            w + borderPx * 2,
            h + borderPx * 2,
            radius + borderPx * 0.4
          );
          plate.setPosition(pos.x, pos.y);
          if (rotateSide) plate.setAngle(90);
          this.opponentBacks.push(plate);
        } else if (!isTop && !compactStack) {
          const edge = this.add.graphics().setDepth(depth + 0.015);
          edge.fillStyle(PREMIUM_TABLE.opponentBorder, 0.9);
          edge.fillRect(-w / 2, -h / 2, Math.max(1, borderPx * 0.85), h);
          edge.setPosition(pos.x, pos.y);
          if (rotateSide) edge.setAngle(90);
          this.opponentBacks.push(edge);
        }

        if (hasBack) {
          // REL-DECK-SIZE-02: ivory plate = outer 5:7 footprint; back art contained.
          const plate = this.add
            .rectangle(pos.x, pos.y, w, h, 0xf4efe6, 1)
            .setDepth(depth + 0.005);
          if (rotateSide) plate.setAngle(90);
          this.opponentBacks.push(plate);

          const img = this.add.image(pos.x, pos.y, this.backKey).setDepth(depth + 0.01);
          setContainedCardArt(img, w, h);
          if (rotateSide) img.setAngle(90);
          this.opponentBacks.push(img);

          if (isTop && !view.layout.compactOpponentStack) {
            const outline = this.add.graphics().setDepth(depth + 0.02);
            outline.lineStyle(borderPx, PREMIUM_TABLE.opponentBorder, 1);
            outline.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
            outline.setPosition(pos.x, pos.y);
            if (rotateSide) outline.setAngle(90);
            this.opponentBacks.push(outline);
          }
        } else {
          const fallback = this.add.graphics().setDepth(depth + 0.01);
          fallback.fillStyle(0x12203a, 1);
          fallback.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
          fallback.setPosition(pos.x, pos.y);
          if (rotateSide) fallback.setAngle(90);
          this.opponentBacks.push(fallback);
        }
      });

      if (opp.countBadgePosition && opp.handCount > 0) {
        this.drawOpponentCountBadge(
          opp.countBadgePosition,
          opp.handCount,
          view.layout.compactOpponentStack === true
        );
      }
    });
  }

  /** KOH-inspired mini chip: compact dark pill, low visual weight. */
  private drawOpponentCountBadge(
    pos: { x: number; y: number },
    count: number,
    circular = false
  ): void {
    const label = this.add
      .text(pos.x, pos.y, String(count), {
        fontFamily: PREMIUM_TABLE.fontFamily,
        fontSize: `${PREMIUM_TABLE.opponentCountFontPx}px`,
        color: '#ffffff',
        fontStyle: '600'
      })
      .setOrigin(0.5)
      .setDepth(PREMIUM_TABLE.depthOpponentCards + 2);
    const tw = label.width + PREMIUM_TABLE.opponentCountPadX * 2;
    const th = Math.max(
      PREMIUM_TABLE.opponentCountFontPx + PREMIUM_TABLE.opponentCountPadY * 2,
      label.height + PREMIUM_TABLE.opponentCountPadY * 2
    );
    const bg = this.add
      .graphics()
      .setDepth(PREMIUM_TABLE.depthOpponentCards + 1.5);
    if (circular) {
      const radius = 10;
      label.setFontSize('11px');
      bg.fillStyle(0x1c140c, 0.94);
      bg.fillCircle(pos.x, pos.y, radius);
      bg.lineStyle(1.5, this.theme.brass, 1);
      bg.strokeCircle(pos.x, pos.y, radius);
    } else {
      bg.fillStyle(0x000000, PREMIUM_TABLE.opponentCountBgAlpha);
      bg.fillRoundedRect(
        pos.x - tw / 2,
        pos.y - th / 2,
        tw,
        th,
        PREMIUM_TABLE.opponentCountRadius
      );
    }
    this.opponentCountBadges.push(bg, label);
  }

  private redrawSeatChrome(view: PhaserTableViewModel): void {
    const keep = new Set<number>();
    let activeSeatIndex: number | null = null;
    const turnColor = this.theme.activeHex;
    const turnColorCss = this.theme.active;
    const ritualActive = view.seats.some((s) => s.showRitualHighlight);
    view.seats.forEach((seat) => {
      keep.add(seat.seatIndex);
      const text = seat.labelText;
      const compactSide =
        view.layout.compactSideSeats &&
        (seat.compass === 'west' || seat.compass === 'east');
      const role = (seat.bidLabel ?? '').trim();
      const spellRole = role.length > 3;
      const dealerMark = seat.isDealer && !seat.showRitualHighlight ? ' · D' : '';
      const drawn = spellRole ? `${seat.name}${dealerMark}\n${role}` : text;
      const zoneWidth = seat.labelZone?.width ?? (compactSide ? 88 : 140);
      const wrapWidth = Math.max(64, zoneWidth - 10);
      const fontSize =
        view.layout.aspect === 'landscape'
          ? '11px'
          : compactSide
            ? '11px'
            : '12px';
      const commonSeat = view.layout.flatHand === true;
      const cueText = seat.turnCueLabel;
      const showCue = Boolean(cueText) && !commonSeat;

      let label = this.seatLabels.get(seat.seatIndex);
      if (!label) {
        label = this.add
          .text(0, 0, drawn, {
            fontFamily: PREMIUM_TABLE.fontFamily,
            fontSize,
            color: this.theme.text,
            padding: { x: 0, y: 0 }
          })
          .setOrigin(0.5, 0.5)
          .setDepth(PREMIUM_TABLE.depthSeats + 2);
        this.seatLabels.set(seat.seatIndex, label);
      } else {
        label.setText(drawn);
        label.setFontSize(fontSize);
        label.setFontFamily(PREMIUM_TABLE.fontFamily);
        label.setOrigin(0.5, 0.5);
      }
      label.setAlign('center');
      label.setWordWrapWidth(wrapWidth, true);
      if (spellRole || seat.name.length > 14) {
        label.setFontSize(compactSide ? '10px' : '11px');
      }
      label.setColor(this.theme.text);
      label.setBackgroundColor('rgba(0,0,0,0)');
      label.setAlpha(1);
      label.setVisible(true);
      const concealOpponent =
        (view.heartsPassPhase || view.kingFestaPhase || view.spadesFeltBid) && !seat.isLocal;
      if (concealOpponent) label.setVisible(false);

      let cueLabel = this.seatTurnCues.get(seat.seatIndex);
      if (showCue) {
        if (!cueLabel) {
          cueLabel = this.add
            .text(0, 0, cueText!, {
              fontFamily: PREMIUM_TABLE.fontFamily,
              fontSize: compactSide ? '9px' : '10px',
              color: turnColorCss,
              fontStyle: '600'
            })
            .setOrigin(0, 0.5)
            .setDepth(PREMIUM_TABLE.depthSeats + 2);
          this.seatTurnCues.set(seat.seatIndex, cueLabel);
        } else {
          cueLabel.setText(cueText!);
          cueLabel.setFontSize(compactSide ? '9px' : '10px');
          cueLabel.setColor(turnColorCss);
          cueLabel.setVisible(true);
        }
      } else if (cueLabel) {
        cueLabel.setVisible(false);
      }

      let cueDot = this.seatTurnDots.get(seat.seatIndex);
      if (showCue) {
        if (!cueDot) {
          cueDot = this.add.graphics().setDepth(PREMIUM_TABLE.depthSeats + 2);
          this.seatTurnDots.set(seat.seatIndex, cueDot);
        }
        cueDot.clear();
        cueDot.fillStyle(turnColor, 1);
        cueDot.setVisible(true);
      } else if (cueDot) {
        cueDot.clear();
        cueDot.setVisible(false);
      }
      if (concealOpponent) {
        if (cueLabel) cueLabel.setVisible(false);
        if (cueDot) cueDot.setVisible(false);
      }

      // Seat-number monograms removed (annotated screenshots) — hide any leftovers.
      const mono = this.seatMonograms.get(seat.seatIndex);
      if (mono) mono.setVisible(false);

      const padX = commonSeat ? 8 : compactSide ? 7 : 9;
      const padY = commonSeat ? 0 : compactSide ? 4 : 5;
      const cueGap = 3;
      const cueRowH = showCue ? (compactSide ? 11 : 12) : 0;
      const nameW = label.width;
      const cueW = showCue && cueLabel ? 6 + 4 + cueLabel.width : 0;
      const contentW = Math.max(nameW, cueW);
      const pw = commonSeat ? Math.max(68, nameW + 16) : contentW + padX * 2;
      const naturalH = label.height + (showCue ? cueGap + cueRowH : 0) + padY * 2;
      const ph = commonSeat && !spellRole ? Math.max(18, naturalH) : Math.max(22, naturalH);
      let px = clampSeatChromePanelX(
        seat.labelPosition.x - pw / 2,
        pw,
        this.scale.width
      );
      let py = seat.labelPosition.y - ph / 2;
      if (seat.isLocal && view.localHand.some((card) => card.selected)) {
        const cardTop = Math.min(
          ...view.localHand
            .filter((card) => card.selected)
            .map((card) => {
              const visual = handCardVisual(card, view, false);
              const frameH =
                view.layout.cardHeight *
                visual.scale *
                PREMIUM_TABLE.handPresenceScale;
              const lift = phaserHandSpriteYOffset(visual, true, frameH);
              return card.position.y + lift - frameH / 2;
            })
        );
        const overlap = py + ph - cardTop;
        if (overlap > 0) py = Math.max(4, py - overlap - 6);
      }
      const trickW = view.layout.trickCardWidth ?? view.layout.cardWidth;
      const trickH = view.layout.trickCardHeight ?? view.layout.cardHeight;
      const clearance = 6;
      const obstacles = view.trick.map((card) => ({
        l: card.position.x - trickW / 2 - clearance,
        r: card.position.x + trickW / 2 + clearance,
        t: card.position.y - trickH / 2 - clearance,
        b: card.position.y + trickH / 2 + clearance
      }));
      const overlapsTrick = (left: number, top: number) =>
        obstacles.some(
          (box) => left < box.r && left + pw > box.l && top < box.b && top + ph > box.t
        );
      if (seat.labelZone && (seat.compass === 'west' || seat.compass === 'east')) {
        const zone = seat.labelZone;
        px = seat.compass === 'west' ? zone.x : zone.x + zone.width - pw;
        py = zone.y + (zone.height - ph) / 2;
      }
      for (let step = 0; step < 12 && overlapsTrick(px, py); step += 1) {
        if (seat.compass === 'east') px += 4;
        else if (seat.compass === 'north') py -= 4;
        else if (seat.compass === 'south') py += 4;
        else px -= 4;
      }
      px = Math.max(2, Math.min(px, this.scale.width - pw - 2));
      py = Math.max(2, Math.min(py, this.scale.height - ph - 2));
      const centerX = px + pw / 2;
      const radius = commonSeat ? 9 : 8;
      const ritual = Boolean(seat.showRitualHighlight);
      const active = seat.showActiveHighlight && !ritual;
      if (active) activeSeatIndex = seat.seatIndex;
      if (ritual) activeSeatIndex = seat.seatIndex;

      const nameY = showCue
        ? py + padY + label.height / 2
        : py + ph / 2;
      label.setPosition(centerX, nameY);
      if (commonSeat) label.setColor(active ? turnColorCss : this.theme.text);

      if (showCue && cueLabel && cueDot) {
        const cueY = py + ph - padY - cueRowH / 2;
        const rowStartX = centerX - cueW / 2;
        cueDot.clear();
        cueDot.fillStyle(turnColor, 1);
        cueDot.fillCircle(rowStartX + 3, cueY, 3);
        cueLabel.setPosition(rowStartX + 6 + 4, cueY);
      }

      let panel = this.seatPanels.get(seat.seatIndex);
      if (!panel) {
        panel = this.add.graphics().setDepth(PREMIUM_TABLE.depthSeats);
        this.seatPanels.set(seat.seatIndex, panel);
      }
      panel.clear();
      panel.setAlpha(1);
      panel.setVisible(!concealOpponent);
      panel.fillStyle(PREMIUM_TABLE.shadow, 0.18);
      panel.fillRoundedRect(px + 1, py + 1.5, pw, ph, radius);
      if (active) {
        panel.fillStyle(turnColor, 0.1);
        panel.fillRoundedRect(px, py, pw, ph, radius);
      } else if (ritual) {
        panel.fillStyle(this.theme.brass, 0.12);
        panel.fillRoundedRect(px, py, pw, ph, radius);
      }
      panel.fillStyle(this.theme.seatPanel, active || ritual ? 0.86 : 0.68);
      panel.fillRoundedRect(px, py, pw, ph, radius);
      panel.lineStyle(
        active || ritual ? 1.75 : 1,
        active ? turnColor : this.theme.brass,
        active ? 0.9 : ritual ? 0.78 : seat.isDealer ? 0.38 : 0.2
      );
      panel.strokeRoundedRect(px, py, pw, ph, radius);

      const legacy = this.seatRings.get(seat.seatIndex);
      if (legacy) {
        legacy.destroy();
        this.seatRings.delete(seat.seatIndex);
      }
    });

    // UX-SUECA-04 — no alpha pulse while ritual focus moves (looks like seats vanishing).
    if (
      !ritualActive &&
      activeSeatIndex != null &&
      activeSeatIndex !== this.lastActiveSeat &&
      this.seatPanels.has(activeSeatIndex)
    ) {
      const panel = this.seatPanels.get(activeSeatIndex)!;
      panel.setAlpha(0.7);
      this.tweens.add({
        targets: panel,
        alpha: 1,
        duration: 150,
        ease: 'Sine.easeOut'
      });
    }
    this.lastActiveSeat = activeSeatIndex;

    // Preserve seat shells unless this sync truly dropped seats (never during ritual).
    if (keep.size === 0) return;
    Array.from(this.seatLabels.keys()).forEach((idx) => {
      if (!keep.has(idx)) {
        this.seatLabels.get(idx)?.destroy();
        this.seatLabels.delete(idx);
        this.seatTurnCues.get(idx)?.destroy();
        this.seatTurnCues.delete(idx);
        this.seatTurnDots.get(idx)?.destroy();
        this.seatTurnDots.delete(idx);
        this.seatMonograms.get(idx)?.destroy();
        this.seatMonograms.delete(idx);
        this.seatPanels.get(idx)?.destroy();
        this.seatPanels.delete(idx);
        this.seatRings.get(idx)?.destroy();
        this.seatRings.delete(idx);
      }
    });
  }

  private bindHandInteraction(sprite: Phaser.GameObjects.Image, cardId: string): void {
    sprite.removeAllListeners('pointerdown');
    sprite.removeAllListeners('pointerover');
    sprite.removeAllListeners('pointerout');
    const artSize = (scale: number) => {
      const presence = PREMIUM_TABLE.handPresenceScale;
      const cw = this.view?.layout.cardWidth ?? 50;
      const ch = this.view?.layout.cardHeight ?? Math.round(cw * CARD_FRAME_ASPECT);
      const tex = texturePixelSize(sprite);
      const base = containDisplaySize(cw, ch, tex.width, tex.height);
      const s = scale * presence;
      return { w: base.width * s, h: base.height * s, frameW: cw * s, frameH: ch * s };
    };
    sprite.on('pointerover', () => {
      if (this.dragCardId) return;
      const entity = this.view?.localHand.find((h) => h.card.id === cardId);
      if (!entity || !this.view || entity.visualState !== 'legal') return;
      const visual = handCardVisual(entity, this.view, true);
      if (entity.selected) return;
      const size = artSize(visual.scale);
      this.tweens.killTweensOf(sprite);
      this.tweens.add({
        targets: sprite,
        y: entity.position.y + phaserHandSpriteYOffset(visual, false, size.frameH),
        displayWidth: size.w,
        displayHeight: size.h,
        duration: 140,
        ease: 'Sine.easeOut'
      });
    });
    sprite.on('pointerout', () => {
      if (this.dragCardId === cardId) return;
      const entity = this.view?.localHand.find((h) => h.card.id === cardId);
      if (!entity || !this.view) return;
      const visual = handCardVisual(entity, this.view, false);
      if (entity.selected) return;
      const size = artSize(visual.scale);
      this.tweens.killTweensOf(sprite);
      this.tweens.add({
        targets: sprite,
        y: entity.position.y + phaserHandSpriteYOffset(visual, false, size.frameH),
        displayWidth: size.w,
        displayHeight: size.h,
        duration: 140,
        ease: 'Sine.easeOut'
      });
    });
    sprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.onHandPointerDown(cardId, pointer);
    });
  }

  private onHandPointerDown(cardId: string, pointer: Phaser.Input.Pointer): void {
    if (!this.view) return;
    if (Date.now() < this.clickLockUntil) return;
    const entity = this.view.localHand.find((h) => h.card.id === cardId);
    if (!entity) return;

    // Hearts pass: tap toggles selection via shell — no trick drag.
    if (this.view.passSelectionEnabled) {
      this.emitCardIntent(entity.cardIndex);
      return;
    }

    if (!this.view.interactionEnabled) return;

    if (!entity.canDrag) {
      if (entity.visualState === 'illegal') return;
      return;
    }

    this.dragCardId = cardId;
    const world = this.pointerWorld(pointer);
    this.dragStart = { x: world.x, y: world.y };

    if (!this.pointerMoveBound) {
      this.input.on('pointermove', this.onPointerMove, this);
      this.input.on('pointerup', this.onPointerUp, this);
      this.pointerMoveBound = true;
    }
  }

  private onPointerMove = (pointer: Phaser.Input.Pointer): void => {
    if (!this.dragCardId || !this.dragStart) return;
    const sprite = this.handSprites.get(this.dragCardId);
    if (!sprite) return;
    const world = this.pointerWorld(pointer);
    const moved =
      Math.abs(world.x - this.dragStart.x) > 10 || Math.abs(world.y - this.dragStart.y) > 10;
    if (!moved) return;
    sprite.setDepth(PREMIUM_TABLE.depthSelected);
    sprite.setPosition(world.x, world.y);
  };

  private onPointerUp = (pointer: Phaser.Input.Pointer): void => {
    if (!this.dragCardId || !this.view) {
      this.cancelDrag(false);
      return;
    }
    const cardId = this.dragCardId;
    const entity = this.view.localHand.find((h) => h.card.id === cardId);
    const sprite = this.handSprites.get(cardId);
    const start = this.dragStart;
    const world = this.pointerWorld(pointer);
    const moved =
      start &&
      (Math.abs(world.x - start.x) > 10 || Math.abs(world.y - start.y) > 10);

    this.dragCardId = null;
    this.dragStart = null;

    if (!entity || !sprite) return;

    const intoPlay =
      entity.canDrag &&
      ((moved && pointInDropZone(world.x, world.y, this.view.layout)) || !moved);
    if (intoPlay && this.emitCardIntent(entity.cardIndex)) {
      sprite.setDepth(entity.position.depth);
      return;
    }

    const visual = handCardVisual(entity, this.view, false);
    const presence = PREMIUM_TABLE.handPresenceScale;
    const cw = this.view.layout.cardWidth;
    const ch = this.view.layout.cardHeight;
    const tex = texturePixelSize(sprite);
    const base = containDisplaySize(cw, ch, tex.width, tex.height);
    const s = visual.scale * presence;
    if (entity.selected) {
      // A cancelled drag must not leave the selected card above the fan.
      if (moved) {
        sprite.setPosition(
          entity.position.x,
          entity.position.y + phaserHandSpriteYOffset(visual, true, ch * s)
        );
      }
      sprite.setDepth(entity.position.depth);
      return;
    }
    this.tweens.add({
      targets: sprite,
      x: entity.position.x,
      y: entity.position.y + phaserHandSpriteYOffset(visual, false, ch * s),
      displayWidth: base.width * s,
      displayHeight: base.height * s,
      duration: 140,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        // Restore fan stacking — never leave selected at foreground depth.
        sprite.setDepth(entity.position.depth);
      }
    });
  };

  private cancelDrag(snapBack: boolean): void {
    const id = this.dragCardId;
    this.dragCardId = null;
    this.dragStart = null;
    if (snapBack && id && this.view) {
      const entity = this.view.localHand.find((h) => h.card.id === id);
      const sprite = this.handSprites.get(id);
      if (entity && sprite) {
        sprite.setPosition(entity.position.x, entity.position.y);
        sprite.setDepth(entity.position.depth);
      }
    }
  }

  /**
   * True when the pointer is on felt that is not covered by a card, seat label,
   * or count chip. Those objects stay non-interactive, so the felt must ignore them.
   */
  private pointerIsEmptyFelt(pointer: Phaser.Input.Pointer): boolean {
    const view = this.view;
    if (!view) return false;
    const { cardWidth, cardHeight } = view.layout;
    const world = this.pointerWorld(pointer);
    const hits = (x: number, y: number, w: number, h: number, pad = 8) =>
      Math.abs(world.x - x) <= w / 2 + pad && Math.abs(world.y - y) <= h / 2 + pad;

    for (const card of view.localHand) {
      if (hits(card.position.x, card.position.y, cardWidth, cardHeight)) return false;
    }
    for (const card of view.trick) {
      if (hits(card.position.x, card.position.y, cardWidth, cardHeight)) return false;
    }
    for (const seat of view.seats) {
      const side = seat.compass === 'west' || seat.compass === 'east';
      const faceW = side ? cardHeight : cardWidth;
      const faceH = side ? cardWidth : cardHeight;
      for (const pos of seat.backPositions) {
        if (hits(pos.x, pos.y, faceW, faceH, 4)) return false;
      }
      if (hits(seat.labelPosition.x, seat.labelPosition.y, 148, 56, 0)) return false;
      if (seat.countBadgePosition && hits(seat.countBadgePosition.x, seat.countBadgePosition.y, 36, 24, 0)) {
        return false;
      }
    }
    return true;
  }

  /** Selection does not arm the lock. A committed play does, so a repeat cannot play twice. */
  private emitCardIntent(cardIndex: number): boolean {
    if (Date.now() < this.clickLockUntil) return false;
    const result = this.host.onLocalCardClick?.(cardIndex);
    if (result === 'played') {
      this.clickLockUntil = Date.now() + PLAY_CLICK_LOCK_MS;
      return true;
    }
    return result === 'selected';
  }

  private redrawHand(view: PhaserTableViewModel, instant: boolean): void {
    const keep = new Set<string>();
    const presence = PREMIUM_TABLE.handPresenceScale;
    const { cardWidth, cardHeight } = view.layout;
    this.handShadows.forEach((s) => s.destroy());
    this.handShadows = [];
    this.handEdges.forEach((e) => e.destroy());
    this.handEdges = [];

    view.localHand.forEach((entity) => {
      const id = entity.card.id;
      keep.add(id);
      let sprite = this.handSprites.get(id);
      const visual = handCardVisual(entity, view, false);
      const displayScale = visual.scale * presence;
      const frameW = cardWidth * displayScale;
      const frameH = cardHeight * displayScale;
      const targetX = entity.position.x;
      const spriteOffset = phaserHandSpriteYOffset(visual, entity.selected, frameH);
      const targetY = entity.position.y + spriteOffset;
      // Lift changes Y only. Fan depth stays with the slot, so the next card still covers this one.
      const cardDepth = entity.position.depth;

      const shadow = this.add
        .ellipse(
          targetX + 1,
          targetY + Math.max(4, frameH * 0.12),
          frameW * 0.92,
          frameH * 0.24,
          PREMIUM_TABLE.shadow,
          entity.selected ? 0.4 : 0.32
        )
        .setDepth(Math.max(PREMIUM_TABLE.depthHand - 1, cardDepth - 1));
      this.handShadows.push(shadow);

      // REL-DECK-SIZE-02 — dark rim + ivory 5:7 plate; art contained inside.
      const pad = PREMIUM_TABLE.handEdgePad;
      const rim = this.add
        .rectangle(
          targetX,
          targetY,
          frameW + pad * 2,
          frameH + pad * 2,
          PREMIUM_TABLE.handEdge,
          PREMIUM_TABLE.handEdgeAlpha
        )
        .setAngle(entity.position.rotationDeg)
        .setDepth(cardDepth - 0.2);
      this.handEdges.push(rim);
      const plate = createCardFacePlate(
        this,
        targetX,
        targetY,
        frameW,
        frameH,
        cardDepth - 0.1,
        entity.position.rotationDeg
      );
      this.handEdges.push(plate);

      if (!sprite) {
        sprite = this.add
          .image(targetX, targetY, entity.textureKey)
          .setDepth(cardDepth)
          .setAngle(entity.position.rotationDeg);
        this.bindHandInteraction(sprite, id);
        this.handSprites.set(id, sprite);
      } else if (sprite.texture.key !== entity.textureKey) {
        sprite.setTexture(entity.textureKey);
      }

      const art = setContainedCardArt(sprite, frameW, frameH);
      this.applyHandVisual(sprite, entity, view, visual, frameW, frameH, art);

      if (this.dragCardId === id) return;
      if (this.tweens.paused) return;

      this.tweens.killTweensOf(sprite);
      const wasLifted = sprite.y < entity.position.y - 8;
      if (instant || entity.selected || wasLifted) {
        sprite.setPosition(targetX, targetY);
        sprite.setAngle(entity.position.rotationDeg);
        sprite.setDepth(cardDepth);
        setContainedCardArt(sprite, frameW, frameH);
      } else {
        this.tweens.add({
          targets: sprite,
          x: targetX,
          y: targetY,
          angle: entity.position.rotationDeg,
          displayWidth: art.width,
          displayHeight: art.height,
          duration: 130,
          ease: 'Sine.easeOut'
        });
        sprite.setDepth(cardDepth);
      }
    });

    Array.from(this.handSprites.keys()).forEach((id) => {
      if (!keep.has(id)) {
        this.tweens.killTweensOf(this.handSprites.get(id)!);
        this.handSprites.get(id)?.destroy();
        this.handSprites.delete(id);
      }
    });
  }

  private applyHandVisual(
    sprite: Phaser.GameObjects.Image,
    entity: PhaserHandCardEntity,
    view: PhaserTableViewModel,
    visual = handCardVisual(entity, view),
    frameW?: number,
    frameH?: number,
    art?: { width: number; height: number }
  ): void {
    sprite.setAlpha(visual.alpha);
    sprite.setTint(visual.tint);
    const hitMode = resolveHandHitAreaMode(visual.interactive);
    const fw = frameW ?? view.layout.cardWidth;
    const fh = frameH ?? view.layout.cardHeight;
    const artSize = art ?? {
      width: sprite.displayWidth,
      height: sprite.displayHeight
    };
    setContainedCardHitArea(
      sprite,
      fw,
      fh,
      artSize.width,
      artSize.height,
      hitMode === 'default-frame'
    );
  }

  private redrawTrick(
    view: PhaserTableViewModel,
    instant: boolean,
    animateIds: string[]
  ): void {
    const keep = new Set<string>();
    const cardWidth = view.layout.trickCardWidth ?? view.layout.cardWidth;
    const cardHeight = view.layout.trickCardHeight ?? view.layout.cardHeight;
    const animate = new Set(animateIds);
    this.trickExtras.forEach((s) => s.destroy());
    this.trickExtras = [];

    view.trick.forEach((entity) => {
      const id = entity.card.id;
      keep.add(id);
      const trickDepth = premiumTrickDepth(entity.compass);
      let sprite = this.trickSprites.get(id);
      if (!sprite) {
        const handSprite = this.handSprites.get(id);
        const shouldAnimate = !instant && animate.has(id);
        const startX = handSprite?.x ?? entity.origin.x;
        const startY = handSprite?.y ?? entity.origin.y;

        const plate = createCardFacePlate(
          this,
          shouldAnimate ? startX : entity.position.x,
          shouldAnimate ? startY : entity.position.y,
          cardWidth,
          cardHeight,
          trickDepth - 0.05
        );
        this.trickExtras.push(plate);

        sprite = this.add
          .image(
            shouldAnimate ? startX : entity.position.x,
            shouldAnimate ? startY : entity.position.y,
            entity.textureKey
          )
          .setDepth(trickDepth)
          .setAngle(0);
        setContainedCardArt(sprite, cardWidth, cardHeight);
        this.trickSprites.set(id, sprite);
        if (handSprite) {
          this.tweens.killTweensOf(handSprite);
          handSprite.destroy();
          this.handSprites.delete(id);
        }
        if (shouldAnimate) {
          this.tweens.add({
            targets: [sprite, plate],
            x: entity.position.x,
            y: entity.position.y,
            duration: entity.playerIndex === this.latestModel?.localPlayerIndex ? 280 : 320,
            ease: 'Cubic.easeOut'
          });
        }
      } else {
        if (sprite.texture.key !== entity.textureKey) sprite.setTexture(entity.textureKey);
        const plate = createCardFacePlate(
          this,
          entity.position.x,
          entity.position.y,
          cardWidth,
          cardHeight,
          trickDepth - 0.05
        );
        this.trickExtras.push(plate);
        if (instant) {
          this.tweens.killTweensOf(sprite);
          sprite.setPosition(entity.position.x, entity.position.y);
        }
        setContainedCardArt(sprite, cardWidth, cardHeight);
        sprite.setDepth(trickDepth);
      }

      if (!sprite.input) sprite.setInteractive();

      const shadow = this.add
        .ellipse(
          entity.position.x + 1.5,
          entity.position.y + Math.max(5, cardHeight * 0.14),
          cardWidth * 0.94,
          cardHeight * 0.28,
          PREMIUM_TABLE.shadow,
          0.4
        )
        .setDepth(trickDepth - 2);
      this.trickExtras.push(shadow);

      // Soft ivory edge for material separation on felt.
      const edge = this.add
        .rectangle(entity.position.x, entity.position.y, cardWidth + 2, cardHeight + 2)
        .setStrokeStyle(1.1, PREMIUM_TABLE.ivory, 0.28)
        .setFillStyle(0x000000, 0)
        .setDepth(trickDepth + 0.5);
      this.trickExtras.push(edge);

      let ring = this.winnerRings.get(id);
      if (entity.isWinner) {
        if (!ring) {
          ring = this.add
            .ellipse(
              entity.position.x,
              entity.position.y,
              cardWidth * 1.08,
              cardHeight * 1.06
            )
            .setStrokeStyle(1.75, this.theme.brass, 0.82)
            .setFillStyle(this.theme.brass, 0.04)
            .setDepth(trickDepth - 1);
          this.winnerRings.set(id, ring);
          this.tweens.add({
            targets: ring,
            alpha: { from: 0.4, to: 1 },
            duration: 160,
            yoyo: true,
            repeat: 0,
            ease: 'Sine.easeOut'
          });
        } else {
          ring.setPosition(entity.position.x, entity.position.y);
          ring.setVisible(true);
        }
      } else if (ring) {
        ring.destroy();
        this.winnerRings.delete(id);
      }
    });

    Array.from(this.trickSprites.keys()).forEach((id) => {
      if (!keep.has(id)) {
        this.tweens.killTweensOf(this.trickSprites.get(id)!);
        this.trickSprites.get(id)?.destroy();
        this.trickSprites.delete(id);
        this.winnerRings.get(id)?.destroy();
        this.winnerRings.delete(id);
      }
    });
  }

  private animateTrickClear(gen: number, onDone: () => void): void {
    if (this.tweens.paused) return;
    if (this.animatingClear) {
      onDone();
      return;
    }
    const sprites = Array.from(this.trickSprites.values());
    if (sprites.length === 0) {
      onDone();
      return;
    }
    this.animatingClear = true;
    this.winnerRings.forEach((r) => r.destroy());
    this.winnerRings.clear();
    const toward = this.view?.layout.center ?? { x: this.scale.width / 2, y: this.scale.height / 2 };
    let remaining = sprites.length;
    sprites.forEach((sprite) => {
      this.tweens.add({
        targets: sprite,
        alpha: 0,
        x: toward.x,
        y: toward.y - 20,
        scale: 0.85,
        duration: 420,
        ease: 'Quad.easeIn',
        onComplete: () => {
          sprite.destroy();
          remaining -= 1;
          if (remaining <= 0) {
            this.trickSprites.clear();
            this.animatingClear = false;
            if (!isStaleGeneration(gen, this.syncGeneration)) onDone();
          }
        }
      });
    });
  }
  /** Dev helper: play local hand card by index (or toggle pass selection). */
  debugTapCardIndex(cardIndex: number): boolean {
    if (!this.view) return false;
    if (this.view.passSelectionEnabled) {
      return this.emitCardIntent(cardIndex);
    }
    if (!this.view.localIsActive) return false;
    const entity = this.view.localHand.find((h) => h.cardIndex === cardIndex);
    if (!entity?.canDrag) return false;
    return this.emitCardIntent(cardIndex);
  }

  debugSnapshot(): {
    hand: number;
    trick: number;
    interactionEnabled: boolean;
    localIsActive: boolean;
    trumpLabel: string;
    aspect: string;
    spadesBidPhase?: boolean;
    spadesBroken?: boolean;
    heartsPassPhase?: boolean;
    heartsBroken?: boolean;
    passSelectionEnabled?: boolean;
    kingFestaPhase?: boolean;
    kingWaitingForChoice?: boolean;
  } | null {
    if (!this.view) return null;
    return {
      hand: this.view.localHand.length,
      trick: this.view.trick.length,
      interactionEnabled: this.view.interactionEnabled,
      localIsActive: this.view.localIsActive,
      trumpLabel: this.view.trumpLabel,
      aspect: this.view.layout.aspect,
      spadesBidPhase: this.view.spadesBidPhase,
      spadesBroken: this.view.spadesBroken,
      heartsPassPhase: this.view.heartsPassPhase,
      heartsBroken: this.view.heartsBroken,
      passSelectionEnabled: this.view.passSelectionEnabled,
      kingFestaPhase: this.view.kingFestaPhase,
      kingWaitingForChoice: this.view.kingWaitingForChoice
    };
  }
}

export type { PhaserCompass } from './phaserTableLayout';
