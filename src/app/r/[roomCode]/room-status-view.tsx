"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import type { RoomViewMode } from "./room-client";
import { MatchListSection } from "./room-matches";
import {
  type MatchDraft,
  RoundRobinMatrix,
  RoundRobinSummary,
} from "./room-matrix";
import {
  AggregateSortControl,
  type AggregateSortMode,
} from "./room-matrix-summary";

export function StatusOnlyView({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  viewMode,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  viewMode: Exclude<RoomViewMode, "default">;
}) {
  const [sortMode, setSortMode] = useState<AggregateSortMode>("rank");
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
        <header className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-2 py-2 text-foreground">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[11px] font-extrabold uppercase text-primary">
              {roomViewLabel(viewMode)} 화면
            </p>
            <h1 className="m-0 truncate text-[17px] font-extrabold leading-tight text-foreground sm:text-[22px]">
              {snapshot.room.name}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            {viewMode === "summary" ? (
              <AggregateSortControl
                onSortModeChange={setSortMode}
                sortMode={sortMode}
              />
            ) : null}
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
        <section className="min-h-0 min-w-0 overflow-y-auto overflow-x-hidden p-2">
          {viewMode === "matrix" ? (
            <RoundRobinMatrix
              matchDrafts={matchDrafts}
              memberIndexById={memberIndexById}
              members={members}
              sortMode="index"
              snapshot={snapshot}
            />
          ) : null}
          {viewMode === "summary" ? (
            <RoundRobinSummary
              matchDrafts={matchDrafts}
              memberIndexById={memberIndexById}
              members={members}
              sortMode={sortMode}
              snapshot={snapshot}
            />
          ) : null}
          {viewMode === "matches" ? (
            <MatchListSection
              embedded
              matchDrafts={matchDrafts}
              memberIndexById={memberIndexById}
              roomCode={roomCode}
              snapshot={snapshot}
            />
          ) : null}
        </section>
      </div>
    </main>
  );
}

function roomViewLabel(viewMode: Exclude<RoomViewMode, "default">) {
  if (viewMode === "summary") {
    return "집계";
  }

  if (viewMode === "matches") {
    return "경기";
  }

  return "현황";
}
