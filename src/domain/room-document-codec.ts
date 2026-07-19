import { z } from "zod";
import { isRecord } from "../lib/type-guards.ts";
import {
  type RoomOwnership,
  roomOwnershipSchema,
} from "./resource-ownership.ts";
import {
  isLatestRoomDocument,
  matchFormatSchema,
  parseRoomDocument,
  pointRuleSchema,
  type RoomDocument,
  type RoomDocumentMatch,
  roomDocumentMemberSchema,
  roomEliminationStateSchema,
  roomOwnership,
  roomScheduleKind,
  scoreModeSchema,
} from "./room-document.ts";
import { bestOfSetsForFormat } from "./tournament-rules.ts";

const invalidStoredRoomMessage = "저장된 경기방 데이터를 읽을 수 없습니다.";
const legacyMetadataSchema = z
  .object({
    schemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    name: z.string().min(1).max(120),
    phase: z.enum(["setup", "league", "completed"]),
    scoreMode: scoreModeSchema,
    handicapEnabled: z.boolean(),
  })
  .strict();
const latestMetadataSchema = z
  .object({
    schemaVersion: z.literal(4),
    name: z.string().min(1).max(120),
    phase: z.enum(["setup", "league", "completed"]),
    scoreMode: scoreModeSchema,
    handicapEnabled: z.boolean(),
    scheduleKind: z.enum(["round_robin", "single_elimination"]),
    ownershipMode: z.enum(["standalone", "competition_owned"]),
    ownerCompetitionId: z.string().uuid().nullable(),
    ownerCompetitionViewCode: z
      .string()
      .regex(/^[A-Za-z0-9_-]{22}$/)
      .nullable(),
    ownerCompetitionNameSnapshot: z.string().min(1).max(80).nullable(),
  })
  .strict();
const metadataSchema = z.union([legacyMetadataSchema, latestMetadataSchema]);
const storedRoomSchema = z
  .object({ metadata: metadataSchema, data: z.unknown() })
  .strict();

export type StoredRoomMetadata = z.infer<typeof metadataSchema>;
export type StoredRoomDocument = {
  metadata: StoredRoomMetadata;
  data: unknown;
};
export type StoredRoomSource = { data: Record<string, unknown> };
export type DecodedRoomDocument = {
  document: RoomDocument;
  source: StoredRoomSource;
};

export function decodeStoredRoomDocument(value: unknown): DecodedRoomDocument {
  try {
    const row = storedRoomSchema.parse(value);
    const data = requiredRecord(row.data);
    const document =
      row.metadata.schemaVersion === 4
        ? decodeV4(row.metadata, data)
        : row.metadata.schemaVersion === 3
          ? decodeV3(row.metadata, data)
          : decodeLegacy(row.metadata, data);
    return {
      document: parseRoomDocument(document),
      source: { data: structuredClone(data) },
    };
  } catch {
    return invalidStoredRoom();
  }
}

export function encodeStoredRoomDocument(
  value: RoomDocument,
  source?: StoredRoomSource,
): StoredRoomDocument {
  try {
    const document = parseRoomDocument(value);
    const sourceData = source?.data;
    const sourceSettings = isRecord(sourceData?.settings)
      ? sourceData.settings
      : isRecord(sourceData?.room)
        ? sourceData.room
        : undefined;
    const settings = {
      ...unknownProperties(sourceSettings, [
        "name",
        "phase",
        "scoreMode",
        "detailedScoreEnabled",
        "handicapEnabled",
        "matchFormat",
        "pointRule",
        "scoringRule",
        "handicap",
        "archived",
      ]),
      matchFormat: document.room.matchFormat,
      archived: document.room.archived,
      pointRule: {
        ...unknownProperties(
          isRecord(sourceSettings?.pointRule)
            ? sourceSettings.pointRule
            : isRecord(sourceSettings?.scoringRule)
              ? sourceSettings.scoringRule
              : undefined,
          ["targetPoints", "winBy", "bestOfSets"],
        ),
        ...document.room.pointRule,
      },
      ...(document.room.handicap.enabled
        ? {
            handicap: {
              ...unknownProperties(
                isRecord(sourceSettings?.handicap)
                  ? sourceSettings.handicap
                  : undefined,
                ["enabled", "formula", "maxHandicap"],
              ),
              formula: document.room.handicap.formula,
              maxHandicap: document.room.handicap.maxHandicap,
            },
          }
        : {}),
    };

    const scheduleKind = roomScheduleKind(document);
    const ownership = roomOwnership(document);
    const latestMetadata = latestMetadataFor(scheduleKind, ownership);
    return {
      metadata: {
        schemaVersion: 4,
        name: document.room.name,
        phase: document.room.phase,
        scoreMode: document.room.scoreMode,
        handicapEnabled: document.room.handicap.enabled,
        ...latestMetadata,
      },
      data: {
        ...unknownProperties(sourceData, [
          "schemaVersion",
          "room",
          "settings",
          "members",
          "matches",
          "scheduleKind",
          "ownership",
          "bracket",
        ]),
        scheduleKind,
        ownership,
        ...(isLatestRoomDocument(document) && document.bracket
          ? { bracket: structuredClone(document.bracket) }
          : {}),
        settings,
        members: mergeMembers(document.members, sourceData?.members),
        matches: mergeMatches(document.matches, sourceData?.matches),
      },
    };
  } catch {
    return invalidStoredRoom();
  }
}

function decodeV4(
  metadata: Extract<StoredRoomMetadata, { schemaVersion: 4 }>,
  data: Record<string, unknown>,
) {
  if ("schemaVersion" in data || "room" in data) {
    return invalidStoredRoom();
  }
  const scheduleKind = z
    .enum(["round_robin", "single_elimination"])
    .parse(data.scheduleKind);
  if (scheduleKind !== metadata.scheduleKind) {
    return invalidStoredRoom();
  }
  const ownership = roomOwnershipSchema.parse(data.ownership);
  if (!sameOwnershipMetadata(ownership, metadata)) {
    return invalidStoredRoom();
  }
  const decoded = decodeV3(metadata, data);
  const bracket =
    data.bracket === undefined
      ? undefined
      : roomEliminationStateSchema.parse(data.bracket);
  return {
    ...decoded,
    scheduleKind,
    ownership,
    ...(bracket ? { bracket } : {}),
  };
}

function decodeLegacy(
  metadata: StoredRoomMetadata,
  data: Record<string, unknown>,
) {
  if (metadata.schemaVersion !== 1 && metadata.schemaVersion !== 2) {
    return invalidStoredRoom();
  }
  const legacyVersion = metadata.schemaVersion;
  if (data.schemaVersion !== legacyVersion) {
    return invalidStoredRoom();
  }
  const room = requiredRecord(data.room);
  const detailedScoreEnabled = room.detailedScoreEnabled;
  const handicap = requiredRecord(room.handicap);
  if (
    room.name !== metadata.name ||
    room.phase !== metadata.phase ||
    (detailedScoreEnabled === true ? "detailed" : "winner_only") !==
      metadata.scoreMode ||
    handicap.enabled !== metadata.handicapEnabled ||
    typeof detailedScoreEnabled !== "boolean"
  ) {
    return invalidStoredRoom();
  }

  const matchFormat = matchFormatSchema.parse(room.matchFormat);
  const scoringRule = requiredRecord(room.scoringRule);
  const pointRule = pointRuleSchema.parse({
    targetPoints: scoringRule.targetPoints,
    winBy: scoringRule.winBy,
  });
  if (scoringRule.bestOfSets !== bestOfSetsForFormat(matchFormat)) {
    return invalidStoredRoom();
  }
  const members = requiredArray(data.members).map(projectMember);
  const membersById = new Map(members.map((member) => [member.id, member]));
  const matches = requiredArray(data.matches).map((match) =>
    projectLegacyMatch(match, legacyVersion, metadata.scoreMode, membersById),
  );

  return {
    room: {
      name: metadata.name,
      matchFormat,
      pointRule,
      handicap: metadata.handicapEnabled
        ? {
            enabled: true as const,
            formula: handicap.formula,
            maxHandicap: handicap.maxHandicap,
          }
        : { enabled: false as const },
      phase: metadata.phase,
      scoreMode: metadata.scoreMode,
      archived: false,
    },
    members,
    matches,
  };
}

function decodeV3(metadata: StoredRoomMetadata, data: Record<string, unknown>) {
  if ("schemaVersion" in data || "room" in data) {
    return invalidStoredRoom();
  }
  const settings = requiredRecord(data.settings);
  for (const duplicate of [
    "schemaVersion",
    "name",
    "phase",
    "scoreMode",
    "handicapEnabled",
    "detailedScoreEnabled",
  ]) {
    if (duplicate in settings) {
      return invalidStoredRoom();
    }
  }

  const handicapValue = settings.handicap;
  const archived =
    settings.archived === undefined
      ? false
      : z.boolean().parse(settings.archived);
  if (
    (metadata.handicapEnabled && !isRecord(handicapValue)) ||
    (!metadata.handicapEnabled && "handicap" in settings)
  ) {
    return invalidStoredRoom();
  }
  const members = requiredArray(data.members).map(projectMember);
  return {
    room: {
      name: metadata.name,
      matchFormat: matchFormatSchema.parse(settings.matchFormat),
      pointRule: pointRuleSchema.parse(settings.pointRule),
      handicap: metadata.handicapEnabled
        ? {
            enabled: true as const,
            formula: requiredRecord(handicapValue).formula,
            maxHandicap: requiredRecord(handicapValue).maxHandicap,
          }
        : { enabled: false as const },
      phase: metadata.phase,
      scoreMode: metadata.scoreMode,
      archived,
    },
    members,
    matches: requiredArray(data.matches).map((match) =>
      projectV3Match(match, metadata.scoreMode),
    ),
  };
}

function latestMetadataFor(
  scheduleKind: "round_robin" | "single_elimination",
  ownership: RoomOwnership,
) {
  return {
    scheduleKind,
    ownershipMode: ownership.ownershipMode,
    ownerCompetitionId:
      ownership.ownershipMode === "competition_owned"
        ? ownership.ownerCompetitionId
        : null,
    ownerCompetitionViewCode:
      ownership.ownershipMode === "competition_owned"
        ? ownership.ownerCompetitionViewCode
        : null,
    ownerCompetitionNameSnapshot:
      ownership.ownershipMode === "competition_owned"
        ? ownership.ownerCompetitionNameSnapshot
        : null,
  };
}

function sameOwnershipMetadata(
  ownership: RoomOwnership,
  metadata: Extract<StoredRoomMetadata, { schemaVersion: 4 }>,
) {
  const expected = latestMetadataFor(metadata.scheduleKind, ownership);
  return (
    expected.ownershipMode === metadata.ownershipMode &&
    expected.ownerCompetitionId === metadata.ownerCompetitionId &&
    expected.ownerCompetitionViewCode === metadata.ownerCompetitionViewCode &&
    expected.ownerCompetitionNameSnapshot ===
      metadata.ownerCompetitionNameSnapshot
  );
}

function projectMember(value: unknown) {
  const member = requiredRecord(value);
  return roomDocumentMemberSchema.parse({
    id: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
    ...("affiliation" in member ? { affiliation: member.affiliation } : {}),
  });
}

function projectLegacyMatch(
  value: unknown,
  version: 1 | 2,
  scoreMode: "detailed" | "winner_only",
  membersById: Map<string, ReturnType<typeof projectMember>>,
) {
  const match = requiredRecord(value);
  const identity = {
    id: match.id,
    roundIndex: match.roundIndex,
    sequenceIndex: match.sequenceIndex,
    playerA:
      version === 1
        ? memberSnapshot(membersById.get(String(match.playerAMemberId)))
        : projectPlayer(match.playerA),
    playerB:
      version === 1
        ? memberSnapshot(membersById.get(String(match.playerBMemberId)))
        : projectPlayer(match.playerB),
  };
  return projectMatchState(match, identity, scoreMode, version);
}

function projectV3Match(value: unknown, scoreMode: "detailed" | "winner_only") {
  const match = requiredRecord(value);
  return projectMatchState(
    match,
    {
      id: match.id,
      roundIndex: match.roundIndex,
      sequenceIndex: match.sequenceIndex,
      playerA: projectPlayer(match.playerA),
      playerB: projectPlayer(match.playerB),
    },
    scoreMode,
    3,
  );
}

function projectMatchState(
  match: Record<string, unknown>,
  identity: Record<string, unknown>,
  scoreMode: "detailed" | "winner_only",
  version: 1 | 2 | 3,
) {
  if (match.status === "scheduled") {
    if (
      (version === 1 &&
        (!Array.isArray(match.sets) ||
          match.sets.length > 0 ||
          match.draft !== null)) ||
      (version !== 1 && ("sets" in match || "draft" in match))
    ) {
      return invalidStoredRoom();
    }
    return { ...identity, status: "scheduled" as const };
  }
  if (match.status === "in_progress") {
    if (
      (version === 1 &&
        (!Array.isArray(match.sets) ||
          match.sets.length > 0 ||
          !isRecord(match.draft))) ||
      (version !== 1 && ("sets" in match || !isRecord(match.draft)))
    ) {
      return invalidStoredRoom();
    }
    return {
      ...identity,
      status: "in_progress" as const,
      draft: projectDraft(match.draft, scoreMode),
    };
  }
  if (match.status === "completed" || match.status === "corrected") {
    if (
      !Array.isArray(match.sets) ||
      match.sets.length === 0 ||
      (version === 1 ? match.draft !== null : "draft" in match)
    ) {
      return invalidStoredRoom();
    }
    return {
      ...identity,
      status: match.status,
      sets: match.sets.map((set) => projectSet(set, scoreMode, false)),
    };
  }
  return { ...identity, status: match.status };
}

function projectPlayer(value: unknown) {
  const player = requiredRecord(value);
  return {
    memberId: player.memberId,
    displayName: player.displayName,
    skillLevel: player.skillLevel,
  };
}

function memberSnapshot(member: ReturnType<typeof projectMember> | undefined) {
  if (!member) {
    return invalidStoredRoom();
  }
  return {
    memberId: member.id,
    displayName: member.displayName,
    skillLevel: member.skillLevel,
  };
}

function projectDraft(value: unknown, scoreMode: "detailed" | "winner_only") {
  const draft = requiredRecord(value);
  return {
    activeSetIndex: draft.activeSetIndex,
    sets: requiredArray(draft.sets).map((set) =>
      projectSet(set, scoreMode, true),
    ),
    updatedAt: draft.updatedAt,
  };
}

function projectSet(
  value: unknown,
  scoreMode: "detailed" | "winner_only",
  draft: boolean,
) {
  const set = requiredRecord(value);
  if (scoreMode === "detailed") {
    if ("winner" in set) {
      return invalidStoredRoom();
    }
    return {
      ...(set.initialServer === undefined
        ? {}
        : { initialServer: set.initialServer }),
      ...(draft && set.playerAScore === undefined
        ? {}
        : { playerAScore: set.playerAScore }),
      ...(draft && set.playerBScore === undefined
        ? {}
        : { playerBScore: set.playerBScore }),
    };
  }

  if ("initialServer" in set) {
    return invalidStoredRoom();
  }
  const hasScores = "playerAScore" in set || "playerBScore" in set;
  if (hasScores && (set.playerAScore !== 0 || set.playerBScore !== 0)) {
    return invalidStoredRoom();
  }
  return set.winner === undefined && draft ? {} : { winner: set.winner };
}

function mergeMembers(members: RoomDocument["members"], source: unknown) {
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

function mergeMatches(matches: RoomDocument["matches"], source: unknown) {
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

function unknownProperties(value: unknown, knownKeys: readonly string[]) {
  if (!isRecord(value) || Array.isArray(value)) {
    return {};
  }
  const known = new Set(knownKeys);
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !known.has(key)),
  );
}

function requiredRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) && !Array.isArray(value) ? value : invalidStoredRoom();
}

function requiredArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : invalidStoredRoom();
}

function invalidStoredRoom(): never {
  throw new Error(invalidStoredRoomMessage);
}
