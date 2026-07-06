type ScorePair = {
  leftScore?: number;
  rightScore?: number;
};

type ScorePairFormat = ScorePair & {
  separator: "-" | ":";
};

export function scorePairLabel({
  leftScore,
  rightScore,
  separator,
}: ScorePairFormat) {
  return hasScorePair({ leftScore, rightScore })
    ? `${leftScore}${separator}${rightScore}`
    : `-${separator}-`;
}

export function hasScorePair({ leftScore, rightScore }: ScorePair) {
  return typeof leftScore === "number" && typeof rightScore === "number";
}

export function setScoreDisplay({
  leftScore,
  rightScore,
  separator,
}: ScorePairFormat) {
  const hasScore = hasScorePair({ leftScore, rightScore });

  return {
    hasScore,
    label: scorePairLabel({ leftScore, rightScore, separator }),
  };
}
