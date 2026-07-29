import { RoomPageAppearance } from "@/components/ui/app/r/[roomCode]/_room/room-page";
import { Shell } from "@/components/ui/app-chrome";
import { RoomClient } from "./room-client";
import type { RoomTab } from "./room-tabs";

export function RoomPageView({ activeTab }: { activeTab: RoomTab }) {
  return (
    <RoomPageAppearance as={Shell} part="shell">
      <RoomClient activeTab={activeTab} />
    </RoomPageAppearance>
  );
}
