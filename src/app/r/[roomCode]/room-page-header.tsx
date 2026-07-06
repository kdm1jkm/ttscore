"use client";

import { House, Maximize2 } from "lucide-react";
import Link from "next/link";
import { RoomHeader, RoomTitle } from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { AggregateSortMode } from "./room-aggregate-ranking";
import type { MatchSortMode } from "./room-match-display";
import { RunControls } from "./room-run-controls";
import { RoomShare } from "./room-share";
import { type RoomTab, roomTabLabel } from "./room-tabs";
import { RoomSortSwitcher, RoomTabSwitcher } from "./room-view-switchers";

type HeaderRoom = {
  isCompleted: boolean;
  name: string;
  shareUrl: string;
};

export function RoomPageHeader({
  activeTab,
  fullscreenAvailable,
  hasMatches,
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
  fullscreenAvailable: boolean;
  hasMatches: boolean;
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
          <Link
            aria-label="메인 화면으로 이동"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
            href="/"
          >
            <House className="h-4 w-4" />
          </Link>
          <RoomTitle className="min-w-0 truncate text-[clamp(22px,3vw,34px)]">
            {room.name}
          </RoomTitle>
          <div className="flex min-w-0 shrink-0 items-center justify-end">
            {!isSetupPhase && !room.isCompleted ? (
              <RunControls
                hasMatches={hasMatches}
                isCompleted={room.isCompleted}
                memberCount={memberCount}
                roomCode={roomCode}
              />
            ) : null}
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2">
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
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5">
            <RoomShare shareUrl={room.shareUrl} />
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
