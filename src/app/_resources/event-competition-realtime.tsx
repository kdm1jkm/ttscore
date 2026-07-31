"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  type EventCompetitionRealtimeDiagnostic,
  type EventCompetitionRealtimeResource,
  eventCompetitionPollingDelayMs,
  eventCompetitionPollingPolicy,
  shouldRefreshEventCompetitionSnapshot,
} from "../../domain/event/competition-realtime.ts";
import {
  type EventCompetitionRealtimePort,
  supabaseEventCompetitionRealtime,
} from "./event-competition-realtime-client.ts";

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
  const refreshPendingRef = useRef(false);
  const targetsRef = useRef(targets);
  targetsRef.current = targets;
  const resourceKey = eventCompetitionResourceKey(targets);
  const [diagnostic, setDiagnostic] =
    useState<EventCompetitionRealtimeDiagnostic | null>(null);

  useEffect(() => {
    let disposed = false;
    let pollingTimer: number | undefined;
    let pendingReleaseTimer: number | undefined;
    let consecutivePollingErrors = 0;
    let pollingAnchorAt = Date.now();
    const subscribedTargets = targetsRef.current;
    const hasTargets = resourceKey.length > 0;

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

    return () => {
      disposed = true;
      clearPollingTimer();
      clearPendingReleaseTimer();
      refreshPendingRef.current = false;
      window.removeEventListener("visibilitychange", handleVisibilityChange);
      for (const dispose of disposers) dispose();
    };

    function requestRefresh(source: "polling" | "realtime" | "visibility") {
      if (refreshPendingRef.current) {
        if (source !== "realtime") {
          setDiagnostic({ code: "polling-skipped-in-flight" });
        }
        return;
      }

      refreshPendingRef.current = true;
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
      } finally {
        clearPendingReleaseTimer();
        pendingReleaseTimer = window.setTimeout(() => {
          refreshPendingRef.current = false;
        }, eventCompetitionPollingPolicy.pendingReleaseMs);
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

      requestRefresh("visibility");
      scheduleNextPolling();
    }

    function clearPollingTimer() {
      if (pollingTimer === undefined) return;
      window.clearTimeout(pollingTimer);
      pollingTimer = undefined;
    }

    function clearPendingReleaseTimer() {
      if (pendingReleaseTimer === undefined) return;
      window.clearTimeout(pendingReleaseTimer);
      pendingReleaseTimer = undefined;
    }
  }, [realtime, resourceKey, router]);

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

function eventCompetitionRealtimeDiagnosticMessage(
  diagnostic: EventCompetitionRealtimeDiagnostic,
) {
  const suffix = diagnostic.status ? ` (${diagnostic.status})` : "";
  return `Event/Competition Realtime ${diagnostic.code}${suffix}`;
}
