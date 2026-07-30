import type { MatchFormat } from "../../domain/match/format.ts";
import { scoringRuleForFormat } from "../../domain/match/rules.ts";
import type { ScoringRule } from "../../domain/match/types.ts";
import {
  type RoomOwnership,
  roomOwnershipSchema,
} from "../../domain/resource/ownership.ts";
import {
  parseRoomDocument,
  type RoomDocumentMember,
} from "../../domain/room/document.ts";
import { encodeStoredRoomDocument } from "../../domain/room/document-codec.ts";
import {
  defaultHandicapSettings,
  normalizeHandicapSettings,
} from "../../domain/room/handicap.ts";
import { roomCreateValues } from "../../domain/room/model.ts";
import type { HandicapSettings } from "../../domain/room/types.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
} from "../ids.ts";
import type { NewCompetitionRoomRecord } from "./document-store.ts";

export type CompetitionRoomRecordInput = {
  nodeKey: string;
  name: string;
  members: RoomDocumentMember[];
  scheduleKind: "round_robin" | "single_elimination";
  ownership: RoomOwnership;
  matchFormat?: MatchFormat;
  scoringRule?: ScoringRule;
  detailedScoreEnabled?: boolean;
  handicap?: HandicapSettings;
};

export function createCompetitionRoomRecord(
  input: CompetitionRoomRecordInput,
  dependencies: {
    createRoomId?: () => string;
    createRoomAccessCode?: () => string;
  } = {},
): NewCompetitionRoomRecord {
  const matchFormat = input.matchFormat ?? "FT2";
  const values = roomCreateValues({
    date: new Date(0),
    handicap: input.handicap ?? defaultHandicapSettings(),
    matchFormat,
    name: input.name,
    scoringRule: input.scoringRule ?? scoringRuleForFormat(matchFormat),
    detailedScoreEnabled: input.detailedScoreEnabled ?? true,
  });
  const ownership = roomOwnershipSchema.parse(input.ownership);
  const document = parseRoomDocument({
    room: {
      name: values.name,
      matchFormat: values.matchFormat,
      phase: "setup",
      pointRule: pointRuleFromScoringRule(
        JSON.parse(values.scoringRuleJson) as ScoringRule,
      ),
      handicap: normalizeHandicapSettings({
        enabled: values.handicapEnabled === 1,
        formula: values.handicapFormula,
        maxHandicap: values.maxHandicap,
      }),
      scoreMode: values.detailedScoreEnabled === 1 ? "detailed" : "winner_only",
    },
    members: structuredClone(input.members),
    matches: [],
    scheduleKind: input.scheduleKind,
    ownership,
  });
  const stored = encodeStoredRoomDocument(document);
  const createRoomId = dependencies.createRoomId ?? createUuidV7String;
  const createRoomAccessCode =
    dependencies.createRoomAccessCode ??
    (() => uuidBytesToBase64Url(createUuidV7Bytes()));
  const editCode = createRoomAccessCode();
  const viewCode = createRoomAccessCode();
  if (editCode === viewCode) {
    throw new Error("대회 경기방 공유 코드가 중복되었습니다.");
  }
  return {
    nodeKey: input.nodeKey,
    accessCodes: [
      { code: editCode, mode: "edit" },
      { code: viewCode, mode: "view" },
    ],
    data: stored.data,
    metadata: stored.metadata,
    roomId: createRoomId(),
  };
}

function pointRuleFromScoringRule(rule: ScoringRule) {
  return { targetPoints: rule.targetPoints, winBy: rule.winBy };
}
