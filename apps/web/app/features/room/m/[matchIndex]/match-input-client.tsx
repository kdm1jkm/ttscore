import {
  detailedSnapshot,
  recordedServeOffset,
  validSetWindow,
} from "@ttscore/domain/match/set-window";
import {
  matchHandicap,
  memberSkillLevelsById,
} from "@ttscore/domain/room/handicap";
import type { MemberSnapshot, RoomSnapshot } from "@ttscore/domain/room/types";
import { useEffect, useRef } from "react";
import {
  isFinalMatch,
  type MatchTableMatch,
} from "../../_matches/room-match-utils";
import { matchInputConnectionMessage } from "../../sync/connection-message";
import { playerForDisplaySide } from "./match-display-side";
import { MatchEditableScoreboard } from "./match-editable-scoreboard";
import { matchInputDisplay } from "./match-input-draft";
import { nextMatchInputSetIndex } from "./match-input-sets-model";
import { MatchInputShell, usePhoneLandscape } from "./match-input-shell";
import { matchInputGuidance } from "./match-input-validation";
import {
  scoreboardPointScore,
  setWinsForDisplay,
} from "./match-read-only-model";
import { ScoreCorrections } from "./match-score-controls";
import { matchServeDisplay } from "./match-serve-display";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import { useMatchScoreSync } from "./use-match-score-sync";

type MatchInputRoom = Pick<
  RoomSnapshot["room"],
  "access" | "code" | "handicap" | "phase" | "scoringRule"
>;

export function MatchInputClient({
  match,
  members,
  room,
}: {
  match: MatchTableMatch;
  members: MemberSnapshot[];
  room: MatchInputRoom;
}) {
  const initialIsFinal = isFinalMatch(match.status);
  const roomCode = room.code;
  const { setSwapped, swapped } = useMatchInputSwapPreference({
    matchId: match.id,
    roomCode,
  });
  const { activeSetIndex, currentSet, goToSet, sets } = useMatchInputSets({
    isFinal: initialIsFinal,
    match,
    scoringRule: room.scoringRule,
  });
  const serverInitializationRef = useRef("");
  const phoneLandscape = usePhoneLandscape();
  const {
    connection,
    ensureServer,
    hasPendingSave,
    isRoomCompleted,
    saveError,
    serverPending,
    setDisplaySide,
    stepDisplaySide,
    swapServer,
  } = useMatchScoreSync({
    activeSetIndex,
    match,
    optimisticEnabled: room.access === "edit",
    roomCompleted: room.phase === "completed",
    swapped,
  });

  const offset = recordedServeOffset(sets);
  useEffect(() => {
    const initializationKey = match.id;
    if (
      room.access !== "edit" ||
      isRoomCompleted ||
      initialIsFinal ||
      offset !== undefined ||
      serverPending ||
      serverInitializationRef.current === initializationKey
    ) {
      return;
    }

    serverInitializationRef.current = initializationKey;
    ensureServer();
  }, [
    offset,
    ensureServer,
    initialIsFinal,
    isRoomCompleted,
    match.id,
    room.access,
    serverPending,
  ]);

  const guidance = matchInputGuidance({
    currentSet,
    rule: room.scoringRule,
    sets,
  });
  const nextSetIndex = nextMatchInputSetIndex({
    activeSetIndex,
    scoringRule: room.scoringRule,
    sets,
  });
  const display = matchInputDisplay({
    currentSet,
    match,
    scoringRule: room.scoringRule,
    sets,
    swapped,
  });
  const projection = validSetWindow(sets, room.scoringRule);
  const projectionSet = projection.validSets[projection.currentSetIndex] ?? {};
  const readOnlyDisplay = matchInputDisplay({
    currentSet: projectionSet,
    match,
    scoringRule: room.scoringRule,
    sets: projection.validSets,
    swapped,
  });
  const setScore = setWinsForDisplay(sets, room.scoringRule, swapped);
  const readOnlyScoreboardScore =
    !isRoomCompleted && (room.access !== "view" || !projection.matchComplete)
      ? scoreboardPointScore(projectionSet, swapped)
      : undefined;
  // 서브는 점수·승패와 무관하므로 확정된 세트와 끝난 경기에서도 표시하고 바꿀 수 있다.
  const serveDisplay = !isRoomCompleted
    ? matchServeDisplay({
        snapshot: {
          serveOffset: offset ?? false,
          sets: detailedSnapshot(sets).sets,
        },
        setIndex: activeSetIndex,
        match,
        scoringRule: room.scoringRule,
        swapped,
      })
    : null;
  const readOnlyServeDisplay = !isRoomCompleted
    ? matchServeDisplay({
        snapshot: {
          serveOffset: offset ?? false,
          sets: detailedSnapshot(projection.validSets).sets,
        },
        setIndex: projection.currentSetIndex,
        match,
        scoringRule: room.scoringRule,
        swapped,
      })
    : null;
  const connectionMessage = matchInputConnectionMessage({
    connection,
    hasPendingSave,
    optimisticEnabled: room.access === "edit",
    phoneLandscape,
  });
  const status =
    saveError || guidance.invalid
      ? { error: true, message: saveError || guidance.message }
      : {
          error: false,
          message:
            connectionMessage ||
            guidance.message ||
            (serverPending ? "서브 정보를 준비하고 있습니다." : ""),
        };
  const handicap = matchHandicap({
    match,
    settings: room.handicap,
    skillLevelsById: memberSkillLevelsById(members),
  });
  const leftHandicap =
    playerForDisplaySide(swapped, "left") === "A"
      ? handicap.playerA
      : handicap.playerB;
  const rightHandicap =
    playerForDisplaySide(swapped, "right") === "A"
      ? handicap.playerA
      : handicap.playerB;

  return (
    <MatchInputShell
      activeSetIndex={activeSetIndex}
      corrections={
        <>
          <ScoreCorrections
            label={display.leftName}
            onDecrement={() => stepDisplaySide("left", -1)}
            onScoreChange={(score) => setDisplaySide("left", score)}
            score={display.leftScore}
          />
          <ScoreCorrections
            label={display.rightName}
            onDecrement={() => stepDisplaySide("right", -1)}
            onScoreChange={(score) => setDisplaySide("right", score)}
            score={display.rightScore}
          />
        </>
      }
      isRoomCompleted={isRoomCompleted}
      nextSetIndex={nextSetIndex}
      onSelectSet={goToSet}
      onServerSwap={serveDisplay ? swapServer : undefined}
      onSwap={() => setSwapped((current) => !current)}
      readOnly={{
        activeSetIndex: projection.currentSetIndex,
        leftHandicap,
        leftName: readOnlyDisplay.leftName,
        rightHandicap,
        rightName: readOnlyDisplay.rightName,
        scoreboardScore: readOnlyScoreboardScore,
        scoringRule: room.scoringRule,
        setCards: readOnlyDisplay.setCards,
        sets: projection.validSets,
        servingSide: readOnlyServeDisplay?.side,
        swapped,
      }}
      roomAccess={room.access}
      roomCode={roomCode}
      serverSwapDisabled={serverPending}
      setCards={display.setCards}
      status={status}
    >
      <MatchEditableScoreboard
        invalid={guidance.invalid}
        leftHandicap={leftHandicap}
        leftName={display.leftName}
        leftScore={display.leftScore}
        leftSetScore={setScore.left}
        onIncrement={(side) => stepDisplaySide(side, 1)}
        rightHandicap={rightHandicap}
        rightName={display.rightName}
        rightScore={display.rightScore}
        rightSetScore={setScore.right}
        servingSide={serveDisplay?.side}
      />
    </MatchInputShell>
  );
}
