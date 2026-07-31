import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createRoomPollingController } from "../../../src/app/r/[roomCode]/_live/room-polling-controller.ts";

class FakePollingLifecycle {
  currentTime = 0;
  randomValue = 0.5;
  visible = true;
  refreshCount = 0;
  private nextTimerId = 1;
  private readonly timers = new Map<
    number,
    { at: number; callback: () => void }
  >();

  readonly dependencies = {
    clearTimeout: (timer: unknown) => {
      this.timers.delete(timer as number);
    },
    isVisible: () => this.visible,
    random: () => this.randomValue,
    refresh: () => {
      this.refreshCount += 1;
    },
    setTimeout: (callback: () => void, delayMs: number) => {
      const timer = this.nextTimerId;
      this.nextTimerId += 1;
      this.timers.set(timer, {
        at: this.currentTime + delayMs,
        callback,
      });
      return timer;
    },
  };

  advance(delayMs: number) {
    const target = this.currentTime + delayMs;
    for (;;) {
      const next = [...this.timers.entries()]
        .filter(([, timer]) => timer.at <= target)
        .sort((left, right) => left[1].at - right[1].at)[0];
      if (!next) break;
      const [timerId, timer] = next;
      this.currentTime = timer.at;
      this.timers.delete(timerId);
      timer.callback();
    }
    this.currentTime = target;
  }

  pendingDelays() {
    return [...this.timers.values()]
      .map((timer) => timer.at - this.currentTime)
      .sort((left, right) => left - right);
  }
}

describe("domain / room / room polling controller", () => {
  test("foreground polling repeats independently and releases on snapshots", () => {
    const lifecycle = new FakePollingLifecycle();
    const polling = createRoomPollingController(lifecycle.dependencies);

    assert.deepEqual(lifecycle.pendingDelays(), [10_000]);
    lifecycle.advance(10_000);
    assert.equal(lifecycle.refreshCount, 1);
    assert.deepEqual(lifecycle.pendingDelays(), [5_000, 10_000]);

    polling.snapshotReceived();
    assert.deepEqual(lifecycle.pendingDelays(), [10_000]);
    lifecycle.advance(10_000);
    assert.equal(lifecycle.refreshCount, 2);
    polling.dispose();
    assert.deepEqual(lifecycle.pendingDelays(), []);
  });

  test("hidden tabs pause and visible tabs refresh immediately", () => {
    const lifecycle = new FakePollingLifecycle();
    lifecycle.visible = false;
    const polling = createRoomPollingController(lifecycle.dependencies);
    assert.deepEqual(lifecycle.pendingDelays(), []);

    lifecycle.visible = true;
    polling.visibilityChanged();
    assert.equal(lifecycle.refreshCount, 1);
    assert.deepEqual(lifecycle.pendingDelays(), [5_000, 10_000]);

    lifecycle.visible = false;
    polling.visibilityChanged();
    assert.deepEqual(lifecycle.pendingDelays(), []);
    polling.dispose();
  });

  test("pending refreshes coalesce until a snapshot or fallback release", () => {
    const lifecycle = new FakePollingLifecycle();
    const polling = createRoomPollingController(lifecycle.dependencies);

    polling.visibilityChanged();
    polling.visibilityChanged();
    assert.equal(lifecycle.refreshCount, 1);

    polling.snapshotReceived();
    polling.visibilityChanged();
    assert.equal(lifecycle.refreshCount, 2);

    lifecycle.advance(5_000);
    polling.visibilityChanged();
    assert.equal(lifecycle.refreshCount, 3);
    polling.dispose();
  });

  test("subscription convergence requests coalesce with pending polling refreshes", () => {
    const lifecycle = new FakePollingLifecycle();
    let refreshes = 0;
    const polling = createRoomPollingController({
      ...lifecycle.dependencies,
      refresh: () => {
        refreshes += 1;
      },
    });

    polling.refreshRequested();
    polling.refreshRequested();
    assert.equal(refreshes, 1);
    polling.snapshotReceived();
    polling.refreshRequested();
    assert.equal(refreshes, 2);
    polling.dispose();
  });

  test("synchronous refresh errors do not leave polling locked", () => {
    const lifecycle = new FakePollingLifecycle();
    let failures = 0;
    const polling = createRoomPollingController({
      ...lifecycle.dependencies,
      refresh: () => {
        failures += 1;
        throw new Error("refresh failed");
      },
    });

    polling.visibilityChanged();
    polling.visibilityChanged();
    assert.equal(failures, 2);
    polling.dispose();
  });
});
