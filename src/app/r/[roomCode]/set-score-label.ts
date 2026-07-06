export function scorePairLabel({
  leftScore,
  rightScore,
  separator,
}: {
  leftScore?: number;
  rightScore?: number;
  separator: "-" | ":";
}) {
  return hasScorePair({ leftScore, rightScore })
    ? `${leftScore}${separator}${rightScore}`
    : `-${separator}-`;
}

export function hasScorePair({
  leftScore,
  rightScore,
}: {
  leftScore?: number;
  rightScore?: number;
}) {
  return typeof leftScore === "number" && typeof rightScore === "number";
}

export function setScoreDisplay({
  leftScore,
  rightScore,
  separator,
}: {
  leftScore?: number;
  rightScore?: number;
  separator: "-" | ":";
}) {
  const hasScore = hasScorePair({ leftScore, rightScore });

  return {
    hasScore,
    label: scorePairLabel({ leftScore, rightScore, separator }),
  };
}
