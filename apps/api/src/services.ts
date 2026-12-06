import type { accessResolveResponseSchema } from "@ttscore/protocol/http/internal";
import type { z } from "zod";
import { findCompetitionAccess } from "./competitions/repository.ts";
import { createCompetitionService } from "./competitions/service.ts";
import type { Db } from "./db/client.ts";
import { notFound } from "./errors.ts";
import { findEventAccess } from "./events/repository.ts";
import { createEventService } from "./events/service.ts";
import type { Notifier } from "./notify.ts";
import { findRoomAccess } from "./rooms/repository.ts";
import { createRoomService } from "./rooms/service.ts";

export type AccessResolveResponse = z.infer<typeof accessResolveResponseSchema>;

export type ServiceDeps = {
  db: Db;
  notifier: Notifier;
  now?: () => number;
  onAutoAdvanceError?: (error: unknown) => void;
};

export function createServices(deps: ServiceDeps) {
  const now = deps.now ?? Date.now;
  const competitions = createCompetitionService({
    db: deps.db,
    notifier: deps.notifier,
    now,
  });
  const rooms = createRoomService({
    db: deps.db,
    now,
    competitions,
    onAutoAdvanceError:
      deps.onAutoAdvanceError ??
      ((error) => console.warn("대회 자동 진행 실패", error)),
  });
  const events = createEventService({
    db: deps.db,
    notifier: deps.notifier,
    now,
  });

  return {
    rooms,
    events,
    competitions,
    /** 22자 접근 코드를 리소스 종류·ID·권한으로 바꾼다. */
    resolveAccess(code: string): AccessResolveResponse {
      const room = findRoomAccess(deps.db, code);
      if (room)
        return { kind: "room", resourceId: room.roomId, mode: room.mode };
      const competition = findCompetitionAccess(deps.db, code);
      if (competition) {
        return {
          kind: "competition",
          resourceId: competition.competitionId,
          mode: competition.mode,
        };
      }
      const event = findEventAccess(deps.db, code);
      if (event) {
        return { kind: "event", resourceId: event.eventId, mode: event.mode };
      }
      throw notFound("접근 코드를 찾을 수 없습니다.");
    },
  };
}

export type Services = ReturnType<typeof createServices>;
