import { roomPollingDelayMs, roomSyncPolicy } from "./room-sync-policy.ts";

type RoomPollingDependencies = {
  clearTimeout: (timer: unknown) => void;
  isVisible: () => boolean;
  random: () => number;
  refresh: () => void;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};

export type RoomPollingController = {
  dispose: () => void;
  refreshRequested: () => void;
  snapshotReceived: () => void;
  visibilityChanged: () => void;
};

export function createRoomPollingController(
  dependencies: RoomPollingDependencies,
): RoomPollingController {
  let disposed = false;
  let pollingTimer: unknown;
  let pendingReleaseTimer: unknown;
  let refreshPending = false;

  scheduleNextPolling();

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      clearPollingTimer();
      releasePendingRefresh();
    },
    refreshRequested() {
      requestRefresh();
    },
    snapshotReceived() {
      releasePendingRefresh();
    },
    visibilityChanged() {
      clearPollingTimer();
      if (disposed) return;
      if (!dependencies.isVisible()) {
        releasePendingRefresh();
        return;
      }
      requestRefresh();
      scheduleNextPolling();
    },
  };

  function requestRefresh() {
    if (disposed || refreshPending) return;
    refreshPending = true;
    try {
      dependencies.refresh();
    } catch {
      releasePendingRefresh();
      return;
    }

    clearPendingReleaseTimer();
    pendingReleaseTimer = dependencies.setTimeout(
      releasePendingRefresh,
      roomSyncPolicy.pollingPendingReleaseMs,
    );
  }

  function scheduleNextPolling() {
    clearPollingTimer();
    if (disposed || !dependencies.isVisible()) return;
    pollingTimer = dependencies.setTimeout(() => {
      pollingTimer = undefined;
      if (!dependencies.isVisible()) return;
      requestRefresh();
      scheduleNextPolling();
    }, roomPollingDelayMs(dependencies.random()));
  }

  function releasePendingRefresh() {
    refreshPending = false;
    clearPendingReleaseTimer();
  }

  function clearPollingTimer() {
    if (pollingTimer === undefined) return;
    dependencies.clearTimeout(pollingTimer);
    pollingTimer = undefined;
  }

  function clearPendingReleaseTimer() {
    if (pendingReleaseTimer === undefined) return;
    dependencies.clearTimeout(pendingReleaseTimer);
    pendingReleaseTimer = undefined;
  }
}
