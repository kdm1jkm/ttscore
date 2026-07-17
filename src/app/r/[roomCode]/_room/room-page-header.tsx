import { Maximize2 } from "lucide-react";
import type { ReactNode } from "react";
import { RoomHeader } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/domain/room-types";
import type { AggregateSortMode, MatchSortMode } from "@/lib/room-sort-modes";
import { RunControls } from "../_controls/room-run-controls";
import { RoomShare } from "./room-share";
import { type RoomTab, roomTabLabel } from "./room-tabs";
import { RoomSortSwitcher, RoomTabSwitcher } from "./room-view-switchers";

type HeaderRoom = Pick<RoomSnapshot["room"], "phase" | "shareUrls">;

export function RoomPageHeader({
  activeTab,
  canEdit,
  fullscreenAvailable,
  hasMatches,
  identity,
  isSetupPhase,
  matchSortMode,
  memberCount,
  onFullscreenOpen,
  onMatchSortModeChange,
  onStatusSortModeChange,
  room,
  roomCode,
  statusSortMode,
}: {
  activeTab: RoomTab;
  canEdit: boolean;
  fullscreenAvailable: boolean;
  hasMatches: boolean;
  identity: ReactNode;
  isSetupPhase: boolean;
  matchSortMode: MatchSortMode;
  memberCount: number;
  onFullscreenOpen: (tab: RoomTab) => void;
  onMatchSortModeChange: (mode: MatchSortMode) => void;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  room: HeaderRoom;
  roomCode: string;
  statusSortMode: AggregateSortMode;
}) {
  return (
    <RoomHeader className={isSetupPhase ? undefined : "pb-2 max-[620px]:pb-2"}>
      <div className="grid gap-2">
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          {identity}
          <div className="flex min-w-0 shrink-0 items-center justify-end">
            {canEdit && !isSetupPhase && room.phase !== "completed" ? (
              <RunControls
                hasMatches={hasMatches}
                isCompleted={false}
                memberCount={memberCount}
                roomCode={roomCode}
              />
            ) : null}
          </div>
        </div>
        <div className="grid min-w-0 gap-2 min-[760px]:grid-cols-[minmax(0,1fr)_auto] min-[760px]:items-center">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {!isSetupPhase ? (
              <>
                <RoomTabSwitcher
                  activeTab={activeTab}
                  roomCode={roomCode}
                  useLinks
                />
                <RoomSortSwitcher
                  matchSortMode={matchSortMode}
                  onMatchSortModeChange={onMatchSortModeChange}
                  onStatusSortModeChange={onStatusSortModeChange}
                  statusSortMode={statusSortMode}
                  tab={activeTab}
                />
              </>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 max-[759px]:justify-start">
            {canEdit && room.shareUrls ? (
              <RoomShare shareUrls={room.shareUrls} />
            ) : null}
            {!isSetupPhase ? (
              <Button
                aria-label={`${roomTabLabel(activeTab)} 전체화면`}
                disabled={!fullscreenAvailable}
                onClick={() => onFullscreenOpen(activeTab)}
                size="icon-sm"
                type="button"
                variant="outline"
              >
                <Maximize2 />
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </RoomHeader>
  );
}
