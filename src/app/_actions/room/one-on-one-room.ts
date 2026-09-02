import type { RoomCreationInput } from "../../../server/room/application-service.ts";

export function oneOnOneRoomCreationInput(): RoomCreationInput {
  return {
    detailedScoreEnabled: true,
    handicap: { enabled: false },
    matchFormat: "FT2",
    members: [
      { displayName: "선수 1", skillLevel: 10 },
      { displayName: "선수 2", skillLevel: 10 },
    ],
    name: "",
    scheduleVariant: 0,
    shuffleEnabled: false,
  };
}
