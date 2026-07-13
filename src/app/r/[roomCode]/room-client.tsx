"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { idIndexById } from "@/lib/id-index";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { HandicapFormula } from "@/server/room-handicap";
import type { RoomPhase, RoomStatus } from "@/server/room-types";
import type { MatchFormat } from "@/server/tournament";
import { RoomControlPanel } from "./room-controls";
import { useRoomLiveState } from "./room-live-state";
import { RoomPageHeader } from "./room-page-header";
import { StatusOnlyView } from "./room-status-view";
import type { RoomTab } from "./room-tabs";
import {
  RoomTabContent,
  type RoomTabContentSnapshot,
} from "./room-view-sections";
import { socketRoomRealtime } from "./socket-room-realtime";
import { useRoomSortPreferences } from "./use-room-sort-preferences";

type RoomClientSnapshot = RoomTabContentSnapshot & {
  revision: number;
  room: RoomTabContentSnapshot["room"] & {
    handicapEnabled: boolean;
    handicapFormula: HandicapFormula;
    matchFormat: MatchFormat;
    maxHandicap: number;
    name: string;
    phase: RoomPhase;
    shareUrl: string;
    status: RoomStatus;
  };
};

type Props = {
  activeTab?: RoomTab;
  completedNotice: ReactNode;
  identity: ReactNode;
  initialSnapshot: RoomClientSnapshot;
};

export function RoomClient({
  activeTab = "status",
  completedNotice,
  identity,
  initialSnapshot,
}: Props) {
  const router = useRouter();
  const refresh = useCallback(() => router.refresh(), [router]);
  const { matchDrafts, snapshot } = useRoomLiveState<RoomClientSnapshot>(
    initialSnapshot,
    {
      realtime: socketRoomRealtime,
      refresh,
    },
  );
  const roomCode = snapshot.room.code;
  const { matchSortMode, setMatchSortMode, setStatusSortMode, statusSortMode } =
    useRoomSortPreferences(roomCode);
  const [fullscreenTab, setFullscreenTab] = useState<RoomTab>(activeTab);
  const {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  } = useFullscreenWakeLock();
  const isSetupPhase = snapshot.room.status === "setup";

  const members = snapshot.members;
  const memberIndexById = useMemo(() => idIndexById(members), [members]);

  if (isFullscreen) {
    return (
      <StatusOnlyView
        exitFullscreen={exitFullscreen}
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        matchSortMode={matchSortMode}
        onMatchSortModeChange={setMatchSortMode}
        onStatusSortModeChange={setStatusSortMode}
        onViewModeChange={setFullscreenTab}
        shareUrl={snapshot.room.shareUrl}
        snapshot={snapshot}
        statusSortMode={statusSortMode}
        viewMode={fullscreenTab}
      />
    );
  }

  function openFullscreenView(tab: RoomTab) {
    setFullscreenTab(tab);
    void toggleFullscreen();
  }

  return (
    <>
      <RoomPageHeader
        activeTab={activeTab}
        fullscreenAvailable={fullscreenAvailable}
        hasMatches={snapshot.matches.length > 0}
        isSetupPhase={isSetupPhase}
        identity={identity}
        matchSortMode={matchSortMode}
        memberCount={snapshot.members.length}
        onFullscreenOpen={openFullscreenView}
        onMatchSortModeChange={setMatchSortMode}
        onStatusSortModeChange={setStatusSortMode}
        room={snapshot.room}
        roomCode={roomCode}
        statusSortMode={statusSortMode}
      />

      {completedNotice}

      {isSetupPhase ? (
        <RoomControlPanel
          hasMatches={snapshot.matches.length > 0}
          members={snapshot.members}
          room={snapshot.room}
          roomCode={roomCode}
        />
      ) : (
        <Panel className="min-w-0 overflow-visible" id="status">
          <PanelBody className="min-w-0 pt-0 max-[620px]:pt-0">
            <RoomTabContent
              matchDrafts={matchDrafts}
              matchSortMode={matchSortMode}
              memberIndexById={memberIndexById}
              roomCode={roomCode}
              snapshot={snapshot}
              statusSortMode={statusSortMode}
              tab={activeTab}
            />
          </PanelBody>
        </Panel>
      )}
    </>
  );
}
