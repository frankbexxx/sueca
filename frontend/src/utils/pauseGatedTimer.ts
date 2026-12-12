/**
 * Manual-pause clock for gameplay delays.
 *
 * `isPaused` is the only manual-pause authority. Auto-pause between tricks
 * must not call `setPaused` or `applyGameplayClockPause`.
 *
 * A running delay freezes its remaining time. Resume continues that remainder
 * once. The same key does not stack a second timer.
 */

export interface PauseAwareArmInput {
  key: string;
  delayMs: number;
  stillPending: () => boolean;
  action: () => void;
}

interface PauseAwareSlot {
  key: string;
  remainingMs: number;
  startedAt: number | null;
  timer: ReturnType<typeof setTimeout> | null;
  fired: boolean;
  action: () => void;
  stillPending: () => boolean;
}

export interface PauseAwareArms {
  setPaused(paused: boolean, now?: number): void;
  arm(input: PauseAwareArmInput, now?: number): void;
  cancel(key: string): void;
  cancelAll(): void;
  cancelAllExcept(keep: readonly string[]): void;
  /** Drop every key with this prefix except `keepKey`. */
  cancelPrefixExcept(prefix: string, keepKey: string): void;
  isPaused(): boolean;
  remainingMs(key: string, now?: number): number | null;
}

export function createPauseAwareArms(): PauseAwareArms {
  let paused = false;
  const slots = new Map<string, PauseAwareSlot>();

  const clearTimer = (slot: PauseAwareSlot) => {
    if (slot.timer != null) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }
  };

  const freeze = (slot: PauseAwareSlot, now: number) => {
    if (slot.fired) return;
    if (slot.startedAt != null) {
      slot.remainingMs = Math.max(0, slot.remainingMs - (now - slot.startedAt));
      slot.startedAt = null;
    }
    clearTimer(slot);
  };

  const kick = (slot: PauseAwareSlot, now: number) => {
    if (slot.fired || paused || slot.timer != null) return;
    slot.startedAt = now;
    const wait = Math.max(0, slot.remainingMs);
    slot.timer = setTimeout(() => {
      slot.timer = null;
      slot.startedAt = null;
      if (paused || slot.fired) return;
      slot.fired = true;
      slot.remainingMs = 0;
      if (!slot.stillPending()) return;
      slot.action();
    }, wait);
  };

  return {
    setPaused(next: boolean, now = Date.now()) {
      if (next === paused) return;
      paused = next;
      slots.forEach((slot) => {
        if (slot.fired) return;
        if (next) freeze(slot, now);
        else kick(slot, now);
      });
    },
    arm(input: PauseAwareArmInput, now = Date.now()) {
      const existing = slots.get(input.key);
      if (existing) {
        if (existing.fired) return;
        existing.action = input.action;
        existing.stillPending = input.stillPending;
        if (existing.timer == null) kick(existing, now);
        return;
      }
      const slot: PauseAwareSlot = {
        key: input.key,
        remainingMs: Math.max(0, input.delayMs),
        startedAt: null,
        timer: null,
        fired: false,
        action: input.action,
        stillPending: input.stillPending
      };
      slots.set(input.key, slot);
      kick(slot, now);
    },
    cancel(key: string) {
      const slot = slots.get(key);
      if (!slot) return;
      clearTimer(slot);
      slots.delete(key);
    },
    cancelAll() {
      slots.forEach((slot) => clearTimer(slot));
      slots.clear();
    },
    cancelAllExcept(keep: readonly string[]) {
      Array.from(slots.keys()).forEach((key) => {
        if (!keep.includes(key)) {
          const slot = slots.get(key);
          if (!slot) return;
          clearTimer(slot);
          slots.delete(key);
        }
      });
    },
    cancelPrefixExcept(prefix: string, keepKey: string) {
      Array.from(slots.keys()).forEach((key) => {
        if (key.startsWith(prefix) && key !== keepKey) {
          const slot = slots.get(key);
          if (!slot) return;
          clearTimer(slot);
          slots.delete(key);
        }
      });
    },
    isPaused() {
      return paused;
    },
    remainingMs(key: string, now = Date.now()) {
      const slot = slots.get(key);
      if (!slot || slot.fired) return null;
      if (slot.startedAt == null) return slot.remainingMs;
      return Math.max(0, slot.remainingMs - (now - slot.startedAt));
    }
  };
}

/**
 * Wall-clock deadline (Hearts pass receipt). Manual pause must not consume it.
 * Auto-pause does not use this.
 */
export function extendWallDeadline(
  deadline: number | null | undefined,
  pausedForMs: number
): number | null | undefined {
  if (typeof deadline !== 'number' || !(pausedForMs > 0)) return deadline;
  return deadline + pausedForMs;
}

/** Manual pause is the only gameplay-mutation lock. Auto-pause never sets `isPaused`. */
export function manualPauseBlocksMutation(
  state: { isPaused?: boolean } | null | undefined
): boolean {
  return state?.isPaused === true;
}

/** Phaser scene clock. True only for manual pause, never for auto-pause. */
export function applyGameplayClockPause(clock: { paused: boolean }, manualPause: boolean): void {
  clock.paused = manualPause;
}

/**
 * Phaser tweens use TweenManager, not the scene clock.
 * Pause freezes every tween, including ones added while paused.
 * Resume rebases the manager clock so the pause interval is not applied as delta.
 */
export function applyGameplayTweenPause(
  tweens: { paused: boolean; prevTime?: number } | null | undefined,
  manualPause: boolean,
  now = Date.now()
): void {
  if (!tweens) return;
  if (manualPause) {
    tweens.paused = true;
    return;
  }
  if (typeof tweens.prevTime === 'number') tweens.prevTime = now;
  tweens.paused = false;
}

/**
 * Legacy one-shot. Drops the callback if pause is already set, or if
 * `stillUnpaused` is false when the delay elapses. New gameplay delays use
 * `createPauseAwareArms`, which keeps the remaining time.
 */
export function schedulePauseGatedAction(
  isPaused: boolean,
  delayMs: number,
  stillUnpaused: () => boolean,
  action: () => void
): () => void {
  if (isPaused) {
    return () => undefined;
  }
  const timer = setTimeout(() => {
    if (!stillUnpaused()) return;
    action();
  }, delayMs);
  return () => clearTimeout(timer);
}
