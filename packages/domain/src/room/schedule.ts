export type SingleEliminationMatchStatus =
  | "pending"
  | "scheduled"
  | "bye"
  | "completed"
  | "empty";

export type SingleEliminationMatch = {
  key: string;
  roundIndex: number;
  sequenceIndex: number;
  playerAId: string | null;
  playerBId: string | null;
  status: SingleEliminationMatchStatus;
  winnerId: string | null;
  loserId: string | null;
};

export type SingleEliminationBracket = {
  slotCount: number;
  participantIds: string[];
  matches: SingleEliminationMatch[];
};

const maximumBracketSlots = 512;

export function nextSingleEliminationSlotCount(participantCount: number) {
  if (!Number.isInteger(participantCount) || participantCount < 2) {
    throw new Error("토너먼트 참가자는 2명 이상이어야 합니다.");
  }
  let slots = 1;
  while (slots < participantCount) slots *= 2;
  if (slots > maximumBracketSlots) {
    throw new Error("토너먼트 참가자는 512명 이하여야 합니다.");
  }
  return slots;
}

export function singleEliminationRoundCount(slotCount: number) {
  assertSlotCount(slotCount);
  return Math.log2(slotCount);
}

export function singleEliminationMatchCount(slotCount: number) {
  assertSlotCount(slotCount);
  return slotCount - 1;
}

export function createSingleEliminationBracket(
  participantIds: readonly string[],
  requestedSlotCount?: number,
): SingleEliminationBracket {
  const ids = [...participantIds];
  assertParticipantIds(ids);
  const slotCount =
    requestedSlotCount ?? nextSingleEliminationSlotCount(ids.length);
  assertSlotCount(slotCount);
  if (ids.length > slotCount) {
    throw new Error("토너먼트 슬롯보다 참가자가 많습니다.");
  }

  const matches: SingleEliminationMatch[] = [];
  const roundCount = Math.log2(slotCount);
  const slots = [
    ...ids,
    ...Array<string | null>(slotCount - ids.length).fill(null),
  ];

  for (let roundIndex = 1; roundIndex <= roundCount; roundIndex += 1) {
    const matchCount = slotCount / 2 ** roundIndex;
    for (
      let sequenceIndex = 1;
      sequenceIndex <= matchCount;
      sequenceIndex += 1
    ) {
      const key = matchKey(roundIndex, sequenceIndex);
      const firstRound = roundIndex === 1;
      const playerAId = firstRound
        ? (slots[(sequenceIndex - 1) * 2] ?? null)
        : null;
      const playerBId = firstRound
        ? (slots[(sequenceIndex - 1) * 2 + 1] ?? null)
        : null;
      matches.push({
        key,
        roundIndex,
        sequenceIndex,
        playerAId,
        playerBId,
        status: firstRound ? statusForPlayers(playerAId, playerBId) : "pending",
        winnerId:
          statusForPlayers(playerAId, playerBId) === "bye"
            ? (playerAId ?? playerBId)
            : null,
        loserId: null,
      });
    }
  }

  const bracket = { slotCount, participantIds: ids, matches };
  refreshBracket(bracket);
  return bracket;
}

export function advanceSingleEliminationMatch(
  bracket: SingleEliminationBracket,
  key: string,
  winnerId: string,
): SingleEliminationBracket {
  const next = structuredClone(bracket);
  const match = next.matches.find((candidate) => candidate.key === key);
  if (!match || match.status !== "scheduled") {
    throw new Error("진행 가능한 토너먼트 경기를 찾을 수 없습니다.");
  }
  if (winnerId !== match.playerAId && winnerId !== match.playerBId) {
    throw new Error("토너먼트 경기의 승자가 참가자와 일치하지 않습니다.");
  }
  match.status = "completed";
  match.winnerId = winnerId;
  match.loserId =
    winnerId === match.playerAId ? match.playerBId : match.playerAId;
  refreshBracket(next);
  return next;
}

export function scheduledSingleEliminationMatches(
  bracket: SingleEliminationBracket,
) {
  return bracket.matches.filter(
    (match) =>
      match.status === "scheduled" &&
      match.playerAId !== null &&
      match.playerBId !== null,
  );
}

export function singleEliminationWinner(bracket: SingleEliminationBracket) {
  const final = bracket.matches.at(-1);
  return final?.status === "completed" || final?.status === "bye"
    ? final.winnerId
    : null;
}

export function isSingleEliminationComplete(bracket: SingleEliminationBracket) {
  return singleEliminationWinner(bracket) !== null;
}

export function matchKey(roundIndex: number, sequenceIndex: number) {
  if (!Number.isInteger(roundIndex) || roundIndex < 1) {
    throw new Error("토너먼트 라운드가 올바르지 않습니다.");
  }
  if (!Number.isInteger(sequenceIndex) || sequenceIndex < 1) {
    throw new Error("토너먼트 경기 순서가 올바르지 않습니다.");
  }
  return `${roundIndex}:${sequenceIndex}`;
}

function refreshBracket(bracket: SingleEliminationBracket) {
  const roundCount = singleEliminationRoundCount(bracket.slotCount);
  for (let roundIndex = 2; roundIndex <= roundCount; roundIndex += 1) {
    const matchCount = bracket.slotCount / 2 ** roundIndex;
    for (
      let sequenceIndex = 1;
      sequenceIndex <= matchCount;
      sequenceIndex += 1
    ) {
      const match = findMatch(bracket, roundIndex, sequenceIndex);
      const firstChild = findMatch(
        bracket,
        roundIndex - 1,
        sequenceIndex * 2 - 1,
      );
      const secondChild = findMatch(bracket, roundIndex - 1, sequenceIndex * 2);
      const playerAId = resolvedWinner(firstChild);
      const playerBId = resolvedWinner(secondChild);
      match.playerAId = playerAId;
      match.playerBId = playerBId;

      if (playerAId && playerBId) {
        if (match.status !== "completed") {
          match.status = "scheduled";
          match.winnerId = null;
          match.loserId = null;
        }
      } else if (childIsResolved(firstChild) && childIsResolved(secondChild)) {
        match.status = playerAId || playerBId ? "bye" : "empty";
        match.winnerId = playerAId || playerBId;
        match.loserId = null;
      } else {
        match.status = "pending";
        match.winnerId = null;
        match.loserId = null;
      }
    }
  }
}

function statusForPlayers(playerAId: string | null, playerBId: string | null) {
  if (playerAId && playerBId) return "scheduled" as const;
  if (playerAId || playerBId) return "bye" as const;
  return "empty" as const;
}

function resolvedWinner(match: SingleEliminationMatch) {
  return match.status === "bye" || match.status === "completed"
    ? match.winnerId
    : null;
}

function childIsResolved(match: SingleEliminationMatch) {
  return (
    match.status === "bye" ||
    match.status === "completed" ||
    match.status === "empty"
  );
}

function findMatch(
  bracket: SingleEliminationBracket,
  roundIndex: number,
  sequenceIndex: number,
) {
  const match = bracket.matches.find(
    (candidate) =>
      candidate.roundIndex === roundIndex &&
      candidate.sequenceIndex === sequenceIndex,
  );
  if (!match) throw new Error("토너먼트 경기 구조가 올바르지 않습니다.");
  return match;
}

function assertParticipantIds(ids: string[]) {
  if (ids.length < 2 || ids.length > maximumBracketSlots) {
    throw new Error("토너먼트 참가자는 2명 이상 512명 이하여야 합니다.");
  }
  if (ids.some((id) => typeof id !== "string" || id.length === 0)) {
    throw new Error("토너먼트 참가자 식별자가 올바르지 않습니다.");
  }
  if (new Set(ids).size !== ids.length) {
    throw new Error("토너먼트 참가자가 중복되었습니다.");
  }
}

function assertSlotCount(slotCount: number) {
  if (
    !Number.isInteger(slotCount) ||
    slotCount < 2 ||
    slotCount > maximumBracketSlots ||
    (slotCount & (slotCount - 1)) !== 0
  ) {
    throw new Error(
      "토너먼트 슬롯은 2 이상 512 이하의 2의 거듭제곱이어야 합니다.",
    );
  }
}
