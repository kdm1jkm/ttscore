import {
  executeRoomCommand,
  type RoomCommand,
  type RoomCommandContext,
} from "../../src/room/commands.ts";
import {
  parseRoomDocument,
  type RoomDocument,
} from "../../src/room/document.ts";
import { defaultSkillLevel } from "../../src/room/handicap.ts";

export function uuid(index: number) {
  return `0190f000-0000-7000-8000-${String(index).padStart(12, "0")}`;
}

export function createContext(
  options: { randomValues?: number[]; startId?: number } = {},
): RoomCommandContext & { ids: string[] } {
  let next = options.startId ?? 1000;
  const randomValues = [...(options.randomValues ?? [])];
  const ids: string[] = [];
  return {
    ids,
    now: () => new Date("2026-12-06T00:00:00.000Z"),
    createId: () => {
      const id = uuid(next);
      next += 1;
      ids.push(id);
      return id;
    },
    randomInt: (max) => {
      const value = randomValues.shift() ?? 0;
      return Math.min(max - 1, Math.max(0, value));
    },
  };
}

export function setupRoom(
  overrides: Partial<RoomDocument["room"]> & {
    scheduleKind?: RoomDocument["scheduleKind"];
    memberCount?: number;
  } = {},
): RoomDocument {
  const { scheduleKind = "round_robin", memberCount = 0, ...room } = overrides;
  return parseRoomDocument({
    room: {
      name: "테스트 경기방",
      matchFormat: "FT2",
      pointRule: { targetPoints: 11, winBy: 2 },
      handicap: { enabled: false },
      phase: "setup",
      scoreMode: "detailed",
      ...room,
    },
    members: Array.from({ length: memberCount }, (_, index) => ({
      id: uuid(index + 1),
      displayName: `선수${index + 1}`,
      skillLevel: defaultSkillLevel,
    })),
    matches: [],
    scheduleKind,
    ownership: { ownershipMode: "standalone" },
  });
}

/** 명령을 실행해 바뀐 문서를 돌려준다. 변경이 없으면 예외를 던진다. */
export function run(
  document: RoomDocument,
  command: RoomCommand,
  context: RoomCommandContext = createContext(),
) {
  const result = executeRoomCommand(document, command, context);
  if (!result.changed) {
    throw new Error(`명령이 문서를 바꾸지 않았습니다: ${command.type}`);
  }
  return result;
}

export function scheduledRoom(
  options: {
    memberCount?: number;
    scheduleKind?: RoomDocument["scheduleKind"];
    room?: Partial<RoomDocument["room"]>;
  } = {},
) {
  const context = createContext();
  const document = setupRoom({
    memberCount: options.memberCount ?? 2,
    scheduleKind: options.scheduleKind,
    ...options.room,
  });
  return {
    context,
    document: run(document, { type: "schedule.generate" }, context).doc,
  };
}

export function set(playerAScore: number, playerBScore: number) {
  return { playerAScore, playerBScore };
}
