import { House } from "lucide-react";
import Link from "next/link";
import { Notice, RoomTitle, Shell } from "@/components/ttscore/app-chrome";
import type { RoomSnapshot } from "@/server/rooms";
import { RoomClient } from "./room-client";
import type { RoomTab } from "./room-tabs";

export function RoomPageView({
  activeTab,
  snapshot,
}: {
  activeTab: RoomTab;
  snapshot: RoomSnapshot;
}) {
  return (
    <Shell className="grid w-[min(1440px,calc(100%_-_32px))] gap-4 py-5 pb-14 max-[620px]:w-[min(calc(100%_-_20px),1240px)] max-[620px]:gap-3 max-[620px]:py-3">
      <RoomClient
        activeTab={activeTab}
        completedNotice={
          snapshot.room.phase === "completed" ? (
            <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
          ) : null
        }
        identity={<RoomIdentity name={snapshot.room.name} />}
        initialSnapshot={snapshot}
      />
    </Shell>
  );
}

function RoomIdentity({ name }: { name: string }) {
  return (
    <>
      <Link
        aria-label="메인 화면으로 이동"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
        href="/"
      >
        <House className="h-4 w-4" />
      </Link>
      <RoomTitle className="min-w-0 truncate text-[clamp(22px,3vw,34px)]">
        {name}
      </RoomTitle>
    </>
  );
}
