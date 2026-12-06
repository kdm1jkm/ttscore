import {
  executeRoomCommand,
  type RoomCommand,
  type RoomCommandContext,
} from "@ttscore/domain/room/commands";
import {
  parseRoomDocument,
  type RoomDocument,
} from "@ttscore/domain/room/document";

export function uuid(index: number) {
  return `0190f000-0000-7000-8000-${String(index).padStart(12, "0")}`;
}

export const accessCode = "ABCDEFGHIJKLMNOPQRSTUV";

export function context(): RoomCommandContext {
  let next = 1000;
  return {
    now: () => new Date("2026-12-06T00:00:00.000Z"),
    createId: () => uuid(next++),
    randomInt: () => 0,
  };
}

export function setupRoom(
  scheduleKind: RoomDocument["scheduleKind"] = "round_robin",
): RoomDocument {
  return parseRoomDocument({
    room: {
      name: "프로토콜 테스트",
      matchFormat: "FT1",
      pointRule: { targetPoints: 11, winBy: 2 },
      handicap: { enabled: false },
      archived: false,
      phase: "setup",
      scoreMode: "detailed",
    },
    members: [],
    matches: [],
    scheduleKind,
    ownership: { ownershipMode: "standalone" },
  });
}

export function apply(
  document: RoomDocument,
  command: RoomCommand,
  ctx: RoomCommandContext,
) {
  const result = executeRoomCommand(document, command, ctx);
  if (!result.changed) throw new Error(`unchanged: ${command.type}`);
  return result;
}
