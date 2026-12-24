import { randomInt as cryptoRandomInt } from "node:crypto";
import { DomainError, isDomainError } from "@ttscore/domain/errors";
import {
  createBrowserUuidV7String,
  isUuidV7String,
} from "@ttscore/domain/lib/uuid-v7";
import type { ServeSide } from "@ttscore/domain/match/serve";
import { initialServerAt } from "@ttscore/domain/match/snapshot";
import {
  applyRoomChanges,
  type RoomChange,
} from "@ttscore/domain/room/changes";
import { effectiveScoringRule } from "@ttscore/domain/room/commands";
import type {
  RoomDocument,
  RoomDocumentMatch,
} from "@ttscore/domain/room/document";
import {
  applyPointOp,
  committedSetsOf,
  completedPrefixAfter,
  type LiveMatch,
  liveMatchFromDocument,
  liveMatchStatus,
  liveServeOffset,
  matchStartingScore,
  type PointChange,
  pointOpDigest,
  reconcileLiveMatch,
  setLiveInitialServer,
} from "@ttscore/domain/room/live-score";
import { roomMessages } from "@ttscore/domain/room/messages";
import { projectRoomState } from "@ttscore/domain/room/projection";
import type { ErrorCode } from "@ttscore/protocol/errors";
import type {
  InternalLiveFlushBody,
  InternalRoomCommandBody,
  InternalRoomCommandResponse,
  InternalRoomStateResponse,
  internalInvalidateTargetSchema,
} from "@ttscore/protocol/http/internal";
import type { RoomClientMessage } from "@ttscore/protocol/ws/client";
import type { Presence } from "@ttscore/protocol/ws/room-state";
import type { RoomDelta, RoomServerMessage } from "@ttscore/protocol/ws/server";
import type { z } from "zod";
import type { ApiClient } from "../api-client.ts";
import type { RealtimeConfig } from "../config.ts";
import type { Connection, Logger } from "../connection.ts";
import { DeltaRing, type DeltaRingOptions } from "./delta-ring.ts";

export type InvalidateTarget = z.infer<typeof internalInvalidateTargetSchema>;

type HelloMessage = Extract<RoomClientMessage, { t: "hello" }>;
type PointMessage = Extract<RoomClientMessage, { t: "point" }>;
type ServerMessage = Extract<RoomClientMessage, { t: "server" }>;
type DurableCommand = InternalRoomCommandBody["command"];

type DurableJob =
  | {
      kind: "command";
      conn?: Connection;
      ref: string;
      commandId: string;
      command: DurableCommand;
    }
  | { kind: "commit"; matchId: string; commandId: string }
  | { kind: "rehydrate" };

type Member = { conn: Connection; presence: Presence };

export type RoomActorDeps = {
  roomId: string;
  api: ApiClient;
  config: Pick<
    RealtimeConfig,
    | "keyframeEvery"
    | "actorIdleTtlMs"
    | "liveFlushDebounceMs"
    | "liveFlushMaxWaitMs"
    | "liveFlushSafetyMs"
  >;
  log: Logger;
  /** 명령 응답의 invalidate[]를 행사·대회 채널로 내보낸다. */
  publishInvalidation(
    target: InvalidateTarget,
    revision: number,
    fromRoomId: string,
  ): void;
  onUnload(actor: RoomActor): void;
  randomInt?: (max: number) => number;
  /** 일시 실패 재시도 간격(같은 commandId). */
  retryDelaysMs?: readonly number[];
  /** 내부 set.commit이 계속 실패할 때의 재시도 간격. */
  delayedRetryMs?: number;
  now?: () => number;
  /** delta ring 크기 제한(테스트용). */
  ring?: DeltaRingOptions;
};

const highWaterBytes = 1_048_576;
const lowWaterBytes = 65_536;
const drainCheckMs = 250;
const recentServerOpCapacity = 256;

/**
 * L1에 저장된 이전 epoch보다 사전순으로 항상 큰 epoch를 만든다.
 * 같은 ms 재시작이나 시계 역행에서도 write-behind가 침묵 거절되지 않도록 보장한다.
 */
export function nextMonotonicEpoch(
  previous: string | null,
  nowMs: number,
): string {
  const candidate = createBrowserUuidV7String(new Date(nowMs));
  if (previous === null || candidate > previous) return candidate;
  if (isUuidV7String(previous)) {
    const prevMs = Number.parseInt(
      previous.slice(0, 8) + previous.slice(9, 13),
      16,
    );
    const bumped = createBrowserUuidV7String(
      new Date(Math.max(nowMs, prevMs + 1)),
    );
    if (bumped > previous) return bumped;
  }
  if (previous.length < 64) return `${previous}~`;
  for (let index = previous.length - 1; index >= 0; index -= 1) {
    const code = previous.charCodeAt(index);
    if (code < 0x7e) {
      return `${previous.slice(0, index)}${String.fromCharCode(code + 1)}`;
    }
  }
  return candidate;
}

/**
 * 경기방 하나의 단일 스레드 actor.
 * - live lane(Path A): 세트 안 점수 진행을 await 없이 즉시 적용·전파하고 L1에 write-behind한다.
 * - durable lane(Path B): 영속 명령을 FIFO로 하나씩 L1에 보내고 결과 변경을 전파한다.
 * 모든 상태 변화는 seq를 올리는 delta 또는 keyframe으로 전파된다(video codec 모델).
 */
export class RoomActor {
  readonly roomId: string;
  private _epoch: string;
  private liveEpoch: string;
  private readonly deps: RoomActorDeps;
  private readonly randomInt: (max: number) => number;
  private readonly now: () => number;

  private status: "hydrating" | "ready" | "failed" | "unloaded" = "hydrating";
  private hydrated: Promise<boolean>;
  private pendingJoins: Array<{ conn: Connection; hello: HelloMessage }> = [];

  private doc!: RoomDocument;
  private revision = 0;
  private competition: InternalRoomStateResponse["competition"];
  private live = new Map<string, LiveMatch>();
  /** set.commit 응답을 기다리는 동안 낙관적으로 올린 확정 세트 수. */
  private committing = new Map<
    string,
    { count: number; matchComplete: boolean }
  >();
  private recentServerOps = new Map<string, true>();

  private seq = 0;
  private deltasSinceKey = 0;
  private readonly ring: DeltaRing;
  private keyCache: { seq: number; json: string; bytes: number } | undefined;

  private members = new Map<string, Member>();
  private drainTimer: NodeJS.Timeout | undefined;

  private queue: DurableJob[] = [];
  private laneRunning = false;
  private queuedCommits = new Set<string>();
  private laneWaiters: Array<() => void> = [];
  private aborted = false;
  private waits = new Set<{ timer: NodeJS.Timeout; resolve: () => void }>();

  private dirty = new Set<string>();
  private liveVersion = 0;
  private firstDirtyAt: number | undefined;
  private flushTimer: NodeJS.Timeout | undefined;
  private flushing: Promise<void> | undefined;
  private flushingIds: string[] = [];
  private idleTimer: NodeJS.Timeout | undefined;

  constructor(deps: RoomActorDeps) {
    this.deps = deps;
    this.roomId = deps.roomId;
    this.randomInt = deps.randomInt ?? ((max) => cryptoRandomInt(max));
    this.now = deps.now ?? Date.now;
    this._epoch = createBrowserUuidV7String(new Date(this.now()));
    this.liveEpoch = this._epoch;
    this.ring = new DeltaRing(deps.ring);
    this.hydrated = this.hydrate();
  }

  // ───────────────────────── 조회 ─────────────────────────

  get epoch() {
    return this._epoch;
  }

  get connectionCount() {
    return this.members.size;
  }

  get currentSeq() {
    return this.seq;
  }

  get currentRevision() {
    return this.revision;
  }

  get competitionId() {
    return this.competition?.id;
  }

  get isUnloaded() {
    return this.status === "unloaded";
  }

  get pendingFlush() {
    return this.dirty.size;
  }

  whenHydrated() {
    return this.hydrated;
  }

  // ───────────────────────── hydration ─────────────────────────

  private async hydrate() {
    const result = await this.deps.api.getRoomState(this.roomId);
    if (this.isUnloaded) return false;
    if (!result.ok) {
      this.deps.log.warn("경기방 hydration 실패", {
        roomId: this.roomId,
        error: result.message,
      });
      this.status = "failed";
      for (const { conn } of this.pendingJoins) {
        conn.close(1011, "hydration failed");
      }
      this.pendingJoins = [];
      this.unload();
      return false;
    }
    this.applyHydration(result.value, true);
    this.status = "ready";
    const joins = this.pendingJoins;
    this.pendingJoins = [];
    for (const { conn, hello } of joins) {
      if (conn.phase !== "closed") this.join(conn, hello);
    }
    this.scheduleIdle();
    return true;
  }

  private applyHydration(state: InternalRoomStateResponse, initial: boolean) {
    this.doc = state.doc;
    this.revision = state.revision;
    this.competition = state.competition;
    if (initial) {
      this._epoch = nextMonotonicEpoch(state.liveEpoch, this.now());
      this.liveEpoch = this._epoch;
      this.live = new Map(
        state.live.map((match) => [match.matchId, structuredClone(match)]),
      );
      this.liveVersion = 0;
    } else {
      if (state.liveEpoch === this.liveEpoch) {
        this.liveVersion = Math.max(this.liveVersion, state.liveVersion);
      } else if (state.liveEpoch !== null && state.liveEpoch > this.liveEpoch) {
        this.deps.log.warn("re-hydrate 중 live epoch 역전 감지", {
          roomId: this.roomId,
          actorEpoch: this.liveEpoch,
          serverEpoch: state.liveEpoch,
        });
        this.liveEpoch = nextMonotonicEpoch(state.liveEpoch, this.now());
        this.liveVersion = 0;
      }
      this.reconcileLive();
    }
    this.keyCache = undefined;
  }

  // ───────────────────────── 연결 ─────────────────────────

  /** 인증된 hello. hydration 전이면 줄을 세운다. */
  join(conn: Connection, hello: HelloMessage) {
    if (this.status === "hydrating") {
      this.pendingJoins.push({ conn, hello });
      return;
    }
    if (this.status !== "ready") {
      conn.close(1011, "room unavailable");
      return;
    }
    this.cancelIdle();
    const presence: Presence = {
      connId: conn.connId,
      clientId: hello.clientId,
      access: conn.access ?? "view",
      view: hello.presence?.view ?? "status",
      ...(hello.presence?.matchId ? { matchId: hello.presence.matchId } : {}),
      since: this.now(),
    };
    this.members.set(conn.connId, { conn, presence });
    conn.phase = "ready";
    conn.send({
      t: "welcome",
      connId: conn.connId,
      access: presence.access,
      epoch: this.epoch,
      serverTime: this.now(),
    } satisfies RoomServerMessage);
    this.broadcastControl({ t: "presence", joined: [presence] }, conn.connId);
    this.syncConnection(conn, hello.resume, true);
    const inbox = conn.inbox;
    conn.inbox = [];
    for (const message of inbox) {
      this.handle(conn, message as RoomClientMessage);
    }
  }

  leave(conn: Connection) {
    this.pendingJoins = this.pendingJoins.filter(
      (entry) => entry.conn !== conn,
    );
    if (!this.members.delete(conn.connId)) return;
    this.broadcastControl({ t: "presence", left: [conn.connId] });
    this.scheduleIdle();
  }

  handle(conn: Connection, message: RoomClientMessage) {
    if (!this.members.has(conn.connId)) return;
    switch (message.t) {
      case "resync":
        this.syncConnection(
          conn,
          { epoch: this.epoch, seq: message.fromSeq },
          false,
        );
        return;
      case "point":
        this.handlePoint(conn, message);
        return;
      case "server":
        this.handleServer(conn, message);
        return;
      case "cmd":
        if (conn.access !== "edit") {
          this.nack(conn, message.cmdId, "read_only", "보기 전용 링크입니다.");
          return;
        }
        this.enqueue({
          kind: "command",
          conn,
          ref: message.cmdId,
          commandId: message.cmdId,
          command: message.cmd,
        });
        return;
      case "presence": {
        const member = this.members.get(conn.connId);
        if (!member) return;
        const { matchId: _previous, ...rest } = member.presence;
        member.presence = {
          ...rest,
          view: message.view,
          ...(message.matchId ? { matchId: message.matchId } : {}),
        };
        this.broadcastControl({ t: "presence", updated: [member.presence] });
        return;
      }
      case "hello":
      case "ping":
        return;
    }
  }

  /** 재접속·resync. 같은 epoch의 끊긴 구간이 ring에 있고 keyframe보다 작으면 delta만 재생한다. */
  private syncConnection(
    conn: Connection,
    resume: { epoch: string; seq: number } | undefined,
    hello: boolean,
  ) {
    if (!resume || resume.epoch !== this.epoch || resume.seq > this.seq) {
      this.sendSequenced(conn, this.keyFrame());
      return;
    }
    if (resume.seq === this.seq) {
      if (hello) {
        conn.send({
          t: "presence",
          joined: this.presenceList(),
        } satisfies RoomServerMessage);
      }
      return;
    }
    const covered = this.ring.covers(resume.seq + 1, this.seq);
    if (covered && covered.bytes <= this.keyBytes()) {
      for (const entry of covered.entries) {
        this.sendSequenced(conn, entry.json);
      }
      if (hello) {
        conn.send({
          t: "presence",
          joined: this.presenceList(),
        } satisfies RoomServerMessage);
      }
      return;
    }
    this.sendSequenced(conn, this.keyFrame());
  }

  // ───────────────────────── live lane (Path A) ─────────────────────────

  private liveGuard(
    conn: Connection,
    ref: string,
    matchId: string,
  ): RoomDocumentMatch | undefined {
    if (conn.access !== "edit") {
      this.nack(conn, ref, "read_only", "보기 전용 링크입니다.");
      return undefined;
    }
    if (this.doc.room.phase === "completed") {
      this.nack(conn, ref, "room_closed", "종료되었습니다.");
      return undefined;
    }
    if (this.doc.room.scoreMode !== "detailed") {
      this.nack(conn, ref, "validation", "세부 점수 방식이 아닙니다.");
      return undefined;
    }
    const match = this.doc.matches.find(
      (candidate) => candidate.id === matchId,
    );
    if (!match) {
      this.nack(conn, ref, "match_not_found", "경기를 찾을 수 없습니다.");
      return undefined;
    }
    return match;
  }

  /** 확정(또는 확정 중) 세트 수. */
  private optimisticCommittedSetCount(match: RoomDocumentMatch) {
    const live = this.live.get(match.id);
    if (live) return live.committedSetCount;
    return committedSetsOf(match, effectiveScoringRule(this.doc)).length;
  }

  private isFinal(match: RoomDocumentMatch) {
    return (
      match.status === "completed" ||
      match.status === "corrected" ||
      this.committing.get(match.id)?.matchComplete === true
    );
  }

  private handlePoint(conn: Connection, message: PointMessage) {
    const match = this.liveGuard(conn, message.opId, message.matchId);
    if (!match) return;
    const rule = effectiveScoringRule(this.doc);
    if (message.changes.some((change) => change.setIndex >= rule.bestOfSets)) {
      this.nack(
        conn,
        message.opId,
        "validation",
        "세트 번호가 범위를 벗어났습니다.",
      );
      return;
    }
    // 확정 경계를 넘긴 직후 같은 득점이 재전송되어 정정 명령으로 바뀌지 않게 한다.
    const previous = this.live.get(match.id);
    if (previous?.appliedOpIds.includes(message.opId)) {
      const digest = previous.appliedOpDigests[message.opId];
      if (digest !== undefined && digest !== pointOpDigest(message)) {
        this.nack(
          conn,
          message.opId,
          "conflict",
          roomMessages.conflictingOperation,
        );
      } else this.ack(conn, { ref: message.opId, seq: this.seq });
      return;
    }
    if (
      this.isFinal(match) ||
      message.changes.some(
        (change) => change.setIndex < this.optimisticCommittedSetCount(match),
      )
    ) {
      // 확정 세트 정정은 durable lane에서 진행 중인 set.commit 뒤에 실행한다.
      this.enqueue({
        kind: "command",
        conn,
        ref: message.opId,
        commandId: message.opId,
        command: {
          type: "match.sets.correct",
          matchId: message.matchId,
          opId: message.opId,
          changes: message.changes,
        },
      });
      return;
    }

    const base = previous ?? liveMatchFromDocument(this.doc, match, rule);
    if (!base) {
      this.nack(
        conn,
        message.opId,
        "validation",
        "점수를 입력할 수 없는 경기입니다.",
      );
      return;
    }
    let applied: ReturnType<typeof applyPointOp>;
    try {
      applied = applyPointOp(base, {
        opId: message.opId,
        matchId: message.matchId,
        changes: message.changes as PointChange[],
      });
    } catch (error) {
      this.nackDomain(conn, message.opId, error);
      return;
    }
    if (applied.duplicate) {
      this.ack(conn, { ref: message.opId, seq: this.seq });
      return;
    }
    const touched = [
      ...new Set(message.changes.map((change) => change.setIndex)),
    ].sort((left, right) => left - right);
    let next = applied.match;
    const offset = liveServeOffset(committedSetsOf(match, rule), next);
    const first = touched[0];
    next = setLiveInitialServer(
      next,
      first,
      offset === undefined
        ? this.randomServe()
        : initialServerAt(offset, first),
    );
    const previousCommitted = next.committedSetCount;
    next = this.applyCompletion(match, next);
    if (
      next.committedSetCount > previousCommitted &&
      next.cells.some((cell) => cell.setIndex === next.committedSetCount) &&
      !touched.includes(next.committedSetCount)
    ) {
      touched.push(next.committedSetCount);
    }
    this.live.set(match.id, next);
    this.markDirty(match.id);
    this.onChange(this.liveDelta(next, touched, message.opId, conn.clientId));
    this.ack(conn, { ref: message.opId, seq: this.seq });
  }

  private handleServer(conn: Connection, message: ServerMessage) {
    const match = this.liveGuard(conn, message.opId, message.matchId);
    if (!match) return;
    if (this.recentServerOps.has(message.opId)) {
      this.ack(conn, { ref: message.opId, seq: this.seq });
      return;
    }
    const rule = effectiveScoringRule(this.doc);
    if (message.setIndex >= rule.bestOfSets) {
      this.nack(
        conn,
        message.opId,
        "validation",
        "세트 번호가 범위를 벗어났습니다.",
      );
      return;
    }
    if (this.isFinal(match) || this.optimisticCommittedSetCount(match) > 0) {
      if (message.action === "ensure") {
        this.ack(conn, { ref: message.opId, noop: true });
        return;
      }
      // 직렬화된 명령으로 뒤집는다. 앞선 정정이 진행 중이어도 두 번 뒤집으면 복귀한다.
      this.enqueue({
        kind: "command",
        conn,
        ref: message.opId,
        commandId: message.opId,
        command: { type: "match.serve.swap", matchId: match.id },
      });
      return;
    }
    const base =
      this.live.get(match.id) ?? liveMatchFromDocument(this.doc, match, rule);
    if (!base) {
      this.nack(
        conn,
        message.opId,
        "validation",
        "서브를 정할 수 없는 경기입니다.",
      );
      return;
    }
    const offset = liveServeOffset([], base);
    if (message.action === "ensure" && offset !== undefined) {
      this.ack(conn, { ref: message.opId, noop: true });
      return;
    }
    const serve =
      message.action === "swap"
        ? initialServerAt(!(offset ?? false), message.setIndex)
        : this.randomServe();
    let next: LiveMatch;
    try {
      next = setLiveInitialServer(base, message.setIndex, serve);
    } catch (error) {
      this.nackDomain(conn, message.opId, error);
      return;
    }
    this.rememberServerOp(message.opId);
    this.live.set(match.id, next);
    this.markDirty(match.id);
    this.onChange(
      this.liveDelta(
        next,
        next.cells.map((cell) => cell.setIndex),
        message.opId,
        conn.clientId,
      ),
    );
    this.ack(conn, { ref: message.opId, seq: this.seq });
  }

  private rememberServerOp(opId: string) {
    this.recentServerOps.set(opId, true);
    if (this.recentServerOps.size > recentServerOpCapacity) {
      const oldest = this.recentServerOps.keys().next().value;
      if (oldest !== undefined) this.recentServerOps.delete(oldest);
    }
  }

  /** live 진행으로 새로 끝난 세트가 있으면 확정 수를 낙관적으로 올리고 set.commit을 예약한다. */
  private applyCompletion(
    match: RoomDocumentMatch,
    live: LiveMatch,
  ): LiveMatch {
    const rule = effectiveScoringRule(this.doc);
    const startingScore = matchStartingScore(this.doc, match);
    const prefix = completedPrefixAfter(
      live,
      committedSetsOf(match, rule),
      rule,
      startingScore,
    );
    if (prefix.newlyCompleted.length === 0) return live;
    const count = prefix.completedSets.length;
    this.committing.set(match.id, {
      count,
      matchComplete: prefix.matchComplete,
    });
    this.enqueueCommit(match.id);
    let cells = live.cells;
    if (
      !prefix.matchComplete &&
      startingScore &&
      "playerAScore" in startingScore &&
      (startingScore.playerAScore !== 0 || startingScore.playerBScore !== 0)
    ) {
      const existing = cells.find((cell) => cell.setIndex === count);
      if (!existing) {
        cells = [
          ...cells,
          {
            setIndex: count,
            aRaw: startingScore.playerAScore,
            bRaw: startingScore.playerBScore,
          },
        ].sort((left, right) => left.setIndex - right.setIndex);
      } else if (existing.aRaw === undefined && existing.bRaw === undefined) {
        cells = cells.map((cell) =>
          cell.setIndex === count
            ? {
                ...cell,
                aRaw: startingScore.playerAScore,
                bRaw: startingScore.playerBScore,
              }
            : cell,
        );
      }
    }
    return {
      ...live,
      committedSetCount: count,
      activeSetIndex: Math.max(live.activeSetIndex, prefix.activeSetIndex),
      cells,
    };
  }

  private liveDelta(
    live: LiveMatch,
    setIndexes: number[],
    opId?: string,
    by?: string,
  ): RoomDelta {
    return {
      k: "live",
      matchId: live.matchId,
      activeSetIndex: live.activeSetIndex,
      committedSetCount: live.committedSetCount,
      cells: setIndexes.map((setIndex) => {
        const cell = live.cells.find(
          (candidate) => candidate.setIndex === setIndex,
        );
        return {
          i: setIndex,
          ...(cell?.aRaw === undefined ? {} : { a: cell.aRaw }),
          ...(cell?.bRaw === undefined ? {} : { b: cell.bRaw }),
          ...(cell?.initialServer ? { s: cell.initialServer } : {}),
        };
      }),
      status: liveMatchStatus(live, effectiveScoringRule(this.doc)),
      ...(opId ? { opId } : {}),
      ...(by ? { by } : {}),
    };
  }

  private randomServe(): ServeSide {
    return this.randomInt(2) === 0 ? "A" : "B";
  }

  // ───────────────────────── keyframe / delta engine ─────────────────────────

  private keyState() {
    if (!this.keyCache || this.keyCache.seq !== this.seq) {
      const state = projectRoomState({
        roomId: this.roomId,
        revision: this.revision,
        document: this.doc,
        live: [...this.live.values()],
      });
      const json = JSON.stringify(state);
      this.keyCache = { seq: this.seq, json, bytes: Buffer.byteLength(json) };
    }
    return this.keyCache;
  }

  private keyBytes() {
    return this.keyState().bytes;
  }

  private keyFrame() {
    const state = this.keyState();
    return `{"t":"key","epoch":${JSON.stringify(this.epoch)},"seq":${this.seq},"revision":${this.revision},"state":${state.json},"presence":${JSON.stringify(this.presenceList())}}`;
  }

  /** 상태가 바뀐 뒤 호출한다. seq를 올리고 delta(또는 너무 크면 keyframe)를 전파한다. */
  private onChange(delta: RoomDelta) {
    this.seq += 1;
    const json = JSON.stringify({
      t: "d",
      epoch: this.epoch,
      seq: this.seq,
      d: delta,
    } satisfies RoomServerMessage);
    const bytes = Buffer.byteLength(json);
    if (bytes > 2048 && bytes > 0.5 * this.keyBytes()) {
      this.ring.pushKey(this.seq);
      this.deltasSinceKey = 0;
      this.broadcastKey();
      return;
    }
    this.ring.pushDelta(this.seq, json, bytes);
    for (const { conn } of this.members.values()) {
      this.sendSequenced(conn, json);
    }
    this.deltasSinceKey += 1;
    if (this.deltasSinceKey >= this.deps.config.keyframeEvery) {
      this.deltasSinceKey = 0;
      this.broadcastKey();
    }
  }

  /** 상태를 통째로 바꾼 뒤(re-hydrate) seq를 올린 keyframe을 전파한다. */
  private sequencedKeyframe() {
    this.seq += 1;
    this.keyCache = undefined;
    this.ring.pushKey(this.seq);
    this.deltasSinceKey = 0;
    this.broadcastKey();
  }

  private broadcastKey() {
    if (this.members.size === 0) return;
    const frame = this.keyFrame();
    for (const { conn } of this.members.values()) {
      this.sendSequenced(conn, frame);
    }
  }

  private sendSequenced(conn: Connection, json: string) {
    if (!conn.open) return;
    const buffered = conn.ws.bufferedAmount;
    if (conn.stale) {
      if (buffered < lowWaterBytes) {
        conn.stale = false;
        conn.sendRaw(this.keyFrame());
      }
      return;
    }
    if (buffered > highWaterBytes) {
      conn.stale = true;
      this.ensureDrainTimer();
      return;
    }
    conn.sendRaw(json);
  }

  private ensureDrainTimer() {
    if (this.drainTimer) return;
    this.drainTimer = setInterval(() => {
      let stale = 0;
      for (const { conn } of this.members.values()) {
        if (!conn.stale) continue;
        if (conn.open && conn.ws.bufferedAmount < lowWaterBytes) {
          conn.stale = false;
          conn.sendRaw(this.keyFrame());
        } else {
          stale += 1;
        }
      }
      if (stale === 0 && this.drainTimer) {
        clearInterval(this.drainTimer);
        this.drainTimer = undefined;
      }
    }, drainCheckMs);
    this.drainTimer.unref();
  }

  private presenceList() {
    return [...this.members.values()].map((member) => member.presence);
  }

  private broadcastControl(message: RoomServerMessage, exceptConnId?: string) {
    const json = JSON.stringify(message);
    for (const { conn } of this.members.values()) {
      if (conn.connId !== exceptConnId) conn.sendRaw(json);
    }
  }

  notice(code: "durable-delayed" | "server-restarting" | "read-only") {
    this.broadcastControl({ t: "notice", code });
  }

  private ack(
    conn: Connection | undefined,
    fields: { ref: string; seq?: number; revision?: number; noop?: true },
  ) {
    conn?.send({ t: "ack", ...fields } satisfies RoomServerMessage);
  }

  private nack(
    conn: Connection | undefined,
    ref: string,
    code: ErrorCode,
    message: string,
    retryable = false,
  ) {
    conn?.send({
      t: "nack",
      ref,
      code,
      message,
      retryable,
    } satisfies RoomServerMessage);
  }

  private nackDomain(conn: Connection, ref: string, error: unknown) {
    if (isDomainError(error)) {
      this.nack(conn, ref, error.code, error.message);
      return;
    }
    this.deps.log.error("live 입력 처리 실패", error);
    this.nack(conn, ref, "internal", "입력을 처리하지 못했습니다.", true);
  }

  // ───────────────────────── durable lane (Path B) ─────────────────────────

  private enqueue(job: DurableJob) {
    if (this.isUnloaded) return;
    if (this.aborted) {
      if (job.kind === "command") {
        this.nack(
          job.conn,
          job.ref,
          "internal",
          "서버를 다시 시작하는 중입니다.",
          true,
        );
      }
      return;
    }
    this.cancelIdle();
    this.queue.push(job);
    if (!this.laneRunning) {
      // live lane의 현재 동기 처리(상태 반영·전파)가 끝난 뒤 lane을 시작한다.
      this.laneRunning = true;
      queueMicrotask(() => void this.runLane());
    }
  }

  private enqueueCommit(matchId: string) {
    if (this.queuedCommits.has(matchId)) return;
    this.queuedCommits.add(matchId);
    this.enqueue({
      kind: "commit",
      matchId,
      commandId: createBrowserUuidV7String(),
    });
  }

  /** 다른 곳에서 바뀐 정본(L1)을 다시 읽고 sequenced keyframe을 보낸다. */
  requestRehydrate() {
    if (this.status !== "ready") return;
    if (this.queue.some((job) => job.kind === "rehydrate")) return;
    this.enqueue({ kind: "rehydrate" });
  }

  private async runLane() {
    this.laneRunning = true;
    try {
      while (this.queue.length > 0 && !this.aborted) {
        if (this.status === "unloaded") break;
        const job = this.queue.shift() as DurableJob;
        if (job.kind === "commit") this.queuedCommits.delete(job.matchId);
        try {
          await this.runJob(job);
        } catch (error) {
          this.deps.log.error("durable 작업 실패", error);
          if (job.kind === "command") {
            this.nack(
              job.conn,
              job.ref,
              "internal",
              "명령을 처리하지 못했습니다.",
              true,
            );
          }
        }
      }
    } finally {
      this.laneRunning = false;
      const waiters = this.laneWaiters;
      this.laneWaiters = [];
      for (const resolve of waiters) resolve();
      this.scheduleIdle();
    }
  }

  private async runJob(job: DurableJob) {
    if (job.kind === "rehydrate") {
      await this.refresh();
      return;
    }
    await this.executeCommand(job);
  }

  private async refresh() {
    const result = await this.deps.api.getRoomState(this.roomId);
    if (this.isUnloaded) return false;
    if (!result.ok) {
      this.deps.log.warn("경기방 re-hydrate 실패", {
        roomId: this.roomId,
        error: result.message,
      });
      return false;
    }
    this.applyHydration(result.value, false);
    this.sequencedKeyframe();
    return true;
  }

  private buildCommandBody(
    job: Exclude<DurableJob, { kind: "rehydrate" }>,
  ): InternalRoomCommandBody | null {
    if (job.kind === "command") {
      return {
        commandId: job.commandId,
        expectedRevision: this.revision,
        command: job.command,
        ...(job.command.type === "room.complete"
          ? { liveSnapshot: this.liveSnapshot() }
          : {}),
      };
    }
    const match = this.doc.matches.find(
      (candidate) => candidate.id === job.matchId,
    );
    const live = this.live.get(job.matchId);
    if (
      !match ||
      !live ||
      match.status === "completed" ||
      match.status === "corrected" ||
      this.doc.room.scoreMode !== "detailed" ||
      this.doc.room.phase === "completed"
    ) {
      return null;
    }
    const rule = effectiveScoringRule(this.doc);
    const committed = committedSetsOf(match, rule);
    const prefix = completedPrefixAfter(
      live,
      committed,
      rule,
      matchStartingScore(this.doc, match),
    );
    if (prefix.completedSets.length <= committed.length) return null;
    return {
      commandId: job.commandId,
      expectedRevision: this.revision,
      // 버전은 경기방 단위다. 이전 flush가 진행 중이어도 그 입력까지 함께 보존한다.
      liveSnapshot: this.liveSnapshot(job.matchId),
      command: {
        type: "set.commit",
        matchId: job.matchId,
        sets: prefix.completedSets,
        ...(prefix.remainingSets.length
          ? { remainingSets: prefix.remainingSets }
          : {}),
        activeSetIndex: prefix.activeSetIndex,
      },
    };
  }

  private async executeCommand(
    job: Exclude<DurableJob, { kind: "rehydrate" }>,
  ) {
    const delays = this.deps.retryDelaysMs ?? [100, 400, 1600];
    let conflictRetried = false;
    let transientAttempt = 0;
    let delayedNoticeSent = false;
    while (true) {
      if (this.aborted || this.status === "unloaded") {
        if (job.kind === "command") {
          this.nack(
            job.conn,
            job.ref,
            "internal",
            "서버를 다시 시작하는 중입니다.",
            true,
          );
        } else {
          this.resetCommitting(job.matchId);
        }
        return;
      }
      const body = this.buildCommandBody(job);
      if (!body) {
        if (job.kind === "commit") this.resetCommitting(job.matchId);
        return;
      }
      const result = await this.deps.api.executeRoomCommand(this.roomId, body);
      if (this.isUnloaded) return;
      if (result.ok) {
        this.applyCommandResult(job, result.value);
        return;
      }
      if (result.kind === "conflict") {
        if (!conflictRetried) {
          conflictRetried = true;
          await this.refresh();
          continue;
        }
        if (job.kind === "command") {
          this.nack(job.conn, job.ref, "conflict", result.message, true);
        } else {
          this.resetCommitting(job.matchId);
        }
        return;
      }
      if (result.kind === "rejected") {
        if (job.kind === "command") {
          this.nack(job.conn, job.ref, result.code, result.message, false);
        } else {
          this.deps.log.warn("set.commit 거절", {
            roomId: this.roomId,
            matchId: job.matchId,
            code: result.code,
            message: result.message,
          });
          this.resetCommitting(job.matchId);
          await this.refresh();
        }
        return;
      }
      // 일시 실패: 같은 commandId로 재시도한다.
      if (transientAttempt < delays.length) {
        await this.wait(delays[transientAttempt]);
        transientAttempt += 1;
        continue;
      }
      if (job.kind === "command") {
        this.nack(
          job.conn,
          job.ref,
          "internal",
          "명령을 저장하지 못했습니다. 다시 시도해 주세요.",
          true,
        );
        return;
      }
      if (!delayedNoticeSent) {
        delayedNoticeSent = true;
        this.notice("durable-delayed");
      }
      await this.wait(this.deps.delayedRetryMs ?? 5000);
    }
  }

  private applyCommandResult(
    job: Exclude<DurableJob, { kind: "rehydrate" }>,
    response: InternalRoomCommandResponse,
  ) {
    const ref = job.kind === "command" ? job.ref : job.commandId;
    const conn = job.kind === "command" ? job.conn : undefined;
    if (response.replayed && response.revision <= this.revision) {
      if (job.kind === "command")
        this.ack(conn, { ref, revision: this.revision, noop: true });
      else this.finishCommit(job.matchId, false);
      return;
    }
    if (response.changes.length > 0) {
      let applied = true;
      try {
        this.doc = applyRoomChanges(this.doc, response.changes as RoomChange[]);
        this.revision = response.revision;
      } catch (error) {
        applied = false;
        this.deps.log.warn("L1 변경을 적용하지 못해 다시 hydrate합니다.", {
          roomId: this.roomId,
          error: error instanceof DomainError ? error.message : String(error),
        });
      }
      if (applied) {
        this.reconcileLive();
        this.onChange({
          k: "durable",
          revision: response.revision,
          changes: response.changes,
          cmdId: ref,
        });
      } else {
        this.queue.unshift({ kind: "rehydrate" });
      }
      this.ack(conn, { ref, revision: response.revision });
    } else {
      this.ack(conn, { ref, revision: response.revision, noop: true });
    }
    if (job.kind === "command" && job.command.type === "room.complete") {
      this.dirty.clear();
      this.clearFlushTimer();
    }
    if (job.kind === "commit") {
      this.finishCommit(job.matchId, response.changes.length > 0);
    }
    for (const target of response.invalidate) {
      this.deps.publishInvalidation(target, response.revision, this.roomId);
    }
  }

  private finishCommit(matchId: string, changed: boolean) {
    const live = this.live.get(matchId);
    const pending = this.committing.get(matchId);
    if (!live || !pending) return;
    const match = this.doc.matches.find(
      (candidate) => candidate.id === matchId,
    );
    if (!match) return;
    const rule = effectiveScoringRule(this.doc);
    const committed = committedSetsOf(match, rule);
    if (committed.length >= pending.count) {
      this.committing.delete(matchId);
      return;
    }
    // 확정 중에 더 많은 세트가 끝났다면 이어서 확정한다.
    const prefix = completedPrefixAfter(
      live,
      committed,
      rule,
      matchStartingScore(this.doc, match),
    );
    if (changed && prefix.completedSets.length > committed.length) {
      this.enqueueCommit(matchId);
      return;
    }
    this.resetCommitting(matchId);
  }

  /** 낙관적 확정 수를 문서 기준으로 되돌리고 클라이언트에 알린다. */
  private resetCommitting(matchId: string) {
    if (!this.committing.delete(matchId)) return;
    const live = this.live.get(matchId);
    const match = this.doc.matches.find(
      (candidate) => candidate.id === matchId,
    );
    if (!live || !match) return;
    const count = committedSetsOf(match, effectiveScoringRule(this.doc)).length;
    if (live.committedSetCount === count) return;
    const next = { ...live, committedSetCount: count };
    this.live.set(matchId, next);
    this.onChange(this.liveDelta(next, []));
  }

  /** Path B 변경 뒤 live 상태를 문서에 맞춘다. */
  private reconcileLive() {
    const rule = effectiveScoringRule(this.doc);
    const matches = new Map(this.doc.matches.map((match) => [match.id, match]));
    for (const [matchId, live] of [...this.live]) {
      const match = matches.get(matchId);
      const next = match
        ? reconcileLiveMatch(live, this.doc, match, rule)
        : undefined;
      if (!next) {
        this.live.delete(matchId);
        this.dirty.delete(matchId);
        this.committing.delete(matchId);
        continue;
      }
      const pending = this.committing.get(matchId);
      if (pending && pending.count > next.committedSetCount) {
        next.committedSetCount = pending.count;
      } else if (pending) {
        this.committing.delete(matchId);
      }
      this.live.set(matchId, next);
    }
    this.keyCache = undefined;
  }

  private wait(ms: number) {
    return new Promise<void>((resolve) => {
      const entry = {
        timer: setTimeout(() => {
          this.waits.delete(entry);
          resolve();
        }, ms),
        resolve,
      };
      entry.timer.unref();
      this.waits.add(entry);
    });
  }

  private wakeWaits() {
    for (const entry of this.waits) {
      clearTimeout(entry.timer);
      entry.resolve();
    }
    this.waits.clear();
  }

  get laneIdle() {
    return !this.laneRunning && this.queue.length === 0;
  }

  /** durable lane이 빌 때까지 기다린다. */
  drain(timeoutMs: number) {
    if (this.laneIdle) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), timeoutMs);
      timer.unref();
      this.laneWaiters.push(() => {
        clearTimeout(timer);
        resolve(true);
      });
    });
  }

  /** 종료 중: 남은 명령을 retryable nack으로 돌려주고 재시도를 멈춘다. */
  abortPending() {
    this.aborted = true;
    const queued = this.queue;
    this.queue = [];
    for (const job of queued) {
      if (job.kind === "command") {
        this.nack(
          job.conn,
          job.ref,
          "internal",
          "서버를 다시 시작하는 중입니다.",
          true,
        );
      }
    }
    this.wakeWaits();
  }

  // ───────────────────────── write-behind ─────────────────────────

  private markDirty(matchId: string) {
    this.dirty.add(matchId);
    this.liveVersion += 1;
    this.scheduleFlush();
  }

  private scheduleFlush() {
    const now = this.now();
    if (this.firstDirtyAt === undefined) this.firstDirtyAt = now;
    const { liveFlushDebounceMs, liveFlushMaxWaitMs } = this.deps.config;
    const delay = Math.max(
      0,
      Math.min(
        liveFlushDebounceMs,
        this.firstDirtyAt + liveFlushMaxWaitMs - now,
      ),
    );
    this.clearFlushTimer();
    this.flushTimer = setTimeout(() => void this.flush(), delay);
    this.flushTimer.unref();
  }

  private clearFlushTimer() {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = undefined;
  }

  private liveSnapshot(committingId?: string): InternalLiveFlushBody {
    const ids = new Set([...this.dirty, ...this.flushingIds]);
    if (committingId) ids.add(committingId);
    return {
      epoch: this.liveEpoch,
      liveVersion: this.liveVersion,
      matches: [...ids].flatMap((matchId) => {
        const live = this.live.get(matchId);
        if (!live) return [];
        return [
          {
            matchId,
            activeSetIndex: live.activeSetIndex,
            cells: live.cells.map((cell) => ({ ...cell })),
            recentOpIds: live.appliedOpIds.slice(-64),
          },
        ];
      }),
    };
  }

  /** dirty live 상태를 L1에 기록한다. 실패하면 safety 간격 뒤 다시 시도한다. */
  flush(): Promise<void> {
    if (this.flushing) {
      return this.flushing.then(() =>
        this.dirty.size > 0 ? this.flush() : undefined,
      );
    }
    if (this.dirty.size === 0) return Promise.resolve();
    this.clearFlushTimer();
    this.firstDirtyAt = undefined;
    const body = this.liveSnapshot();
    const ids = [...this.dirty];
    this.dirty.clear();
    if (body.matches.length === 0) return Promise.resolve();
    this.flushingIds = ids;
    const scheduleRetry = () => {
      for (const matchId of ids) {
        if (this.live.has(matchId)) this.dirty.add(matchId);
      }
      if (this.status !== "unloaded" && !this.aborted && !this.flushTimer) {
        this.flushTimer = setTimeout(
          () => void this.flush(),
          this.deps.config.liveFlushSafetyMs,
        );
        this.flushTimer.unref();
      }
    };
    const task = (async () => {
      const result = await this.deps.api.flushLive(this.roomId, body);
      if (result.ok) {
        if (result.value.applied) return;
        if (
          this.doc.room.phase === "completed" ||
          this.doc.room.scoreMode !== "detailed"
        ) {
          return;
        }
        const serverEpoch = result.value.liveEpoch;
        if (serverEpoch !== null && serverEpoch > this.liveEpoch) {
          this.deps.log.warn("live write-behind epoch 역전 감지", {
            roomId: this.roomId,
            actorEpoch: this.liveEpoch,
            serverEpoch,
          });
          this.liveEpoch = nextMonotonicEpoch(serverEpoch, this.now());
          this.liveVersion = Math.max(1, this.liveVersion);
          scheduleRetry();
          return;
        }
        if (
          serverEpoch === this.liveEpoch &&
          result.value.liveVersion > this.liveVersion
        ) {
          this.liveVersion = result.value.liveVersion;
        }
        return;
      }
      if (result.kind === "rejected") {
        this.deps.log.warn("live write-behind 거절", {
          roomId: this.roomId,
          message: result.message,
        });
        return;
      }
      scheduleRetry();
    })();
    this.flushing = task.finally(() => {
      this.flushing = undefined;
      this.flushingIds = [];
    });
    return this.flushing;
  }

  // ───────────────────────── 수명 ─────────────────────────

  private cancelIdle() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
  }

  private scheduleIdle() {
    if (this.status !== "ready" || this.members.size > 0) return;
    if (this.pendingJoins.length > 0) return;
    this.cancelIdle();
    this.idleTimer = setTimeout(
      () => void this.tryUnload(),
      this.deps.config.actorIdleTtlMs,
    );
    this.idleTimer.unref();
  }

  private async tryUnload() {
    this.idleTimer = undefined;
    if (this.members.size > 0 || this.status !== "ready") return;
    if (!this.laneIdle) return; // lane이 끝나면 다시 예약된다.
    if (this.dirty.size > 0 || this.flushing) {
      await this.flush();
      if (this.dirty.size > 0) {
        this.scheduleIdle();
        return;
      }
    }
    if (this.members.size > 0 || !this.laneIdle || this.status !== "ready") {
      return;
    }
    this.unload();
  }

  private unload() {
    if (this.isUnloaded) return;
    this.status = "unloaded";
    this.dispose();
    this.deps.onUnload(this);
  }

  /** 타이머를 모두 정리한다(종료·unload). */
  dispose() {
    this.cancelIdle();
    this.clearFlushTimer();
    if (this.drainTimer) clearInterval(this.drainTimer);
    this.drainTimer = undefined;
    this.wakeWaits();
  }

  closeAll(code: number, reason?: string) {
    for (const { conn } of this.members.values()) conn.close(code, reason);
    for (const { conn } of this.pendingJoins) conn.close(code, reason);
    this.pendingJoins = [];
  }
}
