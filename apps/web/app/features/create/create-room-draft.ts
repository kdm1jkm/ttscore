import type { MatchFormat } from "@ttscore/domain/match/format";
import { defaultMatchFormat } from "@ttscore/domain/match/format";
import { maximumRoundRobinMembers } from "@ttscore/domain/room/rules";
import { generateRoundRobinVariants } from "@ttscore/domain/room/schedule/round-robin";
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

/** 참가자 수로 정해지는 경기 순서 후보. 화면에 보이는 후보는 서버가 받는 번호의 부분집합이다. */
export function createRoomScheduleOptions(memberCount: number) {
  if (memberCount > maximumRoundRobinMembers) {
    return [];
  }

  return generateRoundRobinVariants(
    Array.from({ length: memberCount }, (_, index) => String(index)),
  );
}

/** 참가자를 바꾸고, 고른 경기 순서가 새 후보에 없으면 기본 순서로 되돌린다. */
export function withDraftMembers(
  draft: CreateRoomDraft,
  members: CreateRoomMember[],
): CreateRoomDraft {
  const scheduleVariant = createRoomScheduleOptions(members.length).some(
    ({ index }) => index === draft.scheduleVariant,
  )
    ? draft.scheduleVariant
    : 0;

  return { ...draft, members, scheduleVariant };
}
