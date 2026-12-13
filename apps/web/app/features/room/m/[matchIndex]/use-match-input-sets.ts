import type { ScoringRule } from "@ttscore/domain/match/types";
import { useState } from "react";
import {
  clampActiveSetIndex,
  initialMatchInputState,
  type MatchSetsSource,
} from "./match-input-sets-model";

export function useMatchInputSets({
  isFinal,
  match,
  scoringRule,
}: {
  isFinal: boolean;
  match: MatchSetsSource;
  scoringRule: ScoringRule;
}) {
  const { sets, activeSetIndex: current } = initialMatchInputState(
    match,
    isFinal,
    scoringRule,
  );
  // 서버의 진행 위치와 기록자가 선택한 편집 위치는 다르다. 점수 echo로 편집 대상을 바꾸지 않는다.
  const [selection, setSelection] = useState<number | null>(null);
  const activeSetIndex = selection ?? current;
  function goToSet(index: number) {
    const selected = clampActiveSetIndex(index, scoringRule);
    setSelection(selected === current ? null : selected);
  }
  return {
    activeSetIndex,
    currentSet: sets[activeSetIndex] ?? {},
    goToSet,
    sets,
  };
}
