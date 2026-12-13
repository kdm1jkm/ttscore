import type { InternalNotifyBody } from "@ttscore/protocol/http/internal";
import { RoomActor, type RoomActorDeps } from "./actor.ts";

/** 방이 영구 삭제되어 접속을 닫는다. 클라이언트는 다시 연결하지 않는다. */
export const roomDeletedCloseCode = 4004;

export type RoomActorRegistryDeps = Omit<RoomActorDeps, "roomId" | "onUnload">;

/** roomId별 actor 하나. 첫 room socket에서 만들고 idle이면 스스로 내린다. */
export class RoomActorRegistry {
  private readonly actors = new Map<string, RoomActor>();
  private readonly deps: RoomActorRegistryDeps;

  constructor(deps: RoomActorRegistryDeps) {
    this.deps = deps;
  }

  get size() {
    return this.actors.size;
  }

  get(roomId: string) {
    return this.actors.get(roomId);
  }

  getOrCreate(roomId: string) {
    const existing = this.actors.get(roomId);
    if (existing && !existing.isUnloaded) return existing;
    const actor = new RoomActor({
      ...this.deps,
      roomId,
      onUnload: (unloaded) => {
        if (this.actors.get(roomId) === unloaded) this.actors.delete(roomId);
      },
    });
    this.actors.set(roomId, actor);
    return actor;
  }

  all() {
    return [...this.actors.values()];
  }

  /** 관리 패널용 현황: 접속이 하나 이상인 방 수와 방 접속 수 합계. */
  stats() {
    let openRooms = 0;
    let connections = 0;
    for (const actor of this.actors.values()) {
      if (actor.connectionCount === 0) continue;
      openRooms += 1;
      connections += actor.connectionCount;
    }
    return { openRooms, connections };
  }

  /**
   * 영구 삭제된 방의 actor를 내린다. 대기 중 작업을 버리고 접속을 4004로 닫는다.
   * 닫은 접속 수를 돌려준다. actor가 없으면 0이다.
   */
  evict(roomId: string) {
    const actor = this.actors.get(roomId);
    if (!actor) return 0;
    this.actors.delete(roomId);
    const evicted = actor.connectionCount;
    actor.abortPending();
    actor.closeAll(roomDeletedCloseCode, "room deleted");
    actor.dispose();
    return evicted;
  }

  /**
   * 행사·대회 알림. 대회 소유 경기방은 대회 진행(다음 라운드 배정 등)으로 바뀔 수 있으므로
   * 해당 대회에 속한 actor를 다시 hydrate한다.
   */
  onNotify(body: InternalNotifyBody, exceptRoomId?: string) {
    const competitionIds = new Set(
      [body.resource, ...(body.alsoTo ?? [])]
        .filter((resource) => resource.kind === "competition")
        .map((resource) => resource.id),
    );
    if (competitionIds.size === 0) return;
    for (const actor of this.actors.values()) {
      if (actor.roomId === exceptRoomId) continue;
      const competitionId = actor.competitionId;
      if (competitionId && competitionIds.has(competitionId)) {
        actor.requestRehydrate();
      }
    }
  }
}
