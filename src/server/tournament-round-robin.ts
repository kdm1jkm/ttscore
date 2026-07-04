import type { GeneratedMatch } from "./tournament-types.ts";

export function generateRoundRobin(memberIds: string[], variantIndex = 0) {
  if (memberIds.length < 2) {
    return [];
  }

  const players = rotateMembers(memberIds, variantIndex);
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
        matches.push({
          roundIndex: round + 1,
          sequenceIndex: matches.length + 1,
          playerAId: round % 2 === 0 ? left : right,
          playerBId: round % 2 === 0 ? right : left,
        });
      }
    }

    const fixed = players[0];
    const rotated = [fixed, players.at(-1) ?? "", ...players.slice(1, -1)];
    players.splice(0, players.length, ...rotated);
  }

  return matches;
}

export function generateRoundRobinVariants(memberIds: string[], limit = 6) {
  const variantCount = Math.min(Math.max(memberIds.length, 1), limit);

  return Array.from({ length: variantCount }, (_, index) => ({
    index,
    matches: generateRoundRobin(memberIds, index),
  }));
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
