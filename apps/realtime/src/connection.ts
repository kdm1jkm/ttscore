import { randomBytes } from "node:crypto";
import type { AccessMode } from "@ttscore/protocol/primitives";
import { WebSocket } from "ws";
import {
  ConnectionLimiter,
  type ConnectionLimitOptions,
} from "./rate-limit.ts";

export type Logger = {
  warn(message: string, detail?: unknown): void;
  error(message: string, detail?: unknown): void;
};

export const consoleLogger: Logger = {
  warn: (message, detail) => console.warn(message, detail ?? ""),
  error: (message, detail) => console.error(message, detail ?? ""),
};

/**
 * WebSocket 하나. 인증 전(pending) → hello 처리 중(authenticating) → 참여(ready) 순서로 진행하며,
 * 참여 전에 도착한 frame은 inbox에 모았다가 참여 직후 순서대로 처리한다.
 */
export class Connection {
  readonly connId = randomBytes(9).toString("base64url");
  readonly ws: WebSocket;
  readonly ip: string;
  readonly limiter: ConnectionLimiter;
  phase: "pending" | "authenticating" | "ready" | "closed" = "pending";
  clientId: string | undefined;
  access: AccessMode | undefined;
  /** backpressure로 sequenced frame을 건너뛴 상태. drain되면 keyframe을 받는다. */
  stale = false;
  lastPongAt = Date.now();
  inbox: unknown[] = [];

  constructor(ws: WebSocket, ip: string, limits?: ConnectionLimitOptions) {
    this.ws = ws;
    this.ip = ip;
    this.limiter = new ConnectionLimiter(limits);
  }

  get open() {
    return this.ws.readyState === WebSocket.OPEN;
  }

  send(frame: unknown) {
    this.sendRaw(JSON.stringify(frame));
  }

  sendRaw(json: string) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(json);
  }

  close(code: number, reason?: string) {
    if (this.phase === "closed") return;
    this.phase = "closed";
    this.inbox = [];
    if (
      this.ws.readyState === WebSocket.OPEN ||
      this.ws.readyState === WebSocket.CONNECTING
    ) {
      this.ws.close(code, reason);
    }
  }
}
