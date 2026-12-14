import { Shell } from "@/components/ttscore/app-chrome";
import { RoomClient } from "./room-client";
import type { RoomTab } from "./room-tabs";

export function RoomShell({
  activeTab,
  background = false,
}: {
  activeTab: RoomTab;
  /** 점수 입력 패널 뒤에 깔릴 때는 접속 위치와 문서 제목을 패널이 정한다. */
  background?: boolean;
}) {
  return (
    <Shell className="grid content-start w-[min(1440px,calc(100%_-_32px))] gap-4 py-6 pb-14 max-[620px]:w-[min(calc(100%_-_32px),1240px)] max-[620px]:gap-3 max-[620px]:py-3">
      <RoomClient activeTab={activeTab} background={background} />
    </Shell>
  );
}
