import { Shrink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RoomShareUrls } from "@/domain/room-types";
import type { AggregateSortMode, MatchSortMode } from "@/lib/room-sort-modes";
import type { MatchDrafts } from "../_matches/room-match-utils";
import type { MemberIndexById } from "../_matrix/room-aggregate-ranking";
import { RoomShare } from "./room-share";
import type { RoomTab } from "./room-tabs";
import {
  RoomTabContent,
  type RoomTabContentSnapshot,
} from "./room-view-sections";
import { RoomSortSwitcher, RoomTabSwitcher } from "./room-view-switchers";

export function StatusOnlyView({
  canEdit,
  snapshot,
  memberIndexById,
  matchDrafts,
  matchSortMode,
  exitFullscreen,
  onMatchSortModeChange,
  onStatusSortModeChange,
  onViewModeChange,
  shareUrls,
  viewMode,
  statusSortMode,
}: {
  canEdit: boolean;
  snapshot: RoomTabContentSnapshot;
  memberIndexById: MemberIndexById;
  matchDrafts: MatchDrafts;
  matchSortMode: MatchSortMode;
  exitFullscreen: () => Promise<void>;
  onMatchSortModeChange: (mode: MatchSortMode) => void;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  onViewModeChange: (tab: RoomTab) => void;
  shareUrls?: RoomShareUrls;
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
        <header className="grid min-h-0 gap-2 px-2 py-2 text-foreground min-[760px]:grid-cols-[minmax(0,1fr)_auto] min-[760px]:items-center">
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
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 max-[759px]:justify-start">
            {canEdit && shareUrls ? <RoomShare shareUrls={shareUrls} /> : null}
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
              canEdit={canEdit}
              matchDrafts={matchDrafts}
              matchSortMode={matchSortMode}
              memberIndexById={memberIndexById}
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
