import {
  isUuidV7String,
  createBrowserUuidV7String as uuid,
} from "@ttscore/domain/lib/uuid-v7";
import type { PointChange, PointOp } from "@ttscore/domain/room/live-score";
import {
  type RoomClientMessage,
  type RoomCommandInput,
  roomClientMessageSchema,
} from "@ttscore/protocol/ws/client";
import { roomServerMessageSchema } from "@ttscore/protocol/ws/server";
import {
  openRealtimeSocket,
  roomDeletedCloseCode,
} from "../../../lib/realtime-socket.ts";
import type { RoomSyncStore } from "./room-sync-store.ts";

type PresenceInput = Omit<Extract<RoomClientMessage, { t: "presence" }>, "t">;
type ServerOp = Omit<Extract<RoomClientMessage, { t: "server" }>, "t" | "opId">;
export function createRoomWsClient(store: RoomSyncStore) {
  const waiting = new Map<
    string,
    {
      resolve: () => void;
      reject: (error: Error) => void;
      message: RoomClientMessage;
    }
  >();
  let transport: ReturnType<typeof openRealtimeSocket> | undefined;
  let terminal = false,
    ready = false,
    throttle = 0;
  let presence: PresenceInput = { view: "status" };
  function fail() {
    terminal = true;
    for (const [id, p] of waiting) {
      const message = "연결이 종료되었습니다.";
      store.getState().handleNack({
        t: "nack",
        ref: id,
        code: "conflict",
        message,
        retryable: false,
      });
      p.reject(new Error(message));
    }
    waiting.clear();
  }
  function start() {
    terminal = false;
    const key = "ttscore:client:v1";
    let clientId = uuid();
    try {
      const saved = sessionStorage.getItem(key);
      if (saved && isUuidV7String(saved)) clientId = saved;
      sessionStorage.setItem(key, clientId);
    } catch {}
    transport = openRealtimeSocket(`/rt/rooms/${store.getState().roomId}`, {
      open() {
        const { epoch, seq, code } = store.getState();
        transport?.send({
          t: "hello",
          v: 1,
          code,
          clientId,
          presence,
          ...(epoch ? { resume: { epoch, seq } } : {}),
        });
      },
      closed(stop, code) {
        ready = false;
        if (code === roomDeletedCloseCode) store.setState({ removed: true });
        store
          .getState()
          .setConnection(
            stop || !navigator.onLine ? "offline" : "reconnecting",
          );
        if (stop) fail();
      },
      message(data) {
        const m = roomServerMessageSchema.parse(data),
          s = store.getState();
        switch (m.t) {
          case "welcome":
            ready = true;
            transport?.welcomed();
            s.setConnection("live");
            for (const p of waiting.values()) transport?.send(p.message);
            break;
          case "key":
            s.applyKeyframe(m);
            break;
          case "d":
            if (!s.applyDelta(m))
              transport?.send({ t: "resync", fromSeq: s.seq });
            break;
          case "ack":
            s.handleAck(m);
            waiting.get(m.ref)?.resolve();
            waiting.delete(m.ref);
            break;
          case "nack":
            s.handleNack(m);
            waiting.get(m.ref)?.reject(new Error(m.message));
            waiting.delete(m.ref);
            break;
          case "notice":
            store.setState({ notice: m.code });
            break;
          case "presence":
            s.applyPresence(m);
            break;
          case "pong":
            transport?.pong();
            break;
        }
      },
    });
    return () => {
      ready = false;
      transport?.dispose();
      transport = undefined;
      clearTimeout(throttle);
      throttle = 0;
      fail();
    };
  }
  async function submit(id: string, msg: RoomClientMessage) {
    if (terminal || store.getState().access !== "edit")
      throw new Error("편집할 수 없습니다.");
    roomClientMessageSchema.parse(msg);
    const s = store.getState();
    if (msg.t === "point") s.enqueueLocalPoint(msg);
    if (msg.t === "cmd") s.enqueueCmd(id, msg.cmd);
    return new Promise<void>((resolve, reject) => {
      waiting.set(id, { resolve, reject, message: msg });
      if (ready) transport?.send(msg);
    });
  }
  const actions = {
    sendPoint(op: Omit<PointOp, "opId">) {
      const opId = uuid();
      return submit(opId, { t: "point", ...op, opId });
    },
    sendCommand(cmd: RoomCommandInput) {
      const cmdId = uuid();
      return submit(cmdId, { t: "cmd", cmdId, cmd });
    },
    sendServer(op: ServerOp) {
      const opId = uuid();
      return submit(opId, { t: "server", ...op, opId });
    },
    updatePresence(next: PresenceInput) {
      presence = next;
      if (throttle) return;
      throttle = window.setTimeout(() => {
        throttle = 0;
        if (ready) transport?.send({ t: "presence", ...presence });
      }, 500);
    },
  };
  async function editScores(
    matchId: string,
    changes: PointChange[],
    onApplied?: (changes: PointChange[]) => void,
  ) {
    const { confirmed } = store.getState();
    const match = confirmed.matches.find((m) => m.id === matchId);
    if (!match) throw new Error("경기를 찾을 수 없습니다.");
    const count =
      match.status === "completed" || match.status === "corrected"
        ? Infinity
        : (confirmed.live[matchId]?.committedSetCount ?? match.sets.length);
    const committed = changes.filter((c) => c.setIndex < count),
      live = changes.filter((c) => c.setIndex >= count);
    if (committed.length) {
      await actions.sendCommand({
        type: "match.sets.correct",
        matchId,
        opId: uuid(),
        changes: committed,
      });
      onApplied?.(committed);
    }
    if (live.length) {
      await actions.sendPoint({ matchId, changes: live });
      onApplied?.(live);
    }
  }
  return { start, actions: { ...actions, editScores } };
}
