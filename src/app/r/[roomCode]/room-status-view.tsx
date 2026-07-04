"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { type MatchDraft, RoundRobinMatrix } from "./room-matrix";

export function StatusOnlyView({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
}) {
  const router = useRouter();
  const {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  } = useFullscreenWakeLock();
  const roomCode = snapshot.room.code;

  async function goBackToRoom() {
    await exitFullscreen();
    router.push(`/r/${roomCode}`);
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
        <header className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-foreground shadow-sm">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[11px] font-extrabold uppercase text-primary">
              현황 화면
            </p>
            <h1 className="m-0 truncate text-[17px] font-extrabold leading-tight text-foreground sm:text-[22px]">
              {snapshot.room.name}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              disabled={!fullscreenAvailable}
              onClick={toggleFullscreen}
              size="sm"
              type="button"
              variant="outline"
            >
              {isFullscreen ? "전체해제" : "전체화면"}
            </Button>
            <Button
              onClick={goBackToRoom}
              size="sm"
              type="button"
              variant="outline"
            >
              돌아가기
            </Button>
          </div>
        </header>
        <section className="min-h-0 overflow-auto rounded-lg border border-border bg-card p-3 shadow-sm">
          <RoundRobinMatrix
            matchDrafts={matchDrafts}
            memberIndexById={memberIndexById}
            members={members}
            roomCode={roomCode}
            showMatchButtons={false}
            snapshot={snapshot}
          />
        </section>
      </div>
    </main>
  );
}
