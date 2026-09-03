import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createEventCompetitionRefreshController,
  type EventCompetitionRefreshSource,
} from "../../../src/app/_resources/event-competition-refresh-controller.ts";

class FakeRefreshLifecycle {
  private nextTimerId = 1;
  private readonly timers = new Map<
    number,
    { callback: () => void; delayMs: number }
  >();
  readonly refreshes: EventCompetitionRefreshSource[] = [];

  readonly dependencies = {
    clearTimeout: (timer: unknown) => {
      this.timers.delete(timer as number);
    },
    pendingReleaseMs: 250,
    refresh: (source: EventCompetitionRefreshSource) => {
      this.refreshes.push(source);
    },
    setTimeout: (callback: () => void, delayMs: number) => {
      const timer = this.nextTimerId++;
      this.timers.set(timer, { callback, delayMs });
      return timer;
    },
  };

  advanceNext() {
    const next = [...this.timers.entries()].sort(
      ([left], [right]) => left - right,
    )[0];
    assert.ok(next);
    this.timers.delete(next[0]);
    next[1].callback();
  }

  pendingDelays() {
    return [...this.timers.values()]
      .map(({ delayMs }) => delayMs)
      .sort((left, right) => left - right);
  }
}

describe("domain / event / realtime refresh controller", () => {
  test("coalesces refreshes until the current snapshot or fallback releases", () => {
    const lifecycle = new FakeRefreshLifecycle();
    const controller = createEventCompetitionRefreshController(
      lifecycle.dependencies,
    );

    assert.equal(controller.request("realtime"), "started");
    assert.equal(controller.request("polling"), "coalesced");
    assert.deepEqual(lifecycle.refreshes, ["realtime"]);
    assert.deepEqual(lifecycle.pendingDelays(), [250]);

    lifecycle.advanceNext();
    assert.deepEqual(lifecycle.refreshes, ["realtime", "polling"]);
    assert.deepEqual(lifecycle.pendingDelays(), [250]);

    controller.snapshotReceived();
    assert.deepEqual(lifecycle.pendingDelays(), []);
    assert.equal(controller.request("visibility"), "started");
    assert.deepEqual(lifecycle.refreshes, [
      "realtime",
      "polling",
      "visibility",
    ]);

    controller.dispose();
    assert.deepEqual(lifecycle.pendingDelays(), []);
    assert.equal(controller.request("realtime"), "disposed");
  });

  test("runs exactly one trailing refresh after a pending snapshot settles", () => {
    const lifecycle = new FakeRefreshLifecycle();
    const controller = createEventCompetitionRefreshController(
      lifecycle.dependencies,
    );

    assert.equal(controller.request("realtime"), "started");
    assert.equal(controller.request("realtime"), "coalesced");
    assert.equal(controller.request("realtime"), "coalesced");
    assert.deepEqual(lifecycle.refreshes, ["realtime"]);

    controller.snapshotReceived();

    assert.deepEqual(lifecycle.refreshes, ["realtime", "realtime"]);
    assert.deepEqual(lifecycle.pendingDelays(), [250]);

    controller.snapshotReceived();
    assert.deepEqual(lifecycle.pendingDelays(), []);
    controller.dispose();
  });
});
