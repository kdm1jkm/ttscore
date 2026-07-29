import { useState } from "react";
import { MatchScoreControlsAppearance } from "@/components/ui/app/r/[roomCode]/m/[matchIndex]/match-score-controls";
import { NumberKeypadDialog } from "@/components/ui/number-keypad-dialog";
import {
  appendOptionalScoreTextDigit,
  backspaceOptionalScoreText,
  defaultScoreText,
  optionalScoreTextValue,
} from "../../../../../components/ui/number-keypad-model.ts";
import { scoreControlDisplayValue } from "./match-display-side";

export function ScoreSide({
  label,
  score,
  onScoreChange,
  onMinus,
  onPlus,
  serving = false,
}: {
  label: string;
  score: number | undefined;
  onScoreChange: (score: number | undefined) => void;
  onMinus: () => void;
  onPlus: () => void;
  serving?: boolean;
}) {
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [draftScore, setDraftScore] = useState("");
  const displayScore = scoreControlDisplayValue(score);

  function openKeypad() {
    setDraftScore(score === undefined ? "" : defaultScoreText);
    setKeypadOpen(true);
  }

  function pushDigit(digit: string) {
    setDraftScore((current) => appendOptionalScoreTextDigit(current, digit));
  }

  function backspace() {
    setDraftScore(backspaceOptionalScoreText);
  }

  function clearDraft() {
    setDraftScore("");
  }

  function applyDraft() {
    onScoreChange(optionalScoreTextValue(draftScore));
    setKeypadOpen(false);
  }

  return (
    <MatchScoreControlsAppearance
      as="div"
      part={["scoreSide", serving ? "scoreSideServing" : "scoreSideIdle"]}
    >
      {serving ? (
        <MatchScoreControlsAppearance as="span" part="span1">
          현재 서브
        </MatchScoreControlsAppearance>
      ) : null}
      <MatchScoreControlsAppearance as="div" part="div1">
        <MatchScoreControlsAppearance as="strong" part="strong">
          {label}
        </MatchScoreControlsAppearance>
      </MatchScoreControlsAppearance>
      <MatchScoreControlsAppearance
        as="button"
        part="button"
        aria-label={`${label} 점수 수정, ${score === undefined ? "현재 입력 안 됨" : `현재 ${score}점`}`}
        onClick={openKeypad}
        type="button"
      >
        <MatchScoreControlsAppearance as="span" part="span2">
          {displayScore}
        </MatchScoreControlsAppearance>
        <MatchScoreControlsAppearance as="span" part="span3">
          점수 수정
        </MatchScoreControlsAppearance>
      </MatchScoreControlsAppearance>
      <ScoreStepButtons label={label} onMinus={onMinus} onPlus={onPlus} />
      {keypadOpen ? (
        <NumberKeypadDialog
          ariaLabel={`${label} 점수 입력`}
          displayLabel={label}
          displayValue={draftScore}
          onApply={applyDraft}
          onBackspace={backspace}
          onClear={clearDraft}
          onClose={() => setKeypadOpen(false)}
          onDigit={pushDigit}
        />
      ) : null}
    </MatchScoreControlsAppearance>
  );
}

function ScoreStepButton({
  label,
  sign,
  onClick,
}: {
  label: string;
  sign: "+" | "-";
  onClick: () => void;
}) {
  const action = sign === "+" ? "1점 추가" : "1점 빼기";

  return (
    <MatchScoreControlsAppearance
      as="button"
      aria-label={`${label} ${action}`}
      part={["stepButton", sign === "+" ? "stepButtonPlus" : "stepButtonMinus"]}
      onClick={onClick}
      type="button"
    >
      <MatchScoreControlsAppearance as="span" part="span4" aria-hidden="true">
        {sign}
      </MatchScoreControlsAppearance>
      <MatchScoreControlsAppearance as="span" part="span5">
        {action}
      </MatchScoreControlsAppearance>
    </MatchScoreControlsAppearance>
  );
}

function ScoreStepButtons({
  label,
  onMinus,
  onPlus,
}: {
  label: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <MatchScoreControlsAppearance as="div" part="div2">
      <ScoreStepButton label={label} sign="-" onClick={onMinus} />
      <ScoreStepButton label={label} sign="+" onClick={onPlus} />
    </MatchScoreControlsAppearance>
  );
}
