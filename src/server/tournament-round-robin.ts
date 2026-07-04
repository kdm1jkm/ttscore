import type { GeneratedMatch } from "./tournament-types.ts";

export function generateRoundRobin(memberIds: string[], variantIndex = 0) {
  if (memberIds.length < 2) {
    return [];
  }

  const players = rotateMembers(memberIds, variantIndex);
  const memberOrder = new Map(memberIds.map((id, index) => [id, index]));
  if (players.length % 2 === 1) {
    players.push("__bye__");
  }

  const rounds = players.length - 1;
  const half = players.length / 2;
  const matches: GeneratedMatch[] = [];

  for (let round = 0; round < rounds; round += 1) {
    for (let slot = 0; slot < half; slot += 1) {
      const left = players[slot];
      const right = players[players.length - 1 - slot];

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

    const fixed = players[0];
    const rotated = [fixed, players.at(-1) ?? "", ...players.slice(1, -1)];
    players.splice(0, players.length, ...rotated);
  }

  return matches;
}

export function generateRoundRobinVariants(memberIds: string[], limit = 2) {
  const variantCount = Math.min(Math.max(memberIds.length, 1), limit);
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

function orderedPair(
  left: string,
  right: string,
  memberOrder: Map<string, number>,
) {
  const leftIndex = memberOrder.get(left) ?? Number.MAX_SAFE_INTEGER;
  const rightIndex = memberOrder.get(right) ?? Number.MAX_SAFE_INTEGER;

  return leftIndex < rightIndex ? [left, right] : [right, left];
}

function rotateMembers(memberIds: string[], variantIndex: number) {
  if (memberIds.length === 0) {
    return [];
  }

  const start =
    ((Math.trunc(variantIndex) % memberIds.length) + memberIds.length) %
    memberIds.length;

  return [...memberIds.slice(start), ...memberIds.slice(0, start)];
}
