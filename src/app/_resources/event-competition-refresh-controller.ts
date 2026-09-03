export type EventCompetitionRefreshSource =
  | "online"
  | "polling"
  | "realtime"
  | "visibility";

export type EventCompetitionRefreshRequest =
  | "coalesced"
  | "disposed"
  | "started";

type EventCompetitionRefreshControllerDependencies = {
  clearTimeout: (timer: unknown) => void;
  pendingReleaseMs: number;
  refresh: (source: EventCompetitionRefreshSource) => void;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};

export type EventCompetitionRefreshController = {
  dispose: () => void;
  request: (
    source: EventCompetitionRefreshSource,
  ) => EventCompetitionRefreshRequest;
  snapshotReceived: () => void;
};

export function createEventCompetitionRefreshController(
  dependencies: EventCompetitionRefreshControllerDependencies,
): EventCompetitionRefreshController {
  let disposed = false;
  let dirtySource: EventCompetitionRefreshSource | undefined;
  let pending = false;
  let pendingReleaseTimer: unknown;

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      dirtySource = undefined;
      pending = false;
      clearPendingReleaseTimer();
    },
    request(source) {
      if (disposed) return "disposed";
      if (pending) {
        dirtySource = source;
        return "coalesced";
      }

      pending = true;
      dependencies.refresh(source);
      clearPendingReleaseTimer();
      pendingReleaseTimer = dependencies.setTimeout(
        settlePending,
        dependencies.pendingReleaseMs,
      );
      return "started";
    },
    snapshotReceived() {
      settlePending();
    },
  };

  function settlePending() {
    if (!pending) return;
    pending = false;
    clearPendingReleaseTimer();
    const trailingSource = dirtySource;
    dirtySource = undefined;
    if (trailingSource !== undefined && !disposed) {
      controllerRequest(trailingSource);
    }
  }

  function clearPendingReleaseTimer() {
    if (pendingReleaseTimer === undefined) return;
    dependencies.clearTimeout(pendingReleaseTimer);
    pendingReleaseTimer = undefined;
  }

  function controllerRequest(source: EventCompetitionRefreshSource) {
    pending = true;
    dependencies.refresh(source);
    pendingReleaseTimer = dependencies.setTimeout(
      settlePending,
      dependencies.pendingReleaseMs,
    );
  }
}
