import { isRecord } from "../../lib/type-guards.ts";
import type { RoomDocument, RoomDocumentMatch } from "./document.ts";

export function mergeMembers(
  members: RoomDocument["members"],
  source: unknown,
) {
  const sourceMembers = Array.isArray(source) ? source : [];
  return members.map((member) => {
    const original = sourceMembers.find(
      (candidate) => isRecord(candidate) && candidate.id === member.id,
    );
    return {
      ...unknownProperties(original, [
        "id",
        "displayName",
        "skillLevel",
        "affiliation",
      ]),
      ...member,
    };
  });
}

export function mergeMatches(
  matches: RoomDocument["matches"],
  source: unknown,
) {
  const sourceMatches = Array.isArray(source) ? source : [];
  return matches.map((match) => {
    const original = sourceMatches.find(
      (candidate) => isRecord(candidate) && candidate.id === match.id,
    );
    return mergeMatch(match, isRecord(original) ? original : undefined);
  });
}

function mergeMatch(
  match: RoomDocumentMatch,
  source: Record<string, unknown> | undefined,
) {
  const base = {
    ...unknownProperties(source, [
      "id",
      "roundIndex",
      "sequenceIndex",
      "playerA",
      "playerB",
      "playerAMemberId",
      "playerBMemberId",
      "status",
      "sets",
      "draft",
    ]),
    id: match.id,
    roundIndex: match.roundIndex,
    sequenceIndex: match.sequenceIndex,
    playerA: mergePlayer(match.playerA, source?.playerA),
    playerB: mergePlayer(match.playerB, source?.playerB),
    status: match.status,
  };
  if (match.status === "scheduled") {
    return base;
  }
  if (match.status === "in_progress") {
    return { ...base, draft: mergeDraft(match.draft, source?.draft) };
  }
  return { ...base, sets: mergeSets(match.sets, source?.sets) };
}

function mergePlayer(
  player: { memberId: string; displayName: string; skillLevel: number },
  source: unknown,
) {
  return {
    ...unknownProperties(source, ["memberId", "displayName", "skillLevel"]),
    ...player,
  };
}

function mergeDraft(
  draft: Extract<RoomDocumentMatch, { status: "in_progress" }>["draft"],
  source: unknown,
) {
  const original = isRecord(source) ? source : undefined;
  return {
    ...unknownProperties(original, ["activeSetIndex", "sets", "updatedAt"]),
    activeSetIndex: draft.activeSetIndex,
    sets: mergeSets(draft.sets, original?.sets),
    updatedAt: draft.updatedAt,
  };
}

function mergeSets(sets: readonly unknown[], source: unknown) {
  const sourceSets = Array.isArray(source) ? source : [];
  return sets.map((set, index) => ({
    ...unknownProperties(sourceSets[index], [
      "initialServer",
      "playerAScore",
      "playerBScore",
      "winner",
    ]),
    ...(isRecord(set) ? set : {}),
  }));
}

export function unknownProperties(
  value: unknown,
  knownKeys: readonly string[],
) {
  if (!isRecord(value) || Array.isArray(value)) {
    return {};
  }
  const known = new Set(knownKeys);
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !known.has(key)),
  );
}
