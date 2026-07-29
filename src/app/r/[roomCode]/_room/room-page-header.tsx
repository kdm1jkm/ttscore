import type { ReactNode } from "react";
import { RoomPageHeaderAppearance } from "@/components/ui/app/r/[roomCode]/_room/room-page-header";
import { RoomHeader } from "@/components/ui/app-chrome";
import type { RoomSnapshot } from "../../../../domain/room/types.ts";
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
    <RoomHeader compact={!isSetupPhase}>
      <RoomPageHeaderAppearance as="div" part="div1">
        <RoomPageHeaderAppearance as="div" part="div2">
          {identity}
          <RoomPageHeaderAppearance as="div" part="div3">
            {canEdit && !isSetupPhase && room.phase !== "completed" ? (
              <RunControls
                hasMatches={hasMatches}
                isCompleted={false}
                memberCount={memberCount}
                roomCode={roomCode}
              />
            ) : null}
          </RoomPageHeaderAppearance>
        </RoomPageHeaderAppearance>
        <RoomPageHeaderAppearance as="div" part="div4">
          <RoomPageHeaderAppearance as="div" part="div5">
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
          </RoomPageHeaderAppearance>
          <RoomPageHeaderAppearance as="div" part="div6">
            {canEdit && !isSetupPhase && room.shareUrls ? (
              <RoomShare shareUrls={room.shareUrls} />
            ) : null}
          </RoomPageHeaderAppearance>
        </RoomPageHeaderAppearance>
      </RoomPageHeaderAppearance>
    </RoomHeader>
  );
}
