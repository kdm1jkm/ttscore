"use client";

import { useMemo, useState } from "react";
import {
  Notice,
  Panel,
  PanelBody,
  Shell,
} from "@/components/ttscore/app-chrome";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { RoomControlPanel } from "./room-controls";
import { useRoomLiveState } from "./room-live-state";
import { RoomPageHeader } from "./room-page-header";
import { StatusOnlyView } from "./room-status-view";
import type { RoomTab } from "./room-tabs";
import { RoomTabContent } from "./room-view-sections";
import { useRoomSortPreferences } from "./use-room-sort-preferences";

type Props = {
  activeTab?: RoomTab;
  initialSnapshot: RoomSnapshot;
};

export function RoomClient({ activeTab = "status", initialSnapshot }: Props) {
  const { matchDrafts, snapshot } = useRoomLiveState(initialSnapshot);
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
  const isSetupPhase =
    !snapshot.room.isCompleted &&
    snapshot.room.phase === "setup" &&
    snapshot.room.status === "setup";

  const members = snapshot.members;
  const memberIndexById = useMemo(
    () =>
      new Map(members.map((member, index) => [member.id, index + 1] as const)),
    [members],
  );

  if (isFullscreen) {
    return (
      <StatusOnlyView
        exitFullscreen={exitFullscreen}
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        members={members}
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
    <Shell className="grid w-[min(1440px,calc(100%_-_32px))] gap-4 py-5 pb-14 max-[620px]:w-[min(calc(100%_-_20px),1240px)] max-[620px]:gap-3 max-[620px]:py-3">
      <RoomPageHeader
        activeTab={activeTab}
        fullscreenAvailable={fullscreenAvailable}
        isSetupPhase={isSetupPhase}
        matchSortMode={matchSortMode}
        onFullscreenOpen={openFullscreenView}
        onMatchSortModeChange={setMatchSortMode}
        onStatusSortModeChange={setStatusSortMode}
        roomCode={roomCode}
        snapshot={snapshot}
        statusSortMode={statusSortMode}
      />

      {snapshot.room.isCompleted ? (
        <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
      ) : null}

      {isSetupPhase ? (
        <RoomControlPanel snapshot={snapshot} roomCode={roomCode} />
      ) : (
        <Panel className="min-w-0 overflow-visible" id="status">
          <PanelBody className="min-w-0 pt-0 max-[620px]:pt-0">
            <RoomTabContent
              matchDrafts={matchDrafts}
              matchSortMode={matchSortMode}
              memberIndexById={memberIndexById}
              members={members}
              roomCode={roomCode}
              snapshot={snapshot}
              statusSortMode={statusSortMode}
              tab={activeTab}
            />
          </PanelBody>
        </Panel>
      )}
    </Shell>
  );
}
