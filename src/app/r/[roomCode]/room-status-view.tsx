"use client";

import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { MatchListSection } from "./room-matches";
import {
  type MatchDraft,
  RoundRobinMatrix,
  RoundRobinSummary,
} from "./room-matrix";
import type { RoomTab } from "./room-tabs";

export function StatusOnlyView({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  exitFullscreen,
  onViewModeChange,
  viewMode,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  exitFullscreen: () => Promise<void>;
  onViewModeChange: (tab: RoomTab) => void;
  viewMode: RoomTab;
}) {
  const roomCode = snapshot.room.code;

  async function goBackToRoom() {
    await exitFullscreen();
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
        <header className="flex min-h-0 flex-wrap items-center justify-between gap-2 px-2 py-2 text-foreground">
          <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
            <legend className="sr-only">전체화면 보기</legend>
            <FullscreenTabButton
              active={viewMode === "status"}
              label="현황"
              onClick={() => onViewModeChange("status")}
            />
            <FullscreenTabButton
              active={viewMode === "matches"}
              label="경기"
              onClick={() => onViewModeChange("matches")}
            />
          </fieldset>
          <div className="flex items-center justify-end gap-1.5">
            <Button
              aria-label="돌아가기"
              onClick={goBackToRoom}
              size="icon-sm"
              title="돌아가기"
              type="button"
              variant="outline"
            >
              <ArrowLeft />
            </Button>
          </div>
        </header>
        <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto overflow-x-hidden p-2">
          <div className="my-auto w-full min-w-0">
            {viewMode === "status" ? (
              <div className="grid w-full min-w-0 gap-3">
                <RoundRobinMatrix
                  matchDrafts={matchDrafts}
                  memberIndexById={memberIndexById}
                  members={members}
                  sortMode="index"
                  snapshot={snapshot}
                />
                <div className="min-[960px]:hidden">
                  <RoundRobinSummary
                    matchDrafts={matchDrafts}
                    memberIndexById={memberIndexById}
                    members={members}
                    sortMode="rank"
                    snapshot={snapshot}
                  />
                </div>
              </div>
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
          </div>
        </section>
      </div>
    </main>
  );
}

function FullscreenTabButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-pressed={active}
      className={`h-7 px-3 text-[13px] ${
        active
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary"
      }`}
      onClick={onClick}
      size="sm"
      type="button"
      variant={active ? "default" : "ghost"}
    >
      {label}
    </Button>
  );
}
