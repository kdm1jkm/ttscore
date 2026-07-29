import { Shell } from "@/components/ttscore/app-chrome";
import { RoomClient } from "./room-client";
import type { RoomTab } from "./room-tabs";

export function RoomPageView({ activeTab }: { activeTab: RoomTab }) {
  return (
    <Shell className="grid w-[min(1440px,calc(100%_-_32px))] gap-4 py-5 pb-14 max-[620px]:w-[min(calc(100%_-_20px),1240px)] max-[620px]:gap-3 max-[620px]:py-3">
      <RoomClient activeTab={activeTab} />
    </Shell>
  );
}
