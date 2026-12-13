import { applyRoomChanges } from "@ttscore/domain/room/changes";
import type { RoomDocument } from "@ttscore/domain/room/document";
import {
  applyPointOp,
  createLiveMatch,
  liveMatchFromDocument,
  liveMatchState,
  type PointOp,
  reconcileLiveMatch,
} from "@ttscore/domain/room/live-score";
import { projectRoomSnapshot } from "@ttscore/domain/room/projection";
import type { RoomSnapshot, RoomState } from "@ttscore/domain/room/types";
import type { RoomBootstrapResponse } from "@ttscore/protocol/http/rooms";
import type { RoomCommandInput } from "@ttscore/protocol/ws/client";
import type { Presence } from "@ttscore/protocol/ws/room-state";
import type { RoomServerMessage } from "@ttscore/protocol/ws/server";
import { createStore } from "zustand/vanilla";
import type { RoomConnection } from "./connection-message.ts";

type Frame<T> = Extract<RoomServerMessage, { t: T }>;
type Connection = RoomConnection;
type Metadata = Pick<
  RoomBootstrapResponse,
  "access" | "code" | "shareUrls" | "roomId"
>;
type State = Metadata & {
  epoch: string | null;
  seq: number;
  revision: number;
  confirmed: RoomState;
  snapshot: RoomSnapshot;
  pendingPoints: PointOp[];
  pendingCmds: Map<string, RoomCommandInput>;
  connection: Connection;
  presence: Presence[];
  notice: string | null;
  /** 운영자가 방을 영구 삭제해 서버가 연결을 닫았다. */
  removed: boolean;
  lastError: string | null;
  applyKeyframe: (frame: Frame<"key">) => void;
  applyDelta: (frame: Frame<"d">) => boolean;
  enqueueLocalPoint: (op: PointOp) => void;
  enqueueCmd: (id: string, cmd: RoomCommandInput) => void;
  handleAck: (frame: Frame<"ack">) => void;
  handleNack: (frame: Frame<"nack">) => void;
  applyPresence: (frame: Frame<"presence">) => void;
  setConnection: (connection: Connection) => void;
};
// 공개 상태에서 영속 변경 적용에 필요한 문서 필드만 복원한다.
function publicDocument(state: RoomState): RoomDocument {
  const { room } = state;
  const members = new Map(state.members.map((m) => [m.id, m]));
  return {
    room: {
      ...room,
      pointRule: {
        targetPoints: room.scoringRule.targetPoints,
        winBy: room.scoringRule.winBy,
      },
    },
    scheduleKind: room.scheduleKind,
    ownership: { ownershipMode: "standalone" },
    members: state.members,
    matches: state.matches.map((m) => {
      const identity = {
        id: m.id,
        roundIndex: m.round_index,
        sequenceIndex: m.sequence_index,
        playerA: {
          memberId: m.player_a_member_id,
          displayName: m.player_a_name,
          skillLevel: members.get(m.player_a_member_id)?.skillLevel ?? 10,
        },
        playerB: {
          memberId: m.player_b_member_id,
          displayName: m.player_b_name,
          skillLevel: members.get(m.player_b_member_id)?.skillLevel ?? 10,
        },
      };
      if (m.status === "completed" || m.status === "corrected")
        return {
          ...identity,
          status: m.status,
          sets: m.sets,
          ...(m.remainingSets ? { remainingSets: m.remainingSets } : {}),
        } as RoomDocument["matches"][number];
      const live = state.live[m.id];
      const sets = live
        ? m.draft?.sets.slice(0, live.committedSetCount)
        : m.draft?.sets;
      if (m.draft && sets?.length)
        return {
          ...identity,
          status: "in_progress",
          draft: {
            activeSetIndex: live?.committedSetCount ?? m.draft.activeSetIndex,
            sets,
            updatedAt: new Date(m.draft.updatedAt).toISOString(),
          },
        };
      return { ...identity, status: "scheduled" };
    }),
  };
}
export function createRoomSyncStore(boot: RoomBootstrapResponse) {
  const { access, code, roomId, shareUrls } = boot;
  const acknowledged = new Map<string, number>();
  let document = publicDocument(boot.state);
  function project(state: RoomState, points: PointOp[]) {
    const live = { ...state.live };
    for (const op of points) {
      const m = document.matches.find((m) => m.id === op.matchId);
      if (!m || m.status === "completed" || m.status === "corrected") continue;
      const base = live[m.id]
        ? createLiveMatch({ matchId: m.id, ...live[m.id] })
        : liveMatchFromDocument(document, m, state.room.scoringRule);
      if (base && op.changes.every((c) => c.setIndex >= base.committedSetCount))
        live[m.id] = liveMatchState(applyPointOp(base, op).match);
    }
    const snap = projectRoomSnapshot({
      roomId,
      revision: state.revision,
      document,
      live,
      access,
      code,
      shareUrls,
    });
    if (state.room.competition) snap.room.competition = state.room.competition;
    return snap;
  }
  return createStore<State>((set, get) => {
    function update(confirmed: RoomState, pendingPoints: PointOp[]) {
      return {
        confirmed,
        pendingPoints,
        revision: confirmed.revision,
        snapshot: project(confirmed, pendingPoints),
      };
    }
    function remove(ref: string) {
      const s = get();
      if (
        !s.pendingCmds.has(ref) &&
        !s.pendingPoints.some((p) => p.opId === ref)
      )
        return;
      const cmds = new Map(s.pendingCmds);
      cmds.delete(ref);
      set({
        ...update(
          s.confirmed,
          s.pendingPoints.filter((op) => op.opId !== ref),
        ),
        pendingCmds: cmds,
      });
    }
    return {
      access,
      code,
      roomId,
      shareUrls,
      ...update(boot.state, []),
      epoch: null,
      seq: 0,
      pendingCmds: new Map(),
      connection: "connecting",
      presence: [],
      notice: null,
      removed: false,
      lastError: null,
      applyKeyframe(f) {
        const s = get();
        const cmds = new Map(s.pendingCmds);
        const included = new Set<string>();
        for (const [id, seq] of acknowledged) {
          if (f.epoch !== s.epoch || seq <= f.seq) {
            included.add(id);
            cmds.delete(id);
            acknowledged.delete(id);
          }
        }
        document = publicDocument(f.state);
        set({
          ...update(
            f.state,
            s.pendingPoints.filter((p) => !included.has(p.opId)),
          ),
          pendingCmds: cmds,
          epoch: f.epoch,
          seq: f.seq,
          revision: f.revision,
          presence: f.presence,
        });
      },
      applyDelta(f) {
        const s = get();
        if (f.epoch !== s.epoch || f.seq !== s.seq + 1) return false;
        const d = f.d;
        const live = { ...s.confirmed.live };
        let confirmed = { ...s.confirmed, live };
        let points = s.pendingPoints;
        const cmds = new Map(s.pendingCmds);
        if (d.k === "live") {
          const cells = new Map(
            (live[d.matchId]?.cells ?? []).map((c) => [c.setIndex, c]),
          );
          for (const c of d.cells)
            cells.set(c.i, {
              ...cells.get(c.i),
              setIndex: c.i,
              ...(c.a !== undefined ? { aRaw: c.a } : {}),
              ...(c.b !== undefined ? { bRaw: c.b } : {}),
              ...(c.s ? { initialServer: c.s } : {}),
            });
          live[d.matchId] = {
            committedSetCount: d.committedSetCount,
            activeSetIndex: d.activeSetIndex,
            cells: [...cells.values()],
          };
          if (d.opId) acknowledged.delete(d.opId);
          points = points.filter((op) => op.opId !== d.opId);
        } else {
          document = applyRoomChanges(document, d.changes);
          confirmed.revision = d.revision;
          for (const change of d.changes) {
            if (
              change.kind === "match.updated" ||
              change.kind === "bracket.advanced"
            ) {
              const m = change.match;
              const next = reconcileLiveMatch(
                live[m.id]
                  ? createLiveMatch({ matchId: m.id, ...live[m.id] })
                  : undefined,
                document,
                m,
                confirmed.room.scoringRule,
              );
              if (next) live[m.id] = liveMatchState(next);
              else delete live[m.id];
            }
          }
          if (d.cmdId) {
            cmds.delete(d.cmdId);
            acknowledged.delete(d.cmdId);
          }
        }
        const { room, ...publicFields } = project(confirmed, []);
        const {
          code: _code,
          access: _access,
          shareUrls: _urls,
          shareUrl: _url,
          realtimeKey: _key,
          ...publicRoom
        } = room;
        confirmed = { ...publicFields, room: publicRoom };
        set({ ...update(confirmed, points), seq: f.seq, pendingCmds: cmds });
        return true;
      },
      enqueueLocalPoint(op) {
        const s = get();
        set({
          ...update(s.confirmed, [...s.pendingPoints, op]),
          lastError: null,
        });
      },
      enqueueCmd(id, cmd) {
        set({
          pendingCmds: new Map(get().pendingCmds).set(id, cmd),
          lastError: null,
        });
      },
      handleAck(f) {
        if (f.noop || f.seq === undefined || f.seq <= get().seq) remove(f.ref);
        else acknowledged.set(f.ref, f.seq);
      },
      handleNack(f) {
        remove(f.ref);
        set({ lastError: f.message });
      },
      applyPresence(f) {
        const all = new Map(get().presence.map((p) => [p.connId, p]));
        for (const id of f.left ?? []) all.delete(id);
        for (const p of [...(f.joined ?? []), ...(f.updated ?? [])])
          all.set(p.connId, p);
        set({ presence: [...all.values()] });
      },
      setConnection(connection) {
        set({ connection });
      },
    };
  });
}
export type RoomSyncStore = ReturnType<typeof createRoomSyncStore>;
