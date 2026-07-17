export type ServeSide = "A" | "B";

export function oppositeServeSide(side: ServeSide): ServeSide {
  return side === "A" ? "B" : "A";
}

export function currentServer({
  initialServer,
  playerAScore,
  playerBScore,
  targetPoints,
}: {
  initialServer: ServeSide;
  playerAScore: number;
  playerBScore: number;
  targetPoints: number;
}): ServeSide {
  const deuceScore = targetPoints - 1;
  const totalScore = playerAScore + playerBScore;
  const serviceChanges =
    playerAScore >= deuceScore && playerBScore >= deuceScore
      ? deuceScore + (totalScore - deuceScore * 2)
      : Math.floor(totalScore / 2);

  return serviceChanges % 2 === 0
    ? initialServer
    : oppositeServeSide(initialServer);
}

export function isServeSide(value: unknown): value is ServeSide {
  return value === "A" || value === "B";
}
