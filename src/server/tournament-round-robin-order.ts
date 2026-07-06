import type { GeneratedMatch } from "./tournament-types.ts";

type ScheduleState = {
  cost: number;
  lastPlayedAt: Map<string, number>;
  order: GeneratedMatch[];
  previousMatch?: GeneratedMatch;
  remaining: GeneratedMatch[];
};

const scheduleBeamWidth = 48;

export function optimizeRoundOrder(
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
      .slice(0, scheduleBeamWidth);
  }

  return beam[0]?.order ?? round;
}

export function scheduleStepCost({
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
