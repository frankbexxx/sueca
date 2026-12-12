/**
 * F2.7-R1 — real Phaser TweenManager on SuecaTableScene.
 * A flag or a simulated clock is not the proof.
 */
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', async () => {
  const context = new Proxy(
    {
      canvas: {},
      fillStyle: '',
      strokeStyle: '',
      globalCompositeOperation: 'source-over',
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      lineWidth: 1,
      globalAlpha: 1,
      getImageData: () => ({ data: new Uint8ClampedArray(4) })
    },
    {
      get(target, prop, receiver) {
        if (prop in target) return Reflect.get(target, prop, receiver);
        return () => receiver;
      }
    }
  );
  HTMLCanvasElement.prototype.getContext = function getContext() {
    return context as unknown as CanvasRenderingContext2D;
  };
  const ns = await import('phaser/dist/phaser.esm.js');
  return { ...ns, default: ns };
});

import Phaser from 'phaser';
import { SuecaTableScene } from './SuecaTableScene';

const EVIDENCE_DIR = 'E:\\SUECAO_EVIDENCE\\2026-12-11\\F2.7-R1';

function bootScene(): Promise<{ game: Phaser.Game; scene: SuecaTableScene }> {
  return new Promise((resolve, reject) => {
    class ImmediateImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      width = 2;
      height = 2;
      set src(_value: string) {
        setTimeout(() => this.onload?.(), 0);
      }
    }
    vi.stubGlobal('Image', ImmediateImage);
    if (typeof URL.createObjectURL !== 'function') {
      URL.createObjectURL = () => 'blob:sueca-test';
    }
    if (typeof URL.revokeObjectURL !== 'function') {
      URL.revokeObjectURL = () => undefined;
    }
    const scene = new SuecaTableScene({
      getCardImage: () => ''
    });
    const originalCreate = scene.create.bind(scene);
    scene.create = () => {
      try {
        originalCreate();
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    };
    const game = new Phaser.Game({
      type: Phaser.HEADLESS,
      width: 392,
      height: 844,
      banner: false,
      audio: { noAudio: true },
      scene: [scene]
    });
    let steps = 0;
    const started = setInterval(() => {
      steps += 1;
      try {
        game.loop.step(performance.now());
      } catch (error) {
        clearInterval(started);
        clearTimeout(failed);
        reject(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      if (scene.scene?.isActive() && scene.tweens) {
        clearInterval(started);
        clearTimeout(failed);
        game.loop.sleep();
        resolve({ game, scene });
      }
    }, 15);
    const failed = setTimeout(() => {
      clearInterval(started);
      const listed = game.scene.scenes.map((item) => item.sys.settings.status).join(',');
      const detail = `steps=${steps} status=${scene.sys?.settings?.status ?? 'none'} listed=${listed} booted=${game.isBooted}`;
      game.destroy(true);
      reject(new Error(`SuecaTableScene did not start (${detail})`));
    }, 3000);
  });
}

function pump(scene: SuecaTableScene, ms: number): void {
  const tweens = scene.tweens as Phaser.Tweens.TweenManager & {
    time: number;
    nextTime: number;
  };
  // getDelta snaps prevTime to Date.now() and emits delta = wall - time.
  // Rewind the manager clock so one update advances exactly `ms`.
  // A paused manager returns before step, so the rewind is skipped.
  if (!tweens.paused) {
    tweens.time -= ms / 1000;
    tweens.nextTime = 0;
  }
  tweens.update();
}

describe('F2.7-R1 Phaser tween pause', () => {
  let game: Phaser.Game | null = null;

  afterEach(() => {
    game?.destroy(true);
    game = null;
  });

  it('R13 R14 R15 R16 freezes, resumes and completes a real tween once', async () => {
    const booted = await bootScene();
    game = booted.game;
    const { scene } = booted;
    const marker = { x: 10, y: 20 };
    const sprite = scene.add.rectangle(10, 20, 8, 12, 0xffffff);
    let completes = 0;
    scene.tweens.add({
      targets: [marker, sprite],
      x: 110,
      duration: 200,
      onComplete: () => {
        completes += 1;
      }
    });

    const manager = scene.tweens as Phaser.Tweens.TweenManager & {
      time: number;
      prevTime: number;
      nextTime: number;
      startTime: number;
    };
    const timeBefore = manager.time;
    for (let i = 0; i < 6; i += 1) pump(scene, 20);
    const live = scene.tweens.getTweens()[0] as {
      progress?: number;
      totalProgress?: number;
      state?: number;
      paused?: boolean;
    } | undefined;
    const during = { x: marker.x, y: marker.y, spriteX: sprite.x };
    expect(during.x, JSON.stringify({
      during,
      progress: live?.progress,
      timeBefore,
      timeAfter: manager.time,
      prevTime: manager.prevTime,
      nextTime: manager.nextTime,
      startTime: manager.startTime
    })).toBeGreaterThan(10);
    expect(during.x).toBeLessThan(110);

    scene.applyManualPause(true);
    expect(scene.tweens.paused).toBe(true);
    for (let i = 0; i < 8; i += 1) pump(scene, 400);
    const frozen = { x: marker.x, y: marker.y, spriteX: sprite.x };
    expect(frozen).toEqual(during);
    expect(completes).toBe(0);

    const bornDuringPause = { x: 0, y: 40 };
    const bornSprite = scene.add.rectangle(0, 40, 8, 8, 0xffffff);
    let bornCompletes = 0;
    scene.tweens.add({
      targets: [bornDuringPause, bornSprite],
      x: 50,
      duration: 100,
      onComplete: () => {
        bornCompletes += 1;
      }
    });
    pump(scene, 500);
    expect(bornDuringPause.x).toBe(0);
    expect(bornSprite.x).toBe(0);
    expect(bornCompletes).toBe(0);

    scene.applyManualPause(false);
    scene.applyManualPause(true);
    pump(scene, 500);
    expect(marker.x).toBe(during.x);
    scene.applyManualPause(false);

    let guard = 0;
    while (completes === 0 && guard < 30) {
      pump(scene, 40);
      guard += 1;
    }
    expect(completes).toBe(1);
    expect(marker.x).toBe(110);
    pump(scene, 400);
    expect(completes).toBe(1);

    guard = 0;
    while (bornCompletes === 0 && guard < 30) {
      pump(scene, 40);
      guard += 1;
    }
    expect(bornCompletes).toBe(1);
    pump(scene, 400);
    expect(bornCompletes).toBe(1);

    const lingering = { x: 1 };
    scene.tweens.add({ targets: lingering, x: 9, duration: 500 });
    const beforeDestroy = scene.tweens.getTweens().length;
    expect(beforeDestroy).toBeGreaterThan(0);
    scene.events.emit(Phaser.Scenes.Events.SHUTDOWN);
    expect(scene.tweens.getTweens().length).toBe(0);
    expect(lingering.x).toBe(1);

    mkdirSync(EVIDENCE_DIR, { recursive: true });
    writeFileSync(
      path.join(EVIDENCE_DIR, 'phaser-tween-pause.json'),
      JSON.stringify(
        {
          scene: 'SuecaTableScene',
          renderer: 'Phaser.HEADLESS',
          tweenManager: 'Phaser.Tweens.TweenManager',
          durationMs: 200,
          start: { x: 10, y: 20 },
          targetX: 110,
          pausePumpsMs: 3200,
          progressWhileRunning: during,
          progressAfterPauseLongerThanDuration: frozen,
          finalX: marker.x,
          completionCallbacks: completes,
          tweenCreatedWhilePausedCompletions: bornCompletes,
          liveTweensBeforeShutdown: beforeDestroy,
          tweensAfterShutdown: 0,
          lingeringXAfterShutdown: lingering.x
        },
        null,
        2
      )
    );
  }, 20000);
});
