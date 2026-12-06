import type { MatchFormat } from "@ttscore/domain/match/format";
import { defaultMatchFormat } from "@ttscore/domain/match/format";
import type { HandicapSettings } from "@ttscore/domain/room/types";

export type CreateRoomMember = {
  id: string;
  displayName: string;
  skillLevel: number;
};

export type CreateRoomDraft = {
  name: string;
  matchFormat: MatchFormat;
  detailedScoreEnabled: boolean;
  handicap: HandicapSettings;
  members: CreateRoomMember[];
  scheduleVariant: number;
  shuffleEnabled: boolean;
};

export function createRoomDraft(name = ""): CreateRoomDraft {
  return {
    name,
    matchFormat: defaultMatchFormat,
    detailedScoreEnabled: true,
    handicap: { enabled: false },
    members: [],
    scheduleVariant: 0,
    shuffleEnabled: false,
  };
}
