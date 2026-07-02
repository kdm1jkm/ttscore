export type MatchFormat = "FT2" | "FT3";
export type MatchStatus = "scheduled" | "in_progress" | "completed";
export type ResultPolicy = "latest" | "confirm" | "admin";

export type SetScore = {
  playerAScore: number;
  playerBScore: number;
};

export type GeneratedMatch = {
  roundIndex: number;
  sequenceIndex: number;
  playerAId: string;
  playerBId: string;
};

export type StandingInput = {
  playerAId: string;
  playerBId: string;
  winnerId: string | null;
  sets: SetScore[];
};

export type Standing = {
  memberId: string;
  played: number;
  wins: number;
  losses: number;
  setDiff: number;
  pointDiff: number;
};

export function winsRequired(format: MatchFormat) {
  return format === "FT3" ? 3 : 2;
}

export function countSets(sets: SetScore[]) {
  return sets.reduce(
    (acc, set) => {
      if (set.playerAScore > set.playerBScore) {
        acc.playerASets += 1;
      } else if (set.playerBScore > set.playerAScore) {
        acc.playerBSets += 1;
      }

      return acc;
    },
    { playerASets: 0, playerBSets: 0 },
  );
}

export function validateResult(format: MatchFormat, sets: SetScore[]) {
  const target = winsRequired(format);
  const counted = countSets(sets);
  const winnerSets = Math.max(counted.playerASets, counted.playerBSets);
  const loserSets = Math.min(counted.playerASets, counted.playerBSets);

  if (sets.length === 0) {
    return { ok: false, message: "At least one set score is required." };
  }

  if (sets.some((set) => set.playerAScore === set.playerBScore)) {
    return { ok: false, message: "A set cannot end in a tie." };
  }

  if (winnerSets !== target || loserSets >= target) {
    return {
      ok: false,
      message: `Match must finish when a player wins ${target} sets.`,
    };
  }

  return { ok: true, message: "" };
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

export function calculateStandings(
  memberIds: string[],
  inputs: StandingInput[],
) {
  const standings = new Map<string, Standing>();

  for (const memberId of memberIds) {
    standings.set(memberId, {
      memberId,
      played: 0,
      wins: 0,
      losses: 0,
      setDiff: 0,
      pointDiff: 0,
    });
  }

  for (const input of inputs) {
    if (!input.winnerId) {
      continue;
    }

    const playerA = standings.get(input.playerAId);
    const playerB = standings.get(input.playerBId);

    if (!playerA || !playerB) {
      continue;
    }

    const setCounts = countSets(input.sets);
    const pointDiff = input.sets.reduce(
      (sum, set) => sum + set.playerAScore - set.playerBScore,
      0,
    );

    playerA.played += 1;
    playerB.played += 1;
    playerA.setDiff += setCounts.playerASets - setCounts.playerBSets;
    playerB.setDiff += setCounts.playerBSets - setCounts.playerASets;
    playerA.pointDiff += pointDiff;
    playerB.pointDiff -= pointDiff;

    if (input.winnerId === input.playerAId) {
      playerA.wins += 1;
      playerB.losses += 1;
    } else {
      playerB.wins += 1;
      playerA.losses += 1;
    }
  }

  return [...standings.values()].sort(
    (a, b) =>
      b.wins - a.wins ||
      b.setDiff - a.setDiff ||
      b.pointDiff - a.pointDiff ||
      a.memberId.localeCompare(b.memberId),
  );
}

export function assignTables<
  T extends { status: MatchStatus; tableNumber: string | null },
>(matches: T[], tableNumbers: string[]) {
  const busyTables = new Set(
    matches
      .filter((match) => match.status === "in_progress" && match.tableNumber)
      .map((match) => match.tableNumber as string),
  );
  const freeTables = tableNumbers.filter((table) => !busyTables.has(table));

  return matches
    .filter((match) => match.status === "scheduled")
    .slice(0, freeTables.length)
    .map((match, index) => ({
      match,
      tableNumber: freeTables[index],
    }));
}
