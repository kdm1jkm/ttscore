import { idIndexById } from "@ttscore/domain/lib/id-index";
import { canEditRoom } from "@ttscore/domain/room/access";

import { useEffect, useMemo } from "react";

import { Notice, Panel, PanelBody } from "@/components/ttscore/app-chrome";
import { RoomControlPanel } from "../_controls/room-controls";
import { matchDraftsFromSnapshot } from "../_matches/room-match-utils";
import { roomConnectionMessage } from "../sync/connection-message";
import {
  useRoomSyncActions,
  useRoomSyncState,
} from "../sync/room-sync-provider";
import { RoomIdentity, RoomPageHeader } from "./room-page-header";
import type { RoomTab } from "./room-tabs";
import { RoomTabContent } from "./room-view-sections";
import { useRoomSortPreferences } from "./use-room-sort-preferences";

type Props = {
  activeTab?: RoomTab;
  /** 점수 입력 패널 뒤에 깔린 배경이면 접속 위치와 문서 제목을 바꾸지 않는다. */
  background?: boolean;
};

export function RoomClient({
  activeTab = "status",
  background = false,
}: Props) {
  const { snapshot, connection, lastError } = useRoomSyncState();
  const { updatePresence } = useRoomSyncActions();
  useEffect(() => {
    if (!background) updatePresence({ view: activeTab });
  }, [updatePresence, activeTab, background]);
  const matchDrafts = useMemo(
    () => matchDraftsFromSnapshot(snapshot),
    [snapshot],
  );
  useEffect(() => {
    if (background) return;
    document.title =
      snapshot.room.name +
      " · " +
      (activeTab === "matches" ? "경기" : "현황") +
      " | TTScore";
  }, [snapshot.room.name, activeTab, background]);
  const roomCode = snapshot.room.code;
  const isSetupPhase = snapshot.room.phase === "setup";
  const isCompleted = snapshot.room.phase === "completed";
  const { matchSortMode, setMatchSortMode, setStatusSortMode, statusSortMode } =
    useRoomSortPreferences(roomCode, !isSetupPhase);
  const canEdit = canEditRoom(snapshot.room.access);
  const members = snapshot.members;
  const memberIndexById = useMemo(() => idIndexById(members), [members]);
  const connectionMessage = lastError || roomConnectionMessage(connection);

  return (
    <>
      <RoomPageHeader
        activeTab={activeTab}
        canEdit={canEdit}
        hasMatches={snapshot.matches.length > 0}
        isSetupPhase={isSetupPhase}
        identity={<RoomIdentity />}
        matchSortMode={matchSortMode}
        memberCount={snapshot.members.length}
        onMatchSortModeChange={setMatchSortMode}
        onStatusSortModeChange={setStatusSortMode}
        room={snapshot.room}
        roomCode={roomCode}
        statusSortMode={statusSortMode}
      />
      {isCompleted ? <Notice>종료되었습니다. 결과는 보존됩니다.</Notice> : null}
      {connectionMessage ? <Notice>{connectionMessage}</Notice> : null}
      {isSetupPhase && canEdit ? (
        <RoomControlPanel
          hasMatches={snapshot.matches.length > 0}
          members={snapshot.members}
          room={snapshot.room}
          roomCode={roomCode}
        />
      ) : (
        <Panel className="min-w-0 overflow-visible" id="status">
          <PanelBody className="min-w-0 pt-6 max-[620px]:pt-4">
            {!canEdit ? (
              <p className="m-0 py-3 text-center text-sm font-semibold text-muted-foreground">
                보기 전용 링크입니다. 현황과 결과만 확인할 수 있습니다.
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
