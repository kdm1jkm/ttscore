import type { GeneratedMatch, GroupAssignment } from "./tournament-types.ts";

export function generateGroups(memberIds: string[], groupCount: number) {
  const safeGroupCount = Math.max(1, Math.min(groupCount, memberIds.length));
  const labels = Array.from({ length: safeGroupCount }, (_, index) =>
    String.fromCharCode(65 + index),
  );

  return memberIds.map((memberId, index) => {
    const cycle = Math.floor(index / safeGroupCount);
    const offset = index % safeGroupCount;
    const groupIndex = cycle % 2 === 0 ? offset : safeGroupCount - offset - 1;

    return {
      memberId,
      groupLabel: labels[groupIndex] ?? "A",
      seed: cycle + 1,
    } satisfies GroupAssignment;
  });
}

export function generateRoundRobin(memberIds: string[]) {
  if (memberIds.length < 2) {
    return [];
  }

  const players = [...memberIds];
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
