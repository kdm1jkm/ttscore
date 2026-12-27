import type { SetScore } from "@ttscore/domain/match/types";
import type { RoomAccessMode } from "@ttscore/domain/room/access";
import {
  type HandicapSettings,
  matchHandicap,
  memberSkillLevelsById,
} from "@ttscore/domain/room/handicap";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import type { MemberSnapshot } from "@ttscore/domain/room/types";
import { useState, useTransition } from "react";
import { useNavigate } from "react-router";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import { roomHref } from "../../_room/room-tabs";
import { roomConnectionMessage } from "../../sync/connection-message";
import {
  useRoomConnection,
  useRoomSyncActions,
} from "../../sync/room-sync-provider";
import { WinnerOnlyMatchLayout } from "./winner-only-match-layout";
import {
  winnerOnlyActiveSetIndex,
  winnerOnlyMatchView,
} from "./winner-only-match-view";

export function WinnerOnlyMatchInput({
  access,
  handicap,
  initialRoomCompleted,
  match,
  members,
  roomCode,
  bestOfSets,
}: {
  access: RoomAccessMode;
  handicap: HandicapSettings;
  initialRoomCompleted: boolean;
  match: MatchTableMatch;
  members: MemberSnapshot[];
  roomCode: string;
  bestOfSets: number;
}) {
  const navigate = useNavigate();
  const sets = winnerOnlySets(
    match.draft?.sets ?? [...match.sets, ...(match.remainingSets ?? [])],
  );
  const [selection, setSelection] = useState<number | null>(null);
  const activeSetIndex =
    selection ?? winnerOnlyActiveSetIndex({ bestOfSets, sets });
  const [pending, startTransition] = useTransition();
  const [saveError, setSaveError] = useState("");
  const { sendCommand } = useRoomSyncActions();
  const connection = useRoomConnection();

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
        setSelection(null);
      } catch (error) {
        setSaveError(
          error instanceof Error
            ? error.message
            : "승자를 저장하지 못했습니다. 다시 선택해 주세요.",
        );
      }
    });
  }

  const matchHandicapValues = matchHandicap({
    match,
    settings: handicap,
    skillLevelsById: memberSkillLevelsById(members),
  });
  const view = winnerOnlyMatchView({
    activeSetIndex,
    bestOfSets,
    connectionMessage: roomConnectionMessage(connection),
    leftHandicap: matchHandicapValues.playerA,
    leftName: match.player_a_name,
    pending,
    readOnly: access === "view",
    rightHandicap: matchHandicapValues.playerB,
    rightName: match.player_b_name,
    roomCompleted: initialRoomCompleted,
    saveError,
    sets,
  });

  return (
    <WinnerOnlyMatchLayout
      onBack={goBack}
      onChooseWinner={chooseWinner}
      onSelectSet={setSelection}
      view={view}
    />
  );
}

function winnerOnlySets(sets: Array<DraftSetScore | SetScore>) {
  return sets.map((set) =>
    "winner" in set && set.winner ? { winner: set.winner } : {},
  );
}
