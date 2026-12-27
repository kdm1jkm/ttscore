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
import { RoomUnifiedContent } from "./room-view-sections";
import { useRoomSortPreferences } from "./use-room-sort-preferences";

type Props = {
  /** 점수 입력 패널 뒤에 깔린 배경이면 접속 위치와 문서 제목을 바꾸지 않는다. */
  background?: boolean;
};

export function RoomClient({ background = false }: Props) {
  const { snapshot, connection, lastError } = useRoomSyncState();
  const { updatePresence } = useRoomSyncActions();
  useEffect(() => {
    if (!background) updatePresence({ view: "status" });
  }, [updatePresence, background]);
  const matchDrafts = useMemo(
    () => matchDraftsFromSnapshot(snapshot),
    [snapshot],
  );
  useEffect(() => {
    if (background) return;
    document.title = `${snapshot.room.name} | TTScore`;
  }, [snapshot.room.name, background]);
  const roomCode = snapshot.room.code;
  const isSetupPhase = snapshot.room.phase === "setup";
  const isCompleted = snapshot.room.phase === "completed";
  const { setStatusSortMode, statusSortMode } = useRoomSortPreferences(
    roomCode,
    !isSetupPhase,
  );
  const canEdit = canEditRoom(snapshot.room.access);
  const members = snapshot.members;
  const memberIndexById = useMemo(() => idIndexById(members), [members]);
  const connectionMessage = lastError || roomConnectionMessage(connection);

  return (
    <>
      <RoomPageHeader
        canEdit={canEdit}
        hasMatches={snapshot.matches.length > 0}
        isSetupPhase={isSetupPhase}
        identity={<RoomIdentity />}
        memberCount={snapshot.members.length}
        room={snapshot.room}
        roomCode={roomCode}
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
          <PanelBody className="min-w-0 pt-2">
            {!canEdit ? (
              <p className="m-0 py-3 text-center text-sm font-semibold text-muted-foreground">
                보기 전용 링크입니다. 현황과 결과만 확인할 수 있습니다.
              </p>
            ) : null}
            <RoomUnifiedContent
              canEdit={canEdit}
              matchDrafts={matchDrafts}
              memberIndexById={memberIndexById}
              onStatusSortModeChange={setStatusSortMode}
              roomCode={roomCode}
              snapshot={snapshot}
              statusSortMode={statusSortMode}
            />
          </PanelBody>
        </Panel>
      )}
    </>
  );
}
