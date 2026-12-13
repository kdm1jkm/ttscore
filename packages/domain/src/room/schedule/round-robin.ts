import { optimizeRoundOrder } from "./round-robin-order.ts";
import type { GeneratedMatch, RoundRobinVariant } from "./types.ts";

export function generateRoundRobin(memberIds: string[], variantIndex = 0) {
  if (memberIds.length < 2) {
    return [];
  }

  const memberOrder = new Map(memberIds.map((id, index) => [id, index]));

  return optimizeRoundOrder(
    generateRoundRobinRounds(memberIds, memberOrder, variantIndex),
    memberOrder,
  );
}

function generateRoundRobinRounds(
  memberIds: string[],
  memberOrder: Map<string, number>,
  variantIndex = 0,
) {
  const players = [...memberIds];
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

export function roundRobinVariantCount(memberCount: number) {
  return roundRobinStepSizes(effectivePlayerCountForCount(memberCount)).length;
}

export function generateRoundRobinVariants(
  memberIds: string[],
  limit?: number,
): RoundRobinVariant[] {
  const stepCount = roundRobinVariantCount(memberIds.length);
  const variantCount =
    typeof limit === "number"
      ? Math.min(Math.max(limit, 0), stepCount)
      : stepCount;
  const seen = new Set<string>();
  const variants: RoundRobinVariant[] = [];

  for (let index = 0; index < variantCount; index += 1) {
    const matches = generateRoundRobin(memberIds, index);
    const key = generatedMatchOrderText(matches, "|");

    if (!seen.has(key)) {
      seen.add(key);
      variants.push({ index, matches });
    }
  }

  return variants;
}

export function generatedMatchOrderText(
  matches: GeneratedMatch[],
  separator = " ",
) {
  return matches
    .map((match) => `${match.playerAId}:${match.playerBId}`)
    .join(separator);
}

function effectivePlayerCountForCount(memberCount: number) {
  if (memberCount < 2) {
    return memberCount;
  }

  return memberCount % 2 === 0 ? memberCount : memberCount + 1;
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
