"use client";

import { Shrink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import type { AggregateSortMode } from "./room-aggregate-ranking";
import type { MatchSortMode } from "./room-match-display";
import type { MatchDraft } from "./room-match-utils";
import { RoomShare } from "./room-share";
import type { RoomTab } from "./room-tabs";
import { RoomTabContent } from "./room-view-sections";
import { RoomSortSwitcher, RoomTabSwitcher } from "./room-view-switchers";

export function StatusOnlyView({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  matchSortMode,
  exitFullscreen,
  onMatchSortModeChange,
  onStatusSortModeChange,
  onViewModeChange,
  shareUrl,
  viewMode,
  statusSortMode,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  matchSortMode: MatchSortMode;
  exitFullscreen: () => Promise<void>;
  onMatchSortModeChange: (mode: MatchSortMode) => void;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  onViewModeChange: (tab: RoomTab) => void;
  shareUrl: string;
  viewMode: RoomTab;
  statusSortMode: AggregateSortMode;
}) {
  const roomCode = snapshot.room.code;

  async function goBackToRoom() {
    await exitFullscreen();
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
        <header className="flex min-h-0 flex-wrap items-center justify-between gap-2 px-2 py-2 text-foreground">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <RoomTabSwitcher
              activeTab={viewMode}
              onTabChange={onViewModeChange}
              roomCode={roomCode}
              useLinks={false}
            />
            <RoomSortSwitcher
              matchSortMode={matchSortMode}
              onMatchSortModeChange={onMatchSortModeChange}
              onStatusSortModeChange={onStatusSortModeChange}
              statusSortMode={statusSortMode}
              tab={viewMode}
            />
          </div>
          <div className="flex items-center justify-end gap-1.5">
            <RoomShare shareUrl={shareUrl} />
            <Button
              aria-label="전체화면 해제"
              onClick={goBackToRoom}
              size="icon-sm"
              title="전체화면 해제"
              type="button"
              variant="outline"
            >
              <Shrink />
            </Button>
          </div>
        </header>
        <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto overflow-x-hidden p-2">
          <div className="my-auto w-full min-w-0">
            <RoomTabContent
              matchDrafts={matchDrafts}
              matchSortMode={matchSortMode}
              memberIndexById={memberIndexById}
              members={members}
              roomCode={roomCode}
              snapshot={snapshot}
              statusSortMode={statusSortMode}
              tab={viewMode}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
