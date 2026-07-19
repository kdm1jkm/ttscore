import type { HandicapSettings } from "../../domain/room-types.ts";
import type { MatchFormat } from "../../domain/tournament.ts";
import { defaultMatchFormat } from "../../lib/match-formats.ts";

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
