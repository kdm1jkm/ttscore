"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { createBrowserUuidV7String } from "@/lib/uuid-v7";
import type {
  MatchStatus,
  SetScore,
  WinnerOnlySetResult,
} from "../../../../../domain/match/types.ts";
import type { RoomAccessMode } from "../../../../../domain/room/access.ts";
import type { DraftSetScore } from "../../../../../domain/room/scoring.ts";
import { selectMatchSetWinnerAction } from "../../../../_actions/room/actions.ts";
import { useRoomLiveStoreApi } from "../../_live/room-live-state";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import {
  applyCurrentSavedMatchResult,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  matchDraftSaveWarningMessage,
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
  bestOfSets,
}: {
  access: RoomAccessMode;
  initialRoomCompleted: boolean;
  match: MatchTableMatch;
  roomCode: string;
  bestOfSets: number;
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
  const liveStore = useRoomLiveStoreApi();
  const highestAppliedRevision = useRef<number | null>(null);

  const applySurface = useCallback(
    (nextSurface: MatchRealtimeSnapshot) => {
      const nextSets = winnerOnlySets(nextSurface.draft?.sets ?? []);

      setRoomCompleted(nextSurface.roomCompleted);
      setMatchStatus(nextSurface.matchStatus);
      setSets(nextSets);
      setActiveSetIndex(
        winnerOnlyActiveSetIndex({
          bestOfSets,
          matchStatus: nextSurface.matchStatus,
          sets: nextSets,
        }),
      );
    },
    [bestOfSets],
  );

  useEffect(() => {
    applySurface(
      initialMatchRealtimeSnapshot(match, roomCode, initialRoomCompleted),
    );
  }, [applySurface, initialRoomCompleted, match, roomCode]);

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
        const result = await selectMatchSetWinnerAction({
          matchId: match.id,
          roomCode,
          setIndex: activeSetIndex,
          winner,
        });
        liveStore
          .getState()
          .receiveCanonicalSnapshot(
            result.snapshot,
            createBrowserUuidV7String(),
          );
        applyCurrentSavedMatchResult(
          result,
          () => liveStore.getState().revision,
          highestAppliedRevision,
          (current) => {
            const latest = liveStore.getState().snapshot;
            const latestMatch = latest.matches.find(
              (candidate) => candidate.id === match.id,
            );
            if (latestMatch)
              applySurface(
                initialMatchRealtimeSnapshot(
                  latestMatch,
                  roomCode,
                  latest.room.phase === "completed",
                ),
              );
            setSaveError(matchDraftSaveWarningMessage(current));
          },
        );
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
