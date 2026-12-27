import type { ScoringRule } from "@ttscore/domain/match/types";
import type { DraftSetScore } from "@ttscore/domain/room/scoring";
import type { DisplaySide } from "./match-display-side";
import { MatchScoreboardToolbar } from "./match-input-layout";
import { type ReadOnlyScore, setWinsForDisplay } from "./match-read-only-model";
import {
  MatchScoreGrid,
  ReadOnlyPointScoreCard,
  ScoreboardMatchMeta,
  ScoreboardPlayerHeader,
  type ScoreboardSetCard,
  ScoreboardSetScoreCard,
  ScoreboardSetSummary,
} from "./match-scoreboard-surface";

export type MatchReadOnlyScreenProps = {
  activeSetIndex: number;
  fullscreenAvailable?: boolean;
  isFullscreen?: boolean;
  leftHandicap?: number;
  leftName: string;
  onBack?: () => void;
  onReturnToInput?: () => void | Promise<void>;
  onToggleFullscreen?: () => void;
  rightHandicap?: number;
  rightName: string;
  scoreboardScore?: ReadOnlyScore;
  scoringRule: ScoringRule;
  sets: DraftSetScore[];
  setCards: ScoreboardSetCard[];
  servingSide?: DisplaySide;
  showScoringRule?: boolean;
  swapped: boolean;
};

export function MatchReadOnlyScreen({
  activeSetIndex,
  fullscreenAvailable = false,
  isFullscreen = false,
  leftHandicap,
  leftName,
  onBack,
  onReturnToInput,
  onToggleFullscreen = () => undefined,
  rightHandicap,
  rightName,
  scoreboardScore,
  scoringRule,
  sets,
  setCards,
  servingSide,
  showScoringRule = true,
  swapped,
}: MatchReadOnlyScreenProps) {
  return (
    <main className="fixed inset-0 min-w-0 overflow-hidden bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] [padding-top:max(.5rem,env(safe-area-inset-top))] sm:p-3">
      <div className="grid h-full min-h-0 min-w-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)] [@media(max-height:520px)]:gap-2">
        <MatchScoreboardToolbar
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          onBack={onBack}
          onReturnToInput={onReturnToInput}
          onToggleFullscreen={onToggleFullscreen}
        />

        <ReadOnlyMatchResult
          activeSetIndex={activeSetIndex}
          leftHandicap={leftHandicap}
          leftName={leftName}
          rightHandicap={rightHandicap}
          rightName={rightName}
          scoreboardScore={scoreboardScore}
          scoringRule={scoringRule}
          setCards={setCards}
          sets={sets}
          servingSide={servingSide}
          showScoringRule={showScoringRule}
          swapped={swapped}
        />
      </div>
    </main>
  );
}

function ReadOnlyMatchResult({
  activeSetIndex,
  leftHandicap,
  leftName,
  rightHandicap,
  rightName,
  scoreboardScore,
  scoringRule,
  setCards,
  sets,
  servingSide,
  showScoringRule,
  swapped,
}: {
  activeSetIndex: number;
  leftHandicap?: number;
  leftName: string;
  rightHandicap?: number;
  rightName: string;
  scoreboardScore?: ReadOnlyScore;
  scoringRule: ScoringRule;
  setCards: ScoreboardSetCard[];
  sets: DraftSetScore[];
  servingSide?: DisplaySide;
  showScoringRule: boolean;
  swapped: boolean;
}) {
  const setScore = setWinsForDisplay(sets, scoringRule, swapped);
  const mainScore = scoreboardScore ?? setScore;
  const scoreKind = scoreboardScore ? "포인트" : "경기 점수";

  return (
    <section
      aria-label={`${leftName} ${mainScore.left}, ${rightName} ${mainScore.right}`}
      className="grid h-full min-h-0 min-w-0 place-items-center [container-type:size]"
    >
      <div className="grid aspect-[3/2] w-[min(100%,150cqh,72rem)] min-w-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-xl border border-border shadow-xs">
        <div className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)] gap-2 p-2 sm:gap-3 sm:p-3 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:p-2">
          <MatchScoreGrid
            leftHeader={
              <ScoreboardPlayerHeader
                handicap={leftHandicap}
                isServing={servingSide === "left"}
                name={leftName}
              />
            }
            leftPoint={
              <ReadOnlyPointScoreCard
                kind={scoreKind}
                name={leftName}
                score={mainScore.left}
              />
            }
            leftSet={
              scoreboardScore ? (
                <ScoreboardSetScoreCard name={leftName} score={setScore.left} />
              ) : undefined
            }
            rightSet={
              scoreboardScore ? (
                <ScoreboardSetScoreCard
                  name={rightName}
                  score={setScore.right}
                />
              ) : undefined
            }
            rightPoint={
              <ReadOnlyPointScoreCard
                kind={scoreKind}
                name={rightName}
                score={mainScore.right}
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
        </div>

        <div className="grid min-w-0 gap-2 border-t border-border p-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-3 sm:p-3 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:py-2">
          <ScoreboardMatchMeta
            activeSetIndex={activeSetIndex}
            scoringRule={showScoringRule ? scoringRule : undefined}
          />
          <ScoreboardSetSummary
            activeSetIndex={activeSetIndex}
            setCards={setCards}
          />
        </div>
      </div>
    </section>
  );
}
