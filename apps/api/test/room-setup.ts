import type { CreateRoomBody } from "@ttscore/protocol/http/rooms";

export const twoPlayerSetup = {
  kind: "setup",
  draft: {
    name: "테스트 경기",
    matchFormat: "FT2",
    detailedScoreEnabled: true,
    handicap: { enabled: false },
    members: ["참가자 1", "참가자 2"].map((displayName) => ({
      displayName,
      skillLevel: 8,
    })),
    scheduleVariant: 0,
    shuffleEnabled: false,
  },
} satisfies CreateRoomBody;
