import { MatchReadOnlyScreenAppearance } from "@/components/ui/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen";
import type { ScoringRule } from "../../../../../domain/match/types.ts";
import type { DraftSetScore } from "../../../../../domain/room/scoring.ts";
import type { DisplaySide } from "./match-display-side";
import { MatchScoreboardToolbar } from "./match-input-layout";
import { type ReadOnlyScore, setWinsForDisplay } from "./match-read-only-model";

type SetCard = {
  index: number;
  leftScore?: number;
  rightScore?: number;
};

export function MatchReadOnlyScreen({
  activeSetIndex,
  fullscreenAvailable = false,
  isFullscreen = false,
  leftName,
  onBack,
  onReturnToInput,
  onToggleFullscreen = () => undefined,
  rightName,
  scoreboardScore,
  scoringRule,
  sets,
  setCards,
  servingSide,
  swapped,
}: {
  activeSetIndex: number;
  fullscreenAvailable?: boolean;
  isFullscreen?: boolean;
  leftName: string;
  onBack?: () => void;
  onReturnToInput?: () => void | Promise<void>;
  onToggleFullscreen?: () => void;
  rightName: string;
  scoreboardScore?: ReadOnlyScore;
  scoringRule?: ScoringRule;
  sets: DraftSetScore[];
  setCards: SetCard[];
  servingSide?: DisplaySide;
  swapped: boolean;
}) {
  return (
    <MatchReadOnlyScreenAppearance as="main" part="main">
      <MatchReadOnlyScreenAppearance as="div" part="div1">
        <MatchScoreboardToolbar
          fullscreenAvailable={fullscreenAvailable}
          isFullscreen={isFullscreen}
          onBack={onBack}
          onReturnToInput={onReturnToInput}
          onToggleFullscreen={onToggleFullscreen}
        />

        <ReadOnlyMatchResult
          activeSetIndex={activeSetIndex}
          leftName={leftName}
          rightName={rightName}
          scoreboardScore={scoreboardScore}
          scoringRule={scoringRule}
          setCards={setCards}
          sets={sets}
          servingSide={servingSide}
          swapped={swapped}
        />
      </MatchReadOnlyScreenAppearance>
    </MatchReadOnlyScreenAppearance>
  );
}

function ReadOnlyMatchResult({
  activeSetIndex,
  leftName,
  rightName,
  scoreboardScore,
  scoringRule,
  setCards,
  sets,
  servingSide,
  swapped,
}: {
  activeSetIndex: number;
  leftName: string;
  rightName: string;
  scoreboardScore?: ReadOnlyScore;
  scoringRule?: ScoringRule;
  setCards: SetCard[];
  sets: DraftSetScore[];
  servingSide?: DisplaySide;
  swapped: boolean;
}) {
  const setScore = setWinsForDisplay(sets, scoringRule, swapped);
  const mainScore = scoreboardScore ?? setScore;
  const scoreKind = scoreboardScore ? "포인트" : "경기 점수";

  return (
    <MatchReadOnlyScreenAppearance
      as="section"
      part="section"
      aria-label={`${leftName} ${mainScore.left}, ${rightName} ${mainScore.right}`}
    >
      <MatchReadOnlyScreenAppearance as="div" part="div2">
        <MatchReadOnlyScreenAppearance as="div" part="div3">
          <MatchReadOnlyScreenAppearance as="div" part="div4">
            <ScoreboardPlayerHeader
              isServing={servingSide === "left"}
              name={leftName}
            />
            <ScoreboardPlayerHeader
              isServing={servingSide === "right"}
              name={rightName}
            />
          </MatchReadOnlyScreenAppearance>

          <MatchReadOnlyScreenAppearance as="div" part="div5">
            <PointScoreCard
              kind={scoreKind}
              name={leftName}
              score={mainScore.left}
            />
            <SetScoreCard name={leftName} score={setScore.left} />
            <SetScoreCard name={rightName} score={setScore.right} />
            <PointScoreCard
              kind={scoreKind}
              name={rightName}
              score={mainScore.right}
            />
          </MatchReadOnlyScreenAppearance>
        </MatchReadOnlyScreenAppearance>

        <MatchReadOnlyScreenAppearance as="div" part="div6">
          <ScoreboardMatchMeta
            activeSetIndex={activeSetIndex}
            scoringRule={scoringRule}
          />
          <ScoreboardSetSummary
            activeSetIndex={activeSetIndex}
            setCards={setCards}
          />
        </MatchReadOnlyScreenAppearance>
      </MatchReadOnlyScreenAppearance>
    </MatchReadOnlyScreenAppearance>
  );
}

function ScoreboardPlayerHeader({
  isServing,
  name,
}: {
  isServing: boolean;
  name: string;
}) {
  return (
    <MatchReadOnlyScreenAppearance as="div" part="div7">
      {isServing ? (
        <MatchReadOnlyScreenAppearance as="span" part="span1">
          <MatchReadOnlyScreenAppearance
            as="span"
            part="span2"
            aria-hidden="true"
          />
          현재 서브
        </MatchReadOnlyScreenAppearance>
      ) : null}
      <MatchReadOnlyScreenAppearance as="strong" part="strong1">
        {name}
      </MatchReadOnlyScreenAppearance>
    </MatchReadOnlyScreenAppearance>
  );
}

function PointScoreCard({
  kind,
  name,
  score,
}: {
  kind: "포인트" | "경기 점수";
  name: string;
  score: number;
}) {
  return (
    <MatchReadOnlyScreenAppearance as="div" part="div8">
      <MatchReadOnlyScreenAppearance as="span" part="span3">
        {name} {kind} {score}
      </MatchReadOnlyScreenAppearance>
      <MatchReadOnlyScreenAppearance as="span" part="span4" aria-hidden="true">
        {score}
      </MatchReadOnlyScreenAppearance>
    </MatchReadOnlyScreenAppearance>
  );
}

function SetScoreCard({ name, score }: { name: string; score: number }) {
  return (
    <MatchReadOnlyScreenAppearance as="div" part="div9">
      <MatchReadOnlyScreenAppearance as="span" part="span5">
        {name} 세트 {score}
      </MatchReadOnlyScreenAppearance>
      <MatchReadOnlyScreenAppearance as="span" part="span6" aria-hidden="true">
        {score}
      </MatchReadOnlyScreenAppearance>
    </MatchReadOnlyScreenAppearance>
  );
}

function ScoreboardMatchMeta({
  activeSetIndex,
  scoringRule,
}: {
  activeSetIndex: number;
  scoringRule?: ScoringRule;
}) {
  return (
    <MatchReadOnlyScreenAppearance as="div" part="div10">
      <MatchReadOnlyScreenAppearance as="strong" part="strong2">
        {activeSetIndex + 1}세트
      </MatchReadOnlyScreenAppearance>
      {scoringRule ? (
        <>
          <span aria-hidden="true">·</span>
          <span>
            {scoringRule.targetPoints}점 · {scoringRule.winBy}점 차
          </span>
        </>
      ) : null}
    </MatchReadOnlyScreenAppearance>
  );
}

function ScoreboardSetSummary({
  activeSetIndex,
  setCards,
}: {
  activeSetIndex: number;
  setCards: SetCard[];
}) {
  return (
    <MatchReadOnlyScreenAppearance as="ol" part="ol" aria-label="세트별 점수">
      {setCards.map((set) => (
        <MatchReadOnlyScreenAppearance
          as="li"
          part={[
            "setItem",
            set.index === activeSetIndex ? "setItemActive" : "setItemIdle",
          ]}
          key={set.index}
        >
          <MatchReadOnlyScreenAppearance as="span" part="span7">
            S{set.index + 1}
          </MatchReadOnlyScreenAppearance>
          <span>
            {set.leftScore ?? "-"}:{set.rightScore ?? "-"}
          </span>
        </MatchReadOnlyScreenAppearance>
      ))}
    </MatchReadOnlyScreenAppearance>
  );
}
