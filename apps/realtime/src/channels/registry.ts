import type { InternalNotifyBody } from "@ttscore/protocol/http/internal";
import type { InvalidationResource } from "@ttscore/protocol/primitives";
import type { ChannelClientMessage } from "@ttscore/protocol/ws/client";
import type { ChannelServerMessage } from "@ttscore/protocol/ws/server";
import type { ApiClient } from "../api-client.ts";
import type { Connection } from "../connection.ts";

type ChannelKind = InvalidationResource["kind"];
type HelloMessage = Extract<ChannelClientMessage, { t: "hello" }>;

function channelKey(kind: ChannelKind, id: string) {
  return `${kind}:${id}`;
}

/** `event:${eventId}`·`competition:${competitionId}` 무효화 채널 구독자. */
export class InvalidationRegistry {
  private readonly channels = new Map<string, Set<Connection>>();
  private readonly memberships = new Map<Connection, string>();
  private readonly api: ApiClient;
  private readonly now: () => number;

  constructor(api: ApiClient, now: () => number = Date.now) {
    this.api = api;
    this.now = now;
  }

  get size() {
    return this.memberships.size;
  }

  /** 접근 코드가 경로의 리소스와 같을 때만 구독시킨다. 모르는 코드는 4001, 다른 리소스는 4003. */
  async hello(
    conn: Connection,
    kind: ChannelKind,
    resourceId: string,
    hello: HelloMessage,
  ) {
    const result = await this.api.resolveAccess(hello.code);
    if (conn.phase === "closed") return;
    if (!result.ok) {
      if (result.kind === "rejected") conn.close(4001, "unknown access code");
      else conn.close(1011, "access check failed");
      return;
    }
    if (result.value.kind !== kind || result.value.resourceId !== resourceId) {
      conn.close(4003, "access code mismatch");
      return;
    }
    conn.access = result.value.mode;
    conn.phase = "ready";
    const key = channelKey(kind, resourceId);
    let set = this.channels.get(key);
    if (!set) {
      set = new Set();
      this.channels.set(key, set);
    }
    set.add(conn);
    this.memberships.set(conn, key);
    conn.send({
      t: "welcome",
      access: result.value.mode,
      serverTime: this.now(),
    } satisfies ChannelServerMessage);
  }

  remove(conn: Connection) {
    const key = this.memberships.get(conn);
    if (!key) return;
    this.memberships.delete(conn);
    const set = this.channels.get(key);
    set?.delete(conn);
    if (set && set.size === 0) this.channels.delete(key);
  }

  publish(body: InternalNotifyBody) {
    const targets = [body.resource, ...(body.alsoTo ?? [])];
    const seen = new Set<string>();
    const json = JSON.stringify({
      t: "inv",
      resource: { kind: body.resource.kind, id: body.resource.id },
      revision: body.revision,
      mutation: body.mutation,
    } satisfies ChannelServerMessage);
    for (const target of targets) {
      const key = channelKey(target.kind, target.id);
      if (seen.has(key)) continue;
      seen.add(key);
      const subscribers = this.channels.get(key);
      if (!subscribers) continue;
      for (const conn of subscribers) conn.sendRaw(json);
    }
  }

  closeAll(code: number, reason?: string) {
    for (const conn of [...this.memberships.keys()]) conn.close(code, reason);
  }
}
