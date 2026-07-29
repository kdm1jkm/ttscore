"use client";

import { House } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { RoomClientAppearance } from "@/components/ui/app/r/[roomCode]/_room/room-client";
import {
  Notice,
  Panel,
  PanelBody,
  RoomTitle,
} from "@/components/ui/app-chrome";
import { idIndexById } from "@/lib/id-index";
import { canEditRoom } from "../../../../domain/room/access.ts";
import { RoomControlPanel } from "../_controls/room-controls";
import { useRoomLiveState } from "../_live/room-live-state";
import { roomRealtimeConnectionMessage } from "../_live/room-sync-policy";
import { RoomPageHeader } from "./room-page-header";
import type { RoomTab } from "./room-tabs";
import { RoomTabContent } from "./room-view-sections";
import { useRoomSortPreferences } from "./use-room-sort-preferences";

type Props = {
  activeTab?: RoomTab;
};

export function RoomClient({ activeTab = "status" }: Props) {
  const { matchDrafts, realtimeConnectionState, snapshot } = useRoomLiveState();
  const roomCode = snapshot.room.code;
  const isSetupPhase = snapshot.room.phase === "setup";
  const isCompleted = snapshot.room.phase === "completed";
  const { matchSortMode, setMatchSortMode, setStatusSortMode, statusSortMode } =
    useRoomSortPreferences(roomCode, !isSetupPhase);
  const canEdit = canEditRoom(snapshot.room.access);
  const members = snapshot.members;
  const memberIndexById = useMemo(() => idIndexById(members), [members]);
  const connectionMessage = roomRealtimeConnectionMessage(
    realtimeConnectionState,
  );

  return (
    <>
      <RoomPageHeader
        activeTab={activeTab}
        canEdit={canEdit}
        hasMatches={snapshot.matches.length > 0}
        isSetupPhase={isSetupPhase}
        identity={<RoomIdentity name={snapshot.room.name} />}
        matchSortMode={matchSortMode}
        memberCount={snapshot.members.length}
        onMatchSortModeChange={setMatchSortMode}
        onStatusSortModeChange={setStatusSortMode}
        room={snapshot.room}
        roomCode={roomCode}
        statusSortMode={statusSortMode}
      />
      {isCompleted ? (
        <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
      ) : null}
      {connectionMessage ? <Notice>{connectionMessage}</Notice> : null}
      {isSetupPhase && canEdit ? (
        <RoomControlPanel
          hasMatches={snapshot.matches.length > 0}
          members={snapshot.members}
          room={snapshot.room}
          roomCode={roomCode}
        />
      ) : (
        <RoomClientAppearance as={Panel} part="panel" id="status">
          <RoomClientAppearance as={PanelBody} part="panelBody">
            {!canEdit ? (
              <RoomClientAppearance as="p" part="p">
                읽기 전용 링크입니다. 경기 현황과 결과만 확인할 수 있습니다.
              </RoomClientAppearance>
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
          </RoomClientAppearance>
        </RoomClientAppearance>
      )}
    </>
  );
}

function RoomIdentity({ name }: { name: string }) {
  return (
    <>
      <RoomClientAppearance
        as={Link}
        part="link"
        aria-label="메인 화면으로 이동"
        href="/"
      >
        <RoomClientAppearance as={House} part="house" />
      </RoomClientAppearance>
      <RoomClientAppearance as={RoomTitle} part="roomTitle">
        {name}
      </RoomClientAppearance>
    </>
  );
}
