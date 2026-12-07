import type { DisplaySide } from "./match-display-side";
import { ScoreSide } from "./match-score-controls";
import {
  MatchScoreGrid,
  ScoreboardPlayerHeader,
  ScoreboardSetScoreCard,
} from "./match-scoreboard-surface";

export function MatchEditableScoreboard({
  invalid,
  leftName,
  leftScore,
  leftSetScore,
  onScoreChange,
  rightName,
  rightScore,
  rightSetScore,
  servingSide,
}: {
  /** 현재 세트 점수가 규칙에 맞지 않으면 점수 칸을 오류로 표시한다. */
  invalid: boolean;
  leftName: string;
  leftScore: number | undefined;
  leftSetScore: number;
  onScoreChange: (side: DisplaySide, score: number | undefined) => void;
  rightName: string;
  rightScore: number | undefined;
  rightSetScore: number;
  servingSide?: DisplaySide;
}) {
  return (
    <section
      aria-label="상세 점수 입력"
      className="min-w-0 phone-landscape:h-full"
    >
      <MatchScoreGrid
        leftHeader={
          <ScoreboardPlayerHeader
            isServing={servingSide === "left"}
            name={leftName}
          />
        }
        leftPoint={
          <ScoreSide
            invalid={invalid}
            label={leftName}
            onScoreChange={(score) => onScoreChange("left", score)}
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
            onScoreChange={(score) => onScoreChange("right", score)}
            score={rightScore}
          />
        }
        rightHeader={
          <ScoreboardPlayerHeader
            isServing={servingSide === "right"}
            name={rightName}
          />
        }
      />
    </section>
  );
}
