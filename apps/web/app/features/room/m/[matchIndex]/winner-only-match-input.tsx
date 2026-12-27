import { validSetWindow } from "@ttscore/domain/match/set-window";
import type { ScoringRule, SetScore } from "@ttscore/domain/match/types";
import type { RoomAccessMode } from "@ttscore/domain/room/access";
import {
  type HandicapSettings,
  matchHandicap,
  memberSkillLevelsById,
} from "@ttscore/domain/room/handicap";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import type { MemberSnapshot } from "@ttscore/domain/room/types";
import { useState, useTransition } from "react";
import type { MatchTableMatch } from "../../_matches/room-match-utils";
import { roomConnectionMessage } from "../../sync/connection-message";
import {
  useRoomConnection,
  useRoomSyncActions,
} from "../../sync/room-sync-provider";
import { playerForDisplaySide } from "./match-display-side";
import { nextMatchInputSetIndex } from "./match-input-sets-model";
import { MatchInputShell } from "./match-input-shell";
import {
  MatchScoreGrid,
  ScoreboardPlayerHeader,
  ScoreboardSetScoreCard,
  scoreboardPointCardClassName,
} from "./match-scoreboard-surface";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import {
  type WinnerOnlyPlayerView,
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
  const { setSwapped, swapped } = useMatchInputSwapPreference({
    matchId: match.id,
    roomCode,
  });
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

  const scoringRule: ScoringRule = {
    bestOfSets,
    targetPoints: 1,
    winBy: 1,
  };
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
  const left =
    playerForDisplaySide(swapped, "left") === "A" ? view.left : view.right;
  const right =
    playerForDisplaySide(swapped, "right") === "A" ? view.left : view.right;
  const nextSetIndex = nextMatchInputSetIndex({
    activeSetIndex: view.activeSetIndex,
    scoringRule,
    sets,
  });
  const projection = validSetWindow(sets, scoringRule);
  const readOnlySetCards = Array.from(
    {
      length: Math.min(
        Math.max(1, bestOfSets),
        Math.max(
          1,
          projection.completedSets.length + Number(!projection.matchComplete),
        ),
      ),
    },
    (_, index) => {
      const set = projection.completedSets[index];
      const winnerSide = set && "winner" in set ? set.winner : undefined;
      const winnerName =
        winnerSide === "A"
          ? match.player_a_name
          : winnerSide === "B"
            ? match.player_b_name
            : undefined;
      return {
        hasResult: Boolean(winnerName),
        index,
        resultLabel: winnerName ? `${winnerName} 승` : "-",
      };
    },
  );

  return (
    <MatchInputShell
      activeSetIndex={view.activeSetIndex}
      isRoomCompleted={initialRoomCompleted}
      nextSetIndex={nextSetIndex}
      onSelectSet={setSelection}
      onSwap={() => setSwapped((current) => !current)}
      readOnly={{
        activeSetIndex: projection.currentSetIndex,
        leftHandicap: left.handicap,
        leftName: left.name,
        rightHandicap: right.handicap,
        rightName: right.name,
        scoringRule,
        setCards: readOnlySetCards,
        sets: projection.validSets,
        showScoringRule: false,
        swapped,
      }}
      roomAccess={access}
      roomCode={roomCode}
      setCards={view.setRail.map((set) => ({
        hasResult: Boolean(set.winnerName),
        index: set.index,
        resultLabel: set.resultLabel,
      }))}
      status={{ error: view.hasSaveError, message: view.guidance }}
    >
      <WinnerOnlyEditableScoreboard
        disabled={view.interactionDisabled}
        left={left}
        onChooseWinner={chooseWinner}
        right={right}
      />
    </MatchInputShell>
  );
}

function WinnerOnlyEditableScoreboard({
  disabled,
  left,
  onChooseWinner,
  right,
}: {
  disabled: boolean;
  left: WinnerOnlyPlayerView;
  onChooseWinner: (winner: "A" | "B") => void;
  right: WinnerOnlyPlayerView;
}) {
  return (
    <section aria-label="세트 승자 선택" className="min-w-0">
      <MatchScoreGrid
        leftHeader={
          <ScoreboardPlayerHeader
            handicap={left.handicap}
            isServing={false}
            name={left.name}
          />
        }
        leftPoint={
          <WinnerSideButton
            disabled={disabled}
            onChooseWinner={onChooseWinner}
            player={left}
          />
        }
        leftSet={
          <ScoreboardSetScoreCard
            name={left.name}
            score={left.setsWon}
            variant="editable"
          />
        }
        rightSet={
          <ScoreboardSetScoreCard
            name={right.name}
            score={right.setsWon}
            variant="editable"
          />
        }
        rightPoint={
          <WinnerSideButton
            disabled={disabled}
            onChooseWinner={onChooseWinner}
            player={right}
          />
        }
        rightHeader={
          <ScoreboardPlayerHeader
            handicap={right.handicap}
            isServing={false}
            name={right.name}
          />
        }
      />
    </section>
  );
}

function WinnerSideButton({
  disabled,
  onChooseWinner,
  player,
}: {
  disabled: boolean;
  onChooseWinner: (winner: "A" | "B") => void;
  player: WinnerOnlyPlayerView;
}) {
  return (
    <div className="grid min-h-0 min-w-0">
      <button
        aria-label={player.accessibilityLabel}
        aria-pressed={player.selected}
        className={`${scoreboardPointCardClassName} h-20 w-full cursor-pointer border py-1 text-center outline-none transition-colors touch-manipulation hover:bg-muted active:bg-foreground/15 focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-wait ${
          player.selected
            ? "border-2 border-foreground shadow-xs"
            : "border-border shadow-xs"
        }`}
        disabled={disabled}
        onClick={() => onChooseWinner(player.winnerSide)}
        type="button"
      >
        <span className="font-mono text-2xl font-bold leading-none">
          {player.selected ? "승리" : "선택"}
        </span>
      </button>
    </div>
  );
}

function winnerOnlySets(sets: Array<DraftSetScore | SetScore>) {
  return sets.map((set) =>
    "winner" in set && set.winner ? { winner: set.winner } : {},
  );
}
