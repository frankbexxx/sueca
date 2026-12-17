/**
 * Isolated Phaser table for F4.2A. Draws the felt and the cards only.
 * HUD, controls and decision panels stay in React.
 */

import Phaser from 'phaser';
import { getCardBackPath, getCardImagePath, getPublicAssetPath } from '../../constants/cardAssets';
import {
  backingBitmapSize,
  backingCameraScroll,
  readPhaserBackingResolution,
  type PhaserBackingDensity
} from '../../renderers/phaser/phaserBackingResolution';
import { cssColorToHex } from '../../renderers/phaser/phaserTheme';
import type { F42aGeometry } from './geometry';
import { handFor, type F42aCard, type F42aScenario, type F42aSeat } from './scenarios';

export interface F42aSceneData {
  geometry: F42aGeometry;
  scenario: F42aScenario;
  themeId: string;
  density: PhaserBackingDensity;
}

const SIDE_SEATS = ['north', 'west', 'east'] as const;

function cardKey(card: F42aCard): string {
  return `${card.rank}_of_${card.suit}`;
}

export class F42aScene extends Phaser.Scene {
  private payload: F42aSceneData | null = null;
  private density: PhaserBackingDensity = 2;
  private generation = 0;
  private logicalCss = { w: 0, h: 0 };

  constructor() {
    super('f42a');
  }

  create(): void {
    this.density = readPhaserBackingResolution();
    this.applyBacking(this.scale.width, this.scale.height);
    this.game.events.on(Phaser.Core.Events.POST_STEP, () => {
      const canvas = this.game?.canvas;
      if (!canvas || this.logicalCss.w < 2) return;
      const bitmapW = backingBitmapSize(this.logicalCss.w, this.density);
      const bitmapH = backingBitmapSize(this.logicalCss.h, this.density);
      if (canvas.width !== bitmapW || canvas.height !== bitmapH) this.applyBacking(this.logicalCss.w, this.logicalCss.h);
      const width = `${this.logicalCss.w}px`;
      const height = `${this.logicalCss.h}px`;
      if (canvas.style.width !== width) canvas.style.width = width;
      if (canvas.style.height !== height) canvas.style.height = height;
    });
    const data = this.registry.get('f42a') as F42aSceneData | undefined;
    if (data) this.show(data);
  }

  show(data: F42aSceneData): void {
    this.density = data.density;
    const logicalW = data.geometry.zones.hud.width;
    const logicalH = data.geometry.zones.controls.y + data.geometry.zones.controls.height;
    this.applyBacking(logicalW, logicalH);
    this.payload = data;
    const generation = ++this.generation;
    const urls = this.collectUrls(data);
    this.loadBatch(urls, () => {
      if (generation !== this.generation) return;
      this.paint(data);
    });
  }

  setPaused(paused: boolean): void {
    if (paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
  }

  private applyBacking(logicalW = this.scale?.width ?? 0, logicalH = this.scale?.height ?? 0): void {
    if (!this.game?.canvas || !this.cameras?.main) return;
    if (logicalW < 2 || logicalH < 2) return;
    const bitmapW = backingBitmapSize(logicalW, this.density);
    const bitmapH = backingBitmapSize(logicalH, this.density);
    const canvas = this.game.canvas;
    canvas.width = bitmapW;
    canvas.height = bitmapH;
    canvas.style.width = `${logicalW}px`;
    canvas.style.height = `${logicalH}px`;
    this.logicalCss = { w: logicalW, h: logicalH };
    this.game.renderer?.resize(bitmapW, bitmapH);
    const camera = this.cameras.main;
    camera.setSize(bitmapW, bitmapH);
    camera.setZoom(this.density);
    camera.setScroll(backingCameraScroll(logicalW, bitmapW), backingCameraScroll(logicalH, bitmapH));
    (camera as unknown as { preRender: () => void }).preRender();
    this.scale.updateBounds();
    const bounds = this.scale.canvasBounds;
    if (bounds.width > 0 && bounds.height > 0) {
      this.scale.displayScale.set(bitmapW / bounds.width, bitmapH / bounds.height);
    }
  }

  private collectUrls(data: F42aSceneData): Array<{ key: string; url: string }> {
    const entries: Array<{ key: string; url: string }> = [
      { key: 'f42a-back', url: getPublicAssetPath(getCardBackPath(data.themeId)) }
    ];
    const cards: F42aCard[] = [...handFor(data.scenario)];
    for (const card of Object.values(data.scenario.trickCards)) {
      if (card) cards.push(card);
    }
    for (const card of cards) {
      entries.push({
        key: cardKey(card),
        url: getPublicAssetPath(getCardImagePath(card.rank, card.suit, '', data.themeId))
      });
    }
    return entries;
  }

  private loadBatch(entries: Array<{ key: string; url: string }>, done: () => void): void {
    const missing = entries.filter((entry) => !this.textures.exists(entry.key));
    if (missing.length === 0) {
      done();
      return;
    }
    missing.forEach((entry) => {
      if (!this.textures.exists(entry.key)) this.load.image(entry.key, entry.url);
    });
    this.load.once(Phaser.Loader.Events.COMPLETE, () => done());
    if (!this.load.isLoading()) this.load.start();
  }

  private paint(data: F42aSceneData): void {
    this.children.removeAll(true);
    this.tweens.killAll();
    const host = this.game.canvas.parentElement ?? document.documentElement;
    const styles = getComputedStyle(host);
    const felt = cssColorToHex(styles.getPropertyValue('--sc-felt').trim(), 0x102018);
    const rail = cssColorToHex(styles.getPropertyValue('--sc-rail').trim(), 0x204030);
    const active = cssColorToHex(styles.getPropertyValue('--sc-turn').trim(), 0xdbc669);
    const text = styles.getPropertyValue('--sc-text').trim() || '#e9eef7';
    const muted = styles.getPropertyValue('--sc-text-muted').trim() || '#b7c0c8';
    const { geometry, scenario } = data;
    const g = this.add.graphics();
    g.fillStyle(felt, 1);
    g.fillRoundedRect(geometry.felt.x, geometry.felt.y, geometry.felt.width, geometry.felt.height, 14);
    g.lineStyle(3, rail, 1);
    g.strokeRoundedRect(geometry.felt.x, geometry.felt.y, geometry.felt.width, geometry.felt.height, 14);

    const names = { north: 'Player 3', west: 'Player 2', east: 'Player 4' };
    const { opponentCardWidth: ow, opponentCardHeight: oh } = geometry.applied;
    const chip = cssColorToHex(styles.getPropertyValue('--sc-surface-modal').trim(), 0x1a241c);
    for (const seat of SIDE_SEATS) {
      const anchor = geometry.opponentAnchors[seat];
      const isActive = scenario.active === seat;
      const shownCount = scenario.counts?.[seat] ?? data.scenario.opponentCount;
      const hasCards = shownCount > 0;
      if (hasCards) {
        for (let i = 0; i < 3; i += 1) {
          const card = this.add.image(anchor.x + (i - 1) * 5, anchor.y, 'f42a-back');
          card.setDisplaySize(ow, oh);
        }
      }
      const badgeR = 8;
      const pillW = 68;
      const pillH = 18;
      const pillY = hasCards ? anchor.y + oh / 2 + 8 + pillH / 2 : anchor.y;
      const badgeX = hasCards ? anchor.x + 5 + ow / 2 - badgeR * 0.35 : anchor.x + pillW / 2 - badgeR;
      const badgeY = hasCards ? anchor.y + oh / 2 - badgeR * 0.35 : pillY;
      const badge = this.add.graphics();
      badge.fillStyle(chip, 1);
      badge.fillCircle(badgeX, badgeY, badgeR);
      badge.lineStyle(1, rail, 1);
      badge.strokeCircle(badgeX, badgeY, badgeR);
      const count = this.add.text(badgeX, badgeY, String(shownCount), {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '10px',
        color: text
      });
      count.setOrigin(0.5);
      count.setResolution(this.density);
      const pill = this.add.graphics();
      pill.fillStyle(chip, 0.94);
      pill.fillRoundedRect(anchor.x - pillW / 2, pillY - pillH / 2, pillW, pillH, 9);
      if (isActive) {
        pill.lineStyle(1.5, active, 1);
        pill.strokeRoundedRect(anchor.x - pillW / 2, pillY - pillH / 2, pillW, pillH, 9);
      }
      const label = this.add.text(anchor.x, pillY, names[seat], {
        fontFamily: 'Segoe UI, sans-serif',
        fontSize: '12px',
        color: isActive ? cssHex(active) : text
      });
      label.setOrigin(0.5);
      label.setResolution(this.density);
    }

    const seats: F42aSeat[] = ['north', 'east', 'south', 'west'];
    const trickSprites: Phaser.GameObjects.Image[] = [];
    for (const seat of seats) {
      const card = scenario.trickCards[seat];
      if (!card || !this.textures.exists(cardKey(card))) continue;
      const center = geometry.trickCenters[seat];
      const sprite = this.add.image(center.x, center.y, cardKey(card));
      sprite.setDisplaySize(geometry.applied.trickCardWidth, geometry.applied.trickCardHeight);
      sprite.setData('role', 'trick');
      if (scenario.collecting) sprite.setDepth(20);
      trickSprites.push(sprite);
      const trickComplete = (['north', 'east', 'south', 'west'] as const).every((item) => scenario.trickCards[item]);
      if (scenario.winner === seat && trickComplete) {
        const ring = this.add.graphics();
        ring.lineStyle(3, active, 1);
        ring.strokeRect(
          center.x - geometry.applied.trickCardWidth / 2 - 3,
          center.y - geometry.applied.trickCardHeight / 2 - 3,
          geometry.applied.trickCardWidth + 6,
          geometry.applied.trickCardHeight + 6
        );
      }
    }

    if (scenario.hideHand) {
      const note = this.add.text(
        geometry.felt.x + geometry.felt.width / 2,
        geometry.zones.hand.y + geometry.liftPx,
        'Mão oculta',
        { fontFamily: 'Segoe UI, sans-serif', fontSize: '14px', color: muted }
      );
      note.setOrigin(0.5, 0);
      note.setResolution(this.density);
    } else {
      handFor(scenario).forEach((card, index) => {
        const center = geometry.localCardCenters[index];
        if (!center || !this.textures.exists(cardKey(card))) return;
        const lifted = scenario.selectedIndex === index || scenario.passIndices.includes(index);
        const sprite = this.add.image(center.x, center.y - (lifted ? geometry.liftPx : 0), cardKey(card));
        sprite.setDisplaySize(geometry.applied.localCardWidth, geometry.applied.localCardHeight);
        if (!lifted) return;
        const ring = this.add.graphics();
        ring.lineStyle(2, active, 1);
        ring.strokeRect(
          sprite.x - geometry.applied.localCardWidth / 2 - 2,
          sprite.y - geometry.applied.localCardHeight / 2 - 2,
          geometry.applied.localCardWidth + 4,
          geometry.applied.localCardHeight + 4
        );
      });
    }

    if (scenario.collecting && scenario.winner) {
      const winner = scenario.winner;
      const target =
        winner === 'south'
          ? geometry.localCardCenters[Math.max(0, geometry.localCardCenters.length - 1)]
          : geometry.opponentAnchors[winner];
      if (target) {
        trickSprites.forEach((sprite, index) => {
          this.tweens.add({
            targets: sprite,
            x: target.x,
            y: target.y,
            displayWidth: ow,
            displayHeight: oh,
            delay: index * 40,
            duration: 1400,
            ease: 'Cubic.easeIn'
          });
        });
      }
    }
    if (scenario.paused) this.tweens.pauseAll();
  }
}

function cssHex(value: number): string {
  return `#${value.toString(16).padStart(6, '0')}`;
}
