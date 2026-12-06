import type { MatchFormat } from "../match/format.ts";
import { scoringRuleForFormat } from "../match/rules.ts";
import type { PointRule } from "../match/types.ts";
import {
  type RoomOwnership,
  roomOwnershipSchema,
} from "../resource/ownership.ts";
import {
  parseRoomDocument,
  type RoomDocument,
  type RoomDocumentMember,
  type RoomScheduleKind,
} from "../room/document.ts";
import {
  defaultHandicapSettings,
  normalizeHandicapSettings,
} from "../room/handicap.ts";
import { roomNameOrDefault } from "../room/model.ts";
import type { HandicapSettings } from "../room/types.ts";

export type CompetitionRoomDocumentInput = {
  name: string;
  members: RoomDocumentMember[];
  scheduleKind: RoomScheduleKind;
  ownership: RoomOwnership;
  matchFormat?: MatchFormat;
  pointRule?: PointRule;
  detailedScoreEnabled?: boolean;
  handicap?: HandicapSettings;
};

/**
 * 대회 노드가 만드는 경기방의 setup 단계 문서. id와 접근 코드 발급은 호출자(apps/api)가 맡는다.
 */
export function createCompetitionRoomDocument(
  input: CompetitionRoomDocumentInput,
): RoomDocument {
  const matchFormat = input.matchFormat ?? "FT2";
  const rule = scoringRuleForFormat(matchFormat, input.pointRule);
  return parseRoomDocument({
    room: {
      name: roomNameOrDefault(input.name, new Date(0)),
      matchFormat,
      pointRule: { targetPoints: rule.targetPoints, winBy: rule.winBy },
      handicap: normalizeHandicapSettings(
        input.handicap ?? defaultHandicapSettings(),
      ),
      archived: false,
      phase: "setup",
      scoreMode:
        (input.detailedScoreEnabled ?? true) ? "detailed" : "winner_only",
    },
    members: structuredClone(input.members),
    matches: [],
    scheduleKind: input.scheduleKind,
    ownership: roomOwnershipSchema.parse(input.ownership),
  });
}
