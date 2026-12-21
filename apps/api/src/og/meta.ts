import { eventsAndCompetitionsEnabled as defaultEventsAndCompetitionsEnabled } from "@ttscore/protocol/feature-flags";
import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import type { Executor } from "../db/client.ts";
import {
  competitionAccessCodes,
  competitions,
  eventAccessCodes,
  events,
  roomAccessCodes,
  rooms,
} from "../db/schema.ts";

export type RouteMeta = {
  status: 200 | 404;
  title: string;
  description: string;
  /** canonical·og:url 경로. 편집 링크는 읽기 링크 경로를 쓴다. */
  canonicalPath: string;
  noindex: boolean;
};

const siteName = "TTScore";
const codePattern = /^[A-Za-z0-9_-]{22}$/;
const defaultDescription =
  "링크를 공유하고 각자 결과를 입력하면 현황표와 순위가 실시간으로 모입니다.";

const roomViewCodes = alias(roomAccessCodes, "room_view_codes");
const eventViewCodes = alias(eventAccessCodes, "event_view_codes");
const competitionViewCodes = alias(
  competitionAccessCodes,
  "competition_view_codes",
);

function notFoundMeta(pathname: string): RouteMeta {
  return {
    status: 404,
    title: `페이지를 찾을 수 없습니다 · ${siteName}`,
    description: defaultDescription,
    canonicalPath: pathname,
    noindex: true,
  };
}

function resourceMeta(input: {
  name: string;
  kind?: string;
  mode: "edit" | "view";
  canonicalPath: string;
  description: string;
}): RouteMeta {
  return {
    status: 200,
    title: input.kind
      ? `${input.name} · ${input.kind} · ${siteName}`
      : `${input.name} · ${siteName}`,
    description: input.description,
    canonicalPath: input.canonicalPath,
    noindex: input.mode === "edit",
  };
}

/** 경로마다 PK 조회 한 번으로 head 메타데이터를 정한다. */
export function resolveRouteMeta(
  ex: Executor,
  pathname: string,
  options: { eventsAndCompetitionsEnabled?: boolean } = {},
): RouteMeta {
  const wipEnabled =
    options.eventsAndCompetitionsEnabled ?? defaultEventsAndCompetitionsEnabled;
  if (pathname === "/" || pathname === "") {
    return {
      status: 200,
      title: `${siteName} · 탁구 현황판`,
      description: defaultDescription,
      canonicalPath: "/",
      noindex: false,
    };
  }
  if (pathname === "/changelog" || pathname === "/changelog/") {
    return {
      status: 200,
      title: `변경 이력 · ${siteName}`,
      description: "TTScore의 버전별 변경 사항을 확인하세요.",
      canonicalPath: "/changelog",
      noindex: false,
    };
  }
  if (pathname === "/admin" || pathname === "/admin/") {
    return {
      status: 200,
      title: `관리 · ${siteName}`,
      description: defaultDescription,
      canonicalPath: "/admin",
      noindex: true,
    };
  }
  if (pathname === "/create" || pathname === "/create/") {
    return {
      status: 200,
      title: `만들기 · ${siteName}`,
      description: "참가자와 규칙을 정해 새 시합을 만듭니다.",
      canonicalPath: "/create",
      noindex: false,
    };
  }

  const segments = pathname.split("/").filter(Boolean);
  const [section, code, ...rest] = segments;
  if (!code || !codePattern.test(code)) return notFoundMeta(pathname);

  if (section === "r") {
    const row = ex
      .select({
        name: rooms.name,
        mode: roomAccessCodes.mode,
        viewCode: roomViewCodes.code,
      })
      .from(roomAccessCodes)
      .innerJoin(rooms, eq(rooms.id, roomAccessCodes.roomId))
      .innerJoin(
        roomViewCodes,
        and(eq(roomViewCodes.roomId, rooms.id), eq(roomViewCodes.mode, "view")),
      )
      .where(eq(roomAccessCodes.code, code))
      .get();
    if (!row) return notFoundMeta(pathname);
    const suffix = rest.length > 0 ? `/${rest.join("/")}` : "";
    return resourceMeta({
      name: row.name,
      mode: row.mode,
      canonicalPath: `/r/${row.viewCode}${suffix}`,
      description: `${row.name} 현황표와 순위를 실시간으로 확인하세요.`,
    });
  }
  if (rest.length > 0) return notFoundMeta(pathname);
  if (section === "e") {
    if (!wipEnabled) return notFoundMeta(pathname);
    const row = ex
      .select({
        name: events.name,
        mode: eventAccessCodes.mode,
        viewCode: eventViewCodes.code,
      })
      .from(eventAccessCodes)
      .innerJoin(events, eq(events.id, eventAccessCodes.eventId))
      .innerJoin(
        eventViewCodes,
        and(
          eq(eventViewCodes.eventId, events.id),
          eq(eventViewCodes.mode, "view"),
        ),
      )
      .where(eq(eventAccessCodes.code, code))
      .get();
    if (!row) return notFoundMeta(pathname);
    return resourceMeta({
      name: row.name,
      kind: "행사",
      mode: row.mode,
      canonicalPath: `/e/${row.viewCode}`,
      description: `${row.name} 행사의 대회 진행 현황을 확인하세요.`,
    });
  }
  if (section === "c") {
    if (!wipEnabled) return notFoundMeta(pathname);
    const row = ex
      .select({
        name: competitions.name,
        mode: competitionAccessCodes.mode,
        viewCode: competitionViewCodes.code,
      })
      .from(competitionAccessCodes)
      .innerJoin(
        competitions,
        eq(competitions.id, competitionAccessCodes.competitionId),
      )
      .innerJoin(
        competitionViewCodes,
        and(
          eq(competitionViewCodes.competitionId, competitions.id),
          eq(competitionViewCodes.mode, "view"),
        ),
      )
      .where(eq(competitionAccessCodes.code, code))
      .get();
    if (!row) return notFoundMeta(pathname);
    return resourceMeta({
      name: row.name,
      kind: "대회",
      mode: row.mode,
      canonicalPath: `/c/${row.viewCode}`,
      description: `${row.name} 대회 대진과 진행 상황을 확인하세요.`,
    });
  }
  return notFoundMeta(pathname);
}
