import type { DisplaySide } from "./match-display-side";
import { ScoreSide } from "./match-score-controls";
import {
  MatchScoreGrid,
  ScoreboardPlayerHeader,
  ScoreboardSetScoreCard,
} from "./match-scoreboard-surface";

export function MatchEditableScoreboard({
  invalid,
  leftHandicap,
  leftName,
  leftScore,
  leftSetScore,
  onIncrement,
  rightHandicap,
  rightName,
  rightScore,
  rightSetScore,
  servingSide,
}: {
  /** 현재 세트 점수가 규칙에 맞지 않으면 점수 칸을 오류로 표시한다. */
  invalid: boolean;
  leftHandicap?: number;
  leftName: string;
  leftScore: number | undefined;
  leftSetScore: number;
  onIncrement: (side: DisplaySide) => void;
  rightHandicap?: number;
  rightName: string;
  rightScore: number | undefined;
  rightSetScore: number;
  servingSide?: DisplaySide;
}) {
  return (
    <section aria-label="상세 점수 입력" className="min-w-0">
      <MatchScoreGrid
        leftHeader={
          <ScoreboardPlayerHeader
            handicap={leftHandicap}
            isServing={servingSide === "left"}
            name={leftName}
          />
        }
        leftPoint={
          <ScoreSide
            invalid={invalid}
            label={leftName}
            onIncrement={() => onIncrement("left")}
            score={leftScore}
          />
        }
        leftSet={
          <ScoreboardSetScoreCard
            name={leftName}
            score={leftSetScore}
            variant="editable"
          />
        }
        rightSet={
          <ScoreboardSetScoreCard
            name={rightName}
            score={rightSetScore}
            variant="editable"
          />
        }
        rightPoint={
          <ScoreSide
            invalid={invalid}
            label={rightName}
            onIncrement={() => onIncrement("right")}
            score={rightScore}
          />
        }
        rightHeader={
          <ScoreboardPlayerHeader
            handicap={rightHandicap}
            isServing={servingSide === "right"}
            name={rightName}
          />
        }
      />
    </section>
  );
}
