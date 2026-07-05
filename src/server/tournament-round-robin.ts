import type { GeneratedMatch } from "./tournament-types.ts";

export function generateRoundRobin(memberIds: string[], variantIndex = 0) {
  if (memberIds.length < 2) {
    return [];
  }

  return optimizeRoundOrder(
    generateRoundRobinRounds(memberIds, variantIndex),
    new Map(memberIds.map((id, index) => [id, index])),
  );
}

function generateRoundRobinRounds(memberIds: string[], variantIndex = 0) {
  const players = [...memberIds];
  const memberOrder = new Map(memberIds.map((id, index) => [id, index]));
  if (players.length % 2 === 1) {
    players.push("__bye__");
  }

  const fixed = players[0] ?? "";
  const rotating = players.slice(1);
  const rotatingCount = rotating.length;
  const half = players.length / 2;
  const steps = roundRobinStepSizes(players.length);
  const step = steps[Math.max(0, Math.trunc(variantIndex))] ?? steps[0] ?? 1;
  const rounds: GeneratedMatch[][] = [];

  for (let round = 0; round < rotatingCount; round += 1) {
    const anchor = mod(round * step, rotatingCount);
    const roundPairs: Array<[string, string]> = [
      [fixed, rotating[anchor] ?? ""],
    ];

    for (let offset = 1; offset < half; offset += 1) {
      roundPairs.push([
        rotating[mod(anchor + offset * step, rotatingCount)] ?? "",
        rotating[mod(anchor - offset * step, rotatingCount)] ?? "",
      ]);
    }

    const matches: GeneratedMatch[] = [];

    for (const [left, right] of roundPairs) {
      if (left !== "__bye__" && right !== "__bye__") {
        const [playerAId, playerBId] = orderedPair(left, right, memberOrder);

        matches.push({
          roundIndex: round + 1,
          sequenceIndex: matches.length + 1,
          playerAId,
          playerBId,
        });
      }
    }

    rounds.push(matches);
  }

  return rounds;
}

export function generateRoundRobinVariants(
  memberIds: string[],
  limit?: number,
) {
  const stepCount = roundRobinStepSizes(effectivePlayerCount(memberIds)).length;
  const variantCount =
    typeof limit === "number"
      ? Math.min(Math.max(limit, 0), stepCount)
      : stepCount;
  const seen = new Set<string>();
  const variants: Array<{ index: number; matches: GeneratedMatch[] }> = [];

  for (let index = 0; index < variantCount; index += 1) {
    const matches = generateRoundRobin(memberIds, index);
    const key = matches
      .map((match) => `${match.playerAId}:${match.playerBId}`)
      .join("|");

    if (!seen.has(key)) {
      seen.add(key);
      variants.push({ index, matches });
    }
  }

  return variants;
}

function effectivePlayerCount(memberIds: string[]) {
  if (memberIds.length < 2) {
    return memberIds.length;
  }

  return memberIds.length % 2 === 0 ? memberIds.length : memberIds.length + 1;
}

type ScheduleState = {
  cost: number;
  lastPlayedAt: Map<string, number>;
  order: GeneratedMatch[];
  previousMatch?: GeneratedMatch;
  remaining: GeneratedMatch[];
};

function optimizeRoundOrder(
  rounds: GeneratedMatch[][],
  memberOrder: Map<string, number>,
) {
  const lastPlayedAt = new Map<string, number>();
  const optimized: GeneratedMatch[] = [];
  let previousMatch: GeneratedMatch | undefined;
  const idealGap = Math.max(1, ...rounds.map((round) => round.length));

  for (const round of rounds) {
    const orderedRound = optimizeSingleRound({
      idealGap,
      lastPlayedAt,
      memberOrder,
      nextSequenceIndex: optimized.length + 1,
      previousMatch,
      round,
    });

    for (const match of orderedRound) {
      const sequenceIndex = optimized.length + 1;
      const sequencedMatch = { ...match, sequenceIndex };

      optimized.push(sequencedMatch);
      lastPlayedAt.set(match.playerAId, sequenceIndex);
      lastPlayedAt.set(match.playerBId, sequenceIndex);
      previousMatch = sequencedMatch;
    }
  }

  return optimized;
}

function optimizeSingleRound({
  idealGap,
  lastPlayedAt,
  memberOrder,
  nextSequenceIndex,
  previousMatch,
  round,
}: {
  idealGap: number;
  lastPlayedAt: Map<string, number>;
  memberOrder: Map<string, number>;
  nextSequenceIndex: number;
  previousMatch?: GeneratedMatch;
  round: GeneratedMatch[];
}) {
  const beamWidth = 48;
  let beam: ScheduleState[] = [
    {
      cost: 0,
      lastPlayedAt: new Map(lastPlayedAt),
      order: [],
      previousMatch,
      remaining: round,
    },
  ];

  for (let depth = 0; depth < round.length; depth += 1) {
    const nextBeam: ScheduleState[] = [];

    for (const state of beam) {
      const sequenceIndex = nextSequenceIndex + state.order.length;

      for (const match of state.remaining) {
        const cost =
          state.cost +
          scheduleStepCost({
            idealGap,
            lastPlayedAt: state.lastPlayedAt,
            match,
            previousMatch: state.previousMatch,
            sequenceIndex,
          });
        const nextLastPlayedAt = new Map(state.lastPlayedAt);

        nextLastPlayedAt.set(match.playerAId, sequenceIndex);
        nextLastPlayedAt.set(match.playerBId, sequenceIndex);
        nextBeam.push({
          cost,
          lastPlayedAt: nextLastPlayedAt,
          order: [...state.order, match],
          previousMatch: match,
          remaining: state.remaining.filter((item) => item !== match),
        });
      }
    }

    beam = nextBeam
      .sort(
        (left, right) =>
          left.cost - right.cost || tieBreak(left, right, memberOrder),
      )
      .slice(0, beamWidth);
  }

  return beam[0]?.order ?? round;
}

function scheduleStepCost({
  idealGap,
  lastPlayedAt,
  match,
  previousMatch,
  sequenceIndex,
}: {
  idealGap: number;
  lastPlayedAt: Map<string, number>;
  match: GeneratedMatch;
  previousMatch?: GeneratedMatch;
  sequenceIndex: number;
}) {
  let cost = sharesPlayer(previousMatch, match) ? 100_000 : 0;

  for (const playerId of [match.playerAId, match.playerBId]) {
    const lastSequenceIndex = lastPlayedAt.get(playerId);

    if (lastSequenceIndex) {
      const gap = sequenceIndex - lastSequenceIndex;
      const distanceFromIdeal = Math.abs(idealGap - gap);

      cost += distanceFromIdeal * distanceFromIdeal;
      if (gap < idealGap) {
        cost += (idealGap - gap) * 1_000;
      }
    }
  }

  return cost;
}

function sharesPlayer(left: GeneratedMatch | undefined, right: GeneratedMatch) {
  if (!left) {
    return false;
  }

  return (
    left.playerAId === right.playerAId ||
    left.playerAId === right.playerBId ||
    left.playerBId === right.playerAId ||
    left.playerBId === right.playerBId
  );
}

function tieBreak(
  left: ScheduleState,
  right: ScheduleState,
  memberOrder: Map<string, number>,
) {
  return orderKey(left.order, memberOrder).localeCompare(
    orderKey(right.order, memberOrder),
  );
}

function orderKey(matches: GeneratedMatch[], memberOrder: Map<string, number>) {
  return matches
    .map(
      (match) =>
        `${match.roundIndex}:${memberIndex(match.playerAId, memberOrder)}:${memberIndex(match.playerBId, memberOrder)}`,
    )
    .join("|");
}

function memberIndex(memberId: string, memberOrder: Map<string, number>) {
  return String(memberOrder.get(memberId) ?? Number.MAX_SAFE_INTEGER).padStart(
    6,
    "0",
  );
}

function roundRobinStepSizes(playerCount: number) {
  const rotatingCount = Math.max(playerCount - 1, 1);
  const maxStep = Math.floor(rotatingCount / 2);
  const steps: number[] = [];

  for (let step = 1; step <= maxStep; step += 1) {
    if (greatestCommonDivisor(step, rotatingCount) === 1) {
      steps.push(step);
    }
  }

  return steps.length > 0 ? steps : [1];
}

function greatestCommonDivisor(left: number, right: number): number {
  let a = Math.abs(left);
  let b = Math.abs(right);

  while (b !== 0) {
    const next = a % b;
    a = b;
    b = next;
  }

  return a;
}

function mod(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

function orderedPair(
  left: string,
  right: string,
  memberOrder: Map<string, number>,
) {
  const leftIndex = memberOrder.get(left) ?? Number.MAX_SAFE_INTEGER;
  const rightIndex = memberOrder.get(right) ?? Number.MAX_SAFE_INTEGER;

  return leftIndex < rightIndex ? [left, right] : [right, left];
}
