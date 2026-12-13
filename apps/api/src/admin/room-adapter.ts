import type { AdminListQuery } from "@ttscore/protocol/http/admin";
import { and, desc, eq, gte, isNull, lt, or, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Db } from "../db/client.ts";
import { roomAccessCodes, rooms } from "../db/schema.ts";
import { notFound } from "../errors.ts";
import { recordDeletion } from "./audit.ts";
import type { RealtimeAdminClient } from "./realtime-client.ts";
import {
  type AdminResourceAdapter,
  decodeCursor,
  encodeCursor,
} from "./resources.ts";
import {
  bucketUsage,
  kstDateRange,
  usageWindowStart,
} from "./usage-buckets.ts";

const editCodes = alias(roomAccessCodes, "admin_room_edit_codes");
const viewCodes = alias(roomAccessCodes, "admin_room_view_codes");

/** 확정된 경기 결과(completed/corrected)가 하나 이상이면 실제로 쓰인 방이다. */
// drizzle은 단일 테이블 select에서 열 이름의 테이블 접두사를 생략하므로 하위 쿼리는 이름을 직접 쓴다.
const usedRoom = sql<number>`exists (select 1 from "matches" as "used_match" where "used_match"."room_id" = "rooms"."id" and "used_match"."status" in ('completed', 'corrected'))`;

/** 대회에 속한 경기방은 대회의 일부이므로 관리 대상에서 뺀다. */
const standaloneRoom = isNull(rooms.ownerCompetitionId);

function likePattern(value: string) {
  return `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function createRoomAdminAdapter(deps: {
  db: Db;
  now: () => number;
  realtime: RealtimeAdminClient;
}): AdminResourceAdapter {
  const { db } = deps;
  return {
    kind: "room",
    list(query: AdminListQuery) {
      const conditions: SQL[] = [standaloneRoom];
      if (query.q) {
        conditions.push(
          sql`${rooms.name} like ${likePattern(query.q)} escape '\\'`,
        );
      }
      const range = kstDateRange(query.from, query.to);
      if (range.start !== undefined)
        conditions.push(gte(rooms.createdAt, range.start));
      if (range.end !== undefined)
        conditions.push(lt(rooms.createdAt, range.end));
      if (query.cursor) {
        const cursor = decodeCursor(query.cursor);
        const after = or(
          lt(rooms.createdAt, cursor.createdAt),
          and(eq(rooms.createdAt, cursor.createdAt), lt(rooms.id, cursor.id)),
        );
        if (after) conditions.push(after);
      }
      const rows = db
        .select({
          id: rooms.id,
          name: rooms.name,
          createdAt: rooms.createdAt,
          editCode: editCodes.code,
          viewCode: viewCodes.code,
          used: usedRoom,
        })
        .from(rooms)
        .leftJoin(
          editCodes,
          and(eq(editCodes.roomId, rooms.id), eq(editCodes.mode, "edit")),
        )
        .leftJoin(
          viewCodes,
          and(eq(viewCodes.roomId, rooms.id), eq(viewCodes.mode, "view")),
        )
        .where(and(...conditions))
        .orderBy(desc(rooms.createdAt), desc(rooms.id))
        .limit(query.limit + 1)
        .all();
      const page = rows.slice(0, query.limit);
      const last = page.at(-1);
      return {
        items: page.map((row) => ({
          kind: "room" as const,
          id: row.id,
          name: row.name,
          createdAt: row.createdAt,
          editCode: row.editCode,
          viewCode: row.viewCode,
          used: Boolean(row.used),
        })),
        nextCursor:
          rows.length > query.limit && last
            ? encodeCursor({ createdAt: last.createdAt, id: last.id })
            : null,
      };
    },
    remove(id, actor) {
      db.transaction((tx) => {
        const row = tx
          .select({ name: rooms.name })
          .from(rooms)
          .where(and(eq(rooms.id, id), standaloneRoom))
          .get();
        if (!row) throw notFound("이미 없는 항목입니다.");
        recordDeletion(tx, {
          occurredAt: deps.now(),
          kind: "room",
          id,
          name: row.name,
          clientKey: actor.clientKey,
        });
        // 참가자·경기·세트·실시간 셀·명령 로그·대진·접근 코드는 ON DELETE CASCADE로 함께 지워진다.
        tx.delete(rooms).where(eq(rooms.id, id)).run();
      });
    },
    disconnect(id) {
      return deps.realtime.evictRoom(id);
    },
    usage(now) {
      const samples = db
        .select({ createdAt: rooms.createdAt, used: usedRoom })
        .from(rooms)
        .where(and(standaloneRoom, gte(rooms.createdAt, usageWindowStart(now))))
        .all();
      return bucketUsage(
        samples.map((sample) => ({
          createdAt: sample.createdAt,
          used: Boolean(sample.used),
        })),
        now,
      );
    },
  };
}
