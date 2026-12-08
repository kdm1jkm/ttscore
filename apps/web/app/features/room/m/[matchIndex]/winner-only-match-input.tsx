import type {
  MatchStatus,
  SetScore,
  WinnerOnlySetResult,
} from "@ttscore/domain/match/types";
import type { RoomAccessMode } from "@ttscore/domain/room/access";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useNavigate } from "react-router";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { roomConnectionMessage } from "../../sync/connection-message";
import {
  useRoomConnection,
  useRoomSyncActions,
} from "../../sync/room-sync-provider";
import {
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
  bestOfSets,
}: {
  access: RoomAccessMode;
  initialRoomCompleted: boolean;
  match: MatchTableMatch;
  roomCode: string;
  bestOfSets: number;
}) {
  const navigate = useNavigate();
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
  const { sendCommand } = useRoomSyncActions();
  const connection = useRoomConnection();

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
    navigate(roomHref(roomCode));
  }

  function chooseWinner(winner: "A" | "B") {
    startTransition(async () => {
      setSaveError("");
      try {
        await sendCommand({
          type: "match.winner",
          matchId: match.id,
          setIndex: activeSetIndex,
          winner,
        });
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
    connectionMessage: roomConnectionMessage(connection),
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
