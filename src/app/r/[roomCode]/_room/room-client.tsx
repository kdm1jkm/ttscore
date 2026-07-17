"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { Notice, Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { canEditRoom } from "@/domain/room-access";
import type { RoomSnapshot } from "@/domain/room-types";
import { idIndexById } from "@/lib/id-index";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import { RoomControlPanel } from "../_controls/room-controls";
import { useRoomLiveState } from "../_live/room-live-state";
import { supabaseRoomRealtime } from "../_live/supabase-room-realtime";
import { RoomPageHeader } from "./room-page-header";
import { StatusOnlyView } from "./room-status-view";
import type { RoomTab } from "./room-tabs";
import { RoomTabContent } from "./room-view-sections";
import { useRoomSortPreferences } from "./use-room-sort-preferences";

type Props = {
  activeTab?: RoomTab;
  completedNotice: ReactNode;
  identity: ReactNode;
  initialSnapshot: RoomSnapshot;
};

export function RoomClient({
  activeTab = "status",
  completedNotice,
  identity,
  initialSnapshot,
}: Props) {
  const router = useRouter();
  const recover = useCallback(() => router.refresh(), [router]);
  const { matchDrafts, snapshot } = useRoomLiveState(initialSnapshot, {
    realtime: supabaseRoomRealtime,
    recover,
  });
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
  const isSetupPhase = snapshot.room.phase === "setup";
  const isCompleted = snapshot.room.phase === "completed";
  const canEdit = canEditRoom(snapshot.room.access);
  const members = snapshot.members;
  const memberIndexById = useMemo(() => idIndexById(members), [members]);

  if (isFullscreen) {
    return (
      <StatusOnlyView
        canEdit={canEdit}
        exitFullscreen={exitFullscreen}
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        matchSortMode={matchSortMode}
        onMatchSortModeChange={setMatchSortMode}
        onStatusSortModeChange={setStatusSortMode}
        onViewModeChange={setFullscreenTab}
        shareUrls={snapshot.room.shareUrls}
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
        canEdit={canEdit}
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
      {isCompleted
        ? (completedNotice ?? (
            <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
          ))
        : null}
      {isSetupPhase && canEdit ? (
        <RoomControlPanel
          hasMatches={snapshot.matches.length > 0}
          members={snapshot.members}
          room={snapshot.room}
          roomCode={roomCode}
        />
      ) : (
        <Panel className="min-w-0 overflow-visible" id="status">
          <PanelBody className="min-w-0 pt-0 max-[620px]:pt-0">
            {!canEdit ? (
              <p className="m-0 py-3 text-center text-sm font-extrabold text-muted-foreground">
                읽기 전용 링크입니다. 경기 현황과 결과만 확인할 수 있습니다.
              </p>
            ) : null}
            <RoomTabContent
              canEdit={canEdit}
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
