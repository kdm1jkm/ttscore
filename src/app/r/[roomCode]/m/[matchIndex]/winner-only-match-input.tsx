"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { selectMatchSetWinnerAction } from "@/app/actions/rooms";
import type { RoomAccessMode } from "@/domain/room-access";
import type { DraftSetScore } from "@/domain/room-scoring";
import type {
  MatchStatus,
  SetScore,
  WinnerOnlySetResult,
} from "@/domain/tournament";
import {
  initialRoomRealtimeState,
  type RoomRealtimeProjection,
  type RoomRealtimeState,
  receiveRoomRealtimeLiveEvent,
  replaceRoomRealtimeStateSnapshot,
} from "../../_live/room-live-model";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { matchScoreAdapter } from "./match-score-adapter";
import {
  applyMatchRealtimeChange,
  applyMatchRealtimeSnapshot,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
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
  const projection = useMemo<RoomRealtimeProjection<MatchRealtimeSnapshot>>(
    () => ({
      applyChange: (surface, change) =>
        applyMatchRealtimeChange(surface, change, match.id, roomCode),
      applySnapshot: (surface, incoming) =>
        applyMatchRealtimeSnapshot(surface, incoming, match.id, roomCode),
    }),
    [match.id, roomCode],
  );
  const stateRef = useRef<RoomRealtimeState<MatchRealtimeSnapshot> | null>(
    null,
  );
  stateRef.current ??= initialRoomRealtimeState(
    realtimeKey,
    revision,
    initialMatchRealtimeSnapshot(match, roomCode, initialRoomCompleted),
  );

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

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    const refreshedSurface = initialMatchRealtimeSnapshot(
      match,
      roomCode,
      initialRoomCompleted,
    );
    const next = replaceRoomRealtimeStateSnapshot(
      state,
      revision,
      refreshedSurface,
    );
    stateRef.current = next;
    applySurface(next.snapshot);
  }, [applySurface, initialRoomCompleted, match, revision, roomCode]);

  useEffect(() => {
    return matchScoreAdapter.subscribe(realtimeKey, {
      onEvent: (event) => {
        const previous = stateRef.current;
        if (!previous) return;
        const next = receiveRoomRealtimeLiveEvent(previous, event, projection);
        stateRef.current = next;
        if (next.snapshot !== previous.snapshot) {
          applySurface(next.snapshot);
        }
      },
    });
  }, [applySurface, projection, realtimeKey]);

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
        await selectMatchSetWinnerAction({
          matchId: match.id,
          roomCode,
          setIndex: activeSetIndex,
          winner,
        });
        setSaveError("");
      } catch (error) {
        setSaveError(
          error instanceof Error
            ? error.message
            : "승자를 저장하지 못했습니다. 다시 선택해 주세요.",
        );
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
      onBack={goBack}
      onChooseWinner={chooseWinner}
      onSelectSet={setActiveSetIndex}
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
