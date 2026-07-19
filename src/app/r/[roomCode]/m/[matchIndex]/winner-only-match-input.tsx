"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { selectMatchSetWinnerAction } from "@/app/actions/rooms";
import type { RoomAccessMode } from "@/domain/room-access";
import type { DraftSetScore } from "@/domain/room-scoring";
import type {
  MatchStatus,
  SetScore,
  WinnerOnlySetResult,
} from "@/domain/tournament";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import {
  initialRoomEventSequence,
  type RoomEventSequenceState,
  receiveRoomRealtimeEvent,
  replaceRoomRealtimeSnapshot,
  requestRoomRealtimeRecovery,
} from "../../_live/room-live-model";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { matchScoreAdapter } from "./match-score-adapter";
import {
  applyMatchRealtimeEvent,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  matchRealtimeSnapshotFromSaved,
} from "./match-score-sync-model";
import { WinnerOnlyMatchLayout } from "./winner-only-match-layout";
import {
  winnerOnlyActiveSetIndex,
  winnerOnlyMatchView,
} from "./winner-only-match-view";

export function WinnerOnlyMatchInput({
  access,
  initialRoomCompleted,
  match,
  roomCode,
  realtimeKey,
  bestOfSets,
  revision,
}: {
  access: RoomAccessMode;
  initialRoomCompleted: boolean;
  match: MatchTableMatch;
  roomCode: string;
  realtimeKey: string;
  bestOfSets: number;
  revision: number;
}) {
  const router = useRouter();
  const { fullscreenAvailable, isFullscreen, toggleFullscreen } =
    useFullscreenWakeLock();
  const initialSets = winnerOnlySets(
    match.draft?.sets.length ? match.draft.sets : match.sets,
  );
  const [sets, setSets] = useState<WinnerOnlySetResult[]>(initialSets);
  const [activeSetIndex, setActiveSetIndex] = useState(
    winnerOnlyActiveSetIndex({
      bestOfSets,
      matchStatus: match.status,
      sets: initialSets,
    }),
  );
  const [matchStatus, setMatchStatus] = useState<MatchStatus>(match.status);
  const [pending, startTransition] = useTransition();
  const [saveError, setSaveError] = useState("");
  const [roomCompleted, setRoomCompleted] = useState(initialRoomCompleted);
  const sequenceRef = useRef<RoomEventSequenceState<MatchRealtimeSnapshot>>(
    initialRoomEventSequence(
      realtimeKey,
      revision,
      initialMatchRealtimeSnapshot(match, roomCode, initialRoomCompleted),
    ),
  );
  const recoveryInFlightRef = useRef(false);

  const applySurface = useCallback(
    (surface: MatchRealtimeSnapshot) => {
      const nextSets = winnerOnlySets(surface.draft?.sets ?? []);

      setRoomCompleted(surface.roomCompleted);
      setMatchStatus(surface.matchStatus);
      setSets(nextSets);
      setActiveSetIndex(
        winnerOnlyActiveSetIndex({
          bestOfSets,
          matchStatus: surface.matchStatus,
          sets: nextSets,
        }),
      );
    },
    [bestOfSets],
  );

  const startRecovery = useCallback(() => {
    sequenceRef.current = requestRoomRealtimeRecovery(sequenceRef.current);
    if (recoveryInFlightRef.current) return;
    recoveryInFlightRef.current = true;
    router.refresh();
  }, [router]);

  useEffect(() => {
    const recoveredSurface = initialMatchRealtimeSnapshot(
      match,
      roomCode,
      initialRoomCompleted,
    );
    sequenceRef.current = replaceRoomRealtimeSnapshot(
      sequenceRef.current,
      revision,
      recoveredSurface,
      (surface, event) =>
        applyMatchRealtimeEvent(surface, event, match.id, roomCode),
    );
    recoveryInFlightRef.current = false;
    applySurface(sequenceRef.current.snapshot);
    if (sequenceRef.current.recoveryRequired) startRecovery();
  }, [
    applySurface,
    initialRoomCompleted,
    match,
    revision,
    roomCode,
    startRecovery,
  ]);

  useEffect(() => {
    return matchScoreAdapter.subscribe(realtimeKey, {
      onEvent: (event) => {
        const previous = sequenceRef.current;
        sequenceRef.current = receiveRoomRealtimeEvent(
          previous,
          event,
          (surface, nextEvent) =>
            applyMatchRealtimeEvent(surface, nextEvent, match.id, roomCode),
        );
        if (sequenceRef.current.snapshot !== previous.snapshot) {
          applySurface(sequenceRef.current.snapshot);
        }
        if (sequenceRef.current.recoveryRequired) startRecovery();
      },
      onReconnect: startRecovery,
    });
  }, [applySurface, match.id, realtimeKey, roomCode, startRecovery]);

  function goBack() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    router.push(roomHref(roomCode));
  }

  function chooseWinner(winner: "A" | "B") {
    startTransition(async () => {
      setSaveError("");
      try {
        const saved = await selectMatchSetWinnerAction({
          matchId: match.id,
          roomCode,
          setIndex: activeSetIndex,
          winner,
        });
        const savedSurface = matchRealtimeSnapshotFromSaved(
          sequenceRef.current.snapshot,
          saved,
        );
        sequenceRef.current = replaceRoomRealtimeSnapshot(
          sequenceRef.current,
          saved.revision,
          savedSurface,
          (surface, event) =>
            applyMatchRealtimeEvent(surface, event, match.id, roomCode),
        );
        applySurface(sequenceRef.current.snapshot);
        if (sequenceRef.current.recoveryRequired) startRecovery();
      } catch (error) {
        setSaveError(
          error instanceof Error
            ? error.message
            : "승자를 저장하지 못했습니다. 다시 선택해 주세요.",
        );
        startRecovery();
      }
    });
  }

  const view = winnerOnlyMatchView({
    activeSetIndex,
    bestOfSets,
    leftName: match.player_a_name,
    matchStatus,
    pending,
    readOnly: access === "view",
    rightName: match.player_b_name,
    roomCompleted,
    saveError,
    sets,
  });

  return (
    <WinnerOnlyMatchLayout
      fullscreenAvailable={fullscreenAvailable}
      isFullscreen={isFullscreen}
      onBack={goBack}
      onChooseWinner={chooseWinner}
      onSelectSet={setActiveSetIndex}
      onToggleFullscreen={toggleFullscreen}
      view={view}
    />
  );
}

function winnerOnlySets(sets: Array<DraftSetScore | SetScore>) {
  return sets.flatMap((set) =>
    "winner" in set && (set.winner === "A" || set.winner === "B")
      ? [{ winner: set.winner }]
      : [],
  );
}
