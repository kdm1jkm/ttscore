import type { RoomSnapshot } from "@ttscore/domain/room/types";
import type { ReactNode } from "react";
import { RoomHeader } from "@/components/ttscore/app-chrome";
import { RunControls } from "../_controls/room-run-controls";
import { RoomShare } from "./room-share";
import type { RoomTab } from "./room-tabs";
import { RoomSortSwitcher, RoomTabSwitcher } from "./room-view-switchers";
import type { AggregateSortMode, MatchSortMode } from "./sort-modes.ts";

type HeaderRoom = Pick<RoomSnapshot["room"], "phase" | "shareUrls">;

export function RoomPageHeader({
  activeTab,
  canEdit,
  hasMatches,
  identity,
  isSetupPhase,
  matchSortMode,
  memberCount,
  onMatchSortModeChange,
  onStatusSortModeChange,
  room,
  roomCode,
  statusSortMode,
}: {
  activeTab: RoomTab;
  canEdit: boolean;
  hasMatches: boolean;
  identity: ReactNode;
  isSetupPhase: boolean;
  matchSortMode: MatchSortMode;
  memberCount: number;
  onMatchSortModeChange: (mode: MatchSortMode) => void;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  room: HeaderRoom;
  roomCode: string;
  statusSortMode: AggregateSortMode;
}) {
  return (
    <RoomHeader className={isSetupPhase ? undefined : "pb-0 max-[620px]:pb-0"}>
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
          <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-2">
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
            {canEdit && !isSetupPhase && room.shareUrls ? (
              <RoomShare shareUrls={room.shareUrls} />
            ) : null}
          </div>
        </div>
      </div>
    </RoomHeader>
  );
}
