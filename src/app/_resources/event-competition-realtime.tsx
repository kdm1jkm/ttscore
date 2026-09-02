"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  type EventCompetitionRealtimeDiagnostic,
  type EventCompetitionRealtimeResource,
  eventCompetitionPollingDelayMs,
  eventCompetitionRefreshPolicy,
  shouldRefreshEventCompetitionSnapshot,
} from "../../domain/event/competition-realtime.ts";
import {
  type EventCompetitionRealtimePort,
  supabaseEventCompetitionRealtime,
} from "./event-competition-realtime-client.ts";
import {
  createEventCompetitionRefreshController,
  type EventCompetitionRefreshController,
  type EventCompetitionRefreshSource,
} from "./event-competition-refresh-controller.ts";

export type { EventCompetitionRealtimePort } from "./event-competition-realtime-client.ts";

export type EventCompetitionRealtimeTarget =
  EventCompetitionRealtimeResource & {
    revision: number;
  };

export function EventCompetitionRealtimeRefresh({
  children,
  realtime = supabaseEventCompetitionRealtime,
  targets,
}: {
  children: ReactNode;
  realtime?: EventCompetitionRealtimePort;
  targets: EventCompetitionRealtimeTarget[];
}) {
  const router = useRouter();
  const refreshControllerRef = useRef<EventCompetitionRefreshController | null>(
    null,
  );
  const targetsRef = useRef(targets);
  targetsRef.current = targets;
  const resourceKey = eventCompetitionResourceKey(targets);
  const snapshotKey = eventCompetitionSnapshotKey(targets);
  const [diagnostic, setDiagnostic] =
    useState<EventCompetitionRealtimeDiagnostic | null>(null);

  useEffect(() => {
    let disposed = false;
    let pollingTimer: number | undefined;
    let consecutivePollingErrors = 0;
    let pollingAnchorAt = Date.now();
    const subscribedTargets = targetsRef.current;
    const hasTargets = resourceKey.length > 0;
    const refreshController = createEventCompetitionRefreshController({
      clearTimeout: (timer) => window.clearTimeout(timer as number),
      pendingReleaseMs: eventCompetitionRefreshPolicy.hardFallbackMs,
      refresh: performRefresh,
      setTimeout: (callback, delayMs) => window.setTimeout(callback, delayMs),
    });
    refreshControllerRef.current = refreshController;

    const disposers = subscribedTargets.map((target) =>
      realtime.subscribe(target, {
        onDiagnostic: setDiagnostic,
        onSubscribed: () => {
          requestRefresh("realtime");
          scheduleNextPolling();
        },
        onEvent: (event) => {
          const current = targetsRef.current.find(
            (candidate) =>
              candidate.kind === event.resource.kind &&
              candidate.code === event.resource.code,
          );
          if (
            !current ||
            !shouldRefreshEventCompetitionSnapshot({ event, current })
          ) {
            return;
          }

          requestRefresh("realtime");
          scheduleNextPolling();
        },
      }),
    );

    scheduleNextPolling();
    window.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);

    return () => {
      disposed = true;
      clearPollingTimer();
      if (refreshControllerRef.current === refreshController) {
        refreshControllerRef.current = null;
      }
      refreshController.dispose();
      window.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
      for (const dispose of disposers) dispose();
    };

    function requestRefresh(source: EventCompetitionRefreshSource) {
      const request = refreshController.request(source);
      if (request === "coalesced" && source !== "realtime") {
        setDiagnostic({ code: "polling-skipped-in-flight" });
      }
    }

    function performRefresh(source: EventCompetitionRefreshSource) {
      try {
        router.refresh();
        consecutivePollingErrors = 0;
        pollingAnchorAt = Date.now();
      } catch {
        pollingAnchorAt = Date.now();
        if (source === "realtime") {
          setDiagnostic({ code: "snapshot-refresh" });
        } else {
          consecutivePollingErrors += 1;
          setDiagnostic({ code: "polling-refresh-error" });
        }
      }
    }

    function scheduleNextPolling() {
      clearPollingTimer();
      if (disposed || !hasTargets) return;
      if (document.visibilityState === "hidden") {
        setDiagnostic({ code: "polling-visibility-paused" });
        return;
      }

      const interval = eventCompetitionPollingDelayMs({
        errorCount: consecutivePollingErrors,
        random: Math.random(),
      });
      const elapsed = Date.now() - pollingAnchorAt;
      pollingTimer = window.setTimeout(
        () => {
          requestRefresh("polling");
          scheduleNextPolling();
        },
        Math.max(0, interval - elapsed),
      );
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        clearPollingTimer();
        setDiagnostic({ code: "polling-visibility-paused" });
        return;
      }

      resumeSubscriptions();
      requestRefresh("visibility");
      scheduleNextPolling();
    }

    function handleOnline() {
      resumeSubscriptions();
      requestRefresh("online");
      scheduleNextPolling();
    }

    function resumeSubscriptions() {
      for (const subscription of disposers) subscription.resume();
    }

    function clearPollingTimer() {
      if (pollingTimer === undefined) return;
      window.clearTimeout(pollingTimer);
      pollingTimer = undefined;
    }
  }, [realtime, resourceKey, router]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: snapshotKey intentionally tracks server snapshot revisions.
  useEffect(() => {
    refreshControllerRef.current?.snapshotReceived();
  }, [snapshotKey]);

  return (
    <>
      {children}
      <p aria-live="polite" className="sr-only">
        {diagnostic
          ? eventCompetitionRealtimeDiagnosticMessage(diagnostic)
          : ""}
      </p>
    </>
  );
}

function eventCompetitionResourceKey(
  targets: readonly EventCompetitionRealtimeTarget[],
) {
  return targets
    .map(({ code, kind }) => `${kind}:${code}`)
    .sort()
    .join("|");
}

function eventCompetitionSnapshotKey(
  targets: readonly EventCompetitionRealtimeTarget[],
) {
  return targets
    .map(({ code, kind, revision }) => `${kind}:${code}:${revision}`)
    .sort()
    .join("|");
}

function eventCompetitionRealtimeDiagnosticMessage(
  diagnostic: EventCompetitionRealtimeDiagnostic,
) {
  const suffix = diagnostic.status ? ` (${diagnostic.status})` : "";
  return `Event/Competition Realtime ${diagnostic.code}${suffix}`;
}
