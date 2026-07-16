"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import { Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { canEditRoom, type RoomAccessMode } from "@/domain/room-access";
import type { HandicapFormula } from "@/domain/room-handicap";
import type { RoomPhase, RoomShareUrls, RoomStatus } from "@/domain/room-types";
import type { MatchFormat } from "@/domain/tournament";
import { idIndexById } from "@/lib/id-index";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import { RoomControlPanel } from "./room-controls";
import { useRoomLiveState } from "./room-live-state";
import { RoomPageHeader } from "./room-page-header";
import { StatusOnlyView } from "./room-status-view";
import type { RoomTab } from "./room-tabs";
import {
  RoomTabContent,
  type RoomTabContentSnapshot,
} from "./room-view-sections";
import { supabaseRoomRealtime } from "./supabase-room-realtime";
import { useRoomSortPreferences } from "./use-room-sort-preferences";

type RoomClientSnapshot = RoomTabContentSnapshot & {
  revision: number;
  room: RoomTabContentSnapshot["room"] & {
    access: RoomAccessMode;
    handicapEnabled: boolean;
    handicapFormula: HandicapFormula;
    matchFormat: MatchFormat;
    maxHandicap: number;
    name: string;
    phase: RoomPhase;
    realtimeKey: string;
    shareUrl: string;
    shareUrls?: RoomShareUrls;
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
    { realtime: supabaseRoomRealtime, refresh },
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
      {completedNotice}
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
