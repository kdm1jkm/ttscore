import type { ScoringRule } from "@ttscore/domain/match/types";
import type { DisplaySide } from "./match-display-side";
import { ScoreSide } from "./match-score-controls";
import {
  MatchScoreGrid,
  ScoreboardMatchMeta,
  ScoreboardPlayerHeader,
  ScoreboardSetScoreCard,
} from "./match-scoreboard-surface";

export function MatchEditableScoreboard({
  activeSetIndex,
  leftName,
  leftScore,
  leftSetScore,
  onScoreChange,
  onStep,
  rightName,
  rightScore,
  rightSetScore,
  scoringRule,
  servingSide,
}: {
  activeSetIndex: number;
  leftName: string;
  leftScore: number | undefined;
  leftSetScore: number;
  onScoreChange: (side: DisplaySide, score: number | undefined) => void;
  onStep: (side: DisplaySide, delta: -1 | 1) => void;
  rightName: string;
  rightScore: number | undefined;
  rightSetScore: number;
  scoringRule: ScoringRule;
  servingSide?: DisplaySide;
}) {
  return (
    <section
      aria-label="상세 점수 입력"
      className="grid min-h-0 gap-2 overflow-y-auto [grid-template-rows:minmax(max-content,1fr)_auto] sm:gap-3"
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
            label={leftName}
            onMinus={() => onStep("left", -1)}
            onPlus={() => onStep("left", 1)}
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
            label={rightName}
            onMinus={() => onStep("right", -1)}
            onPlus={() => onStep("right", 1)}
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
      <div className="border-t border-border">
        <ScoreboardMatchMeta
          activeSetIndex={activeSetIndex}
          scoringRule={scoringRule}
        />
      </div>
    </section>
  );
}
