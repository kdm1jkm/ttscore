import { channelServerMessageSchema } from "@ttscore/protocol/ws/server";
import { type ReactNode, useEffect, useRef } from "react";
import { useRevalidator } from "react-router";
import { openRealtimeSocket } from "../../lib/realtime-socket";
export type EventCompetitionRealtimeTarget = {
  kind: "event" | "competition";
  code: string;
  revision: number;
};
export function EventCompetitionRealtimeRefresh({
  code,
  resource,
  observedResources,
  children,
}: {
  code: string;
  resource: Omit<EventCompetitionRealtimeTarget, "revision">;
  observedResources: EventCompetitionRealtimeTarget[];
  children: ReactNode;
}) {
  const { revalidate } = useRevalidator(),
    observed = useRef(observedResources);
  observed.current = observedResources;
  const { kind, code: id } = resource;
  useEffect(() => {
    const socket = openRealtimeSocket(`/rt/${kind}s/${id}`, {
      open() {
        socket.send({ t: "hello", v: 1, code });
      },
      closed() {},
      message(data) {
        const m = channelServerMessageSchema.parse(data);
        if (m.t === "pong") {
          socket.pong();
          return;
        }
        if (m.t === "welcome") {
          socket.welcomed();
          void revalidate();
          return;
        }
        const current = observed.current.find(
          (r) => r.kind === m.resource.kind && r.code === m.resource.id,
        );
        if (
          current &&
          (m.revision > current.revision ||
            m.mutation === "competition.room-updated" ||
            m.mutation === "competition.room-advanced")
        )
          void revalidate();
      },
    });
    return socket.dispose;
  }, [code, kind, id, revalidate]);
  return children;
}
