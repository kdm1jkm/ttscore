import { idIndexById } from "@ttscore/domain/lib/id-index";
import { canEditRoom } from "@ttscore/domain/room/access";
import { Eye, House, Pencil } from "lucide-react";
import { type ReactNode, useEffect, useMemo } from "react";
import { Link } from "react-router";
import {
  Notice,
  Panel,
  PanelBody,
  RoomTitle,
} from "@/components/ttscore/app-chrome";
import { RoomControlPanel } from "../_controls/room-controls";
import { matchDraftsFromSnapshot } from "../_matches/room-match-utils";
import { roomConnectionMessage } from "../sync/connection-message";
import {
  useRoomSyncActions,
  useRoomSyncState,
} from "../sync/room-sync-provider";
import { RoomPageHeader } from "./room-page-header";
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
  const { snapshot, connection, lastError, presence } = useRoomSyncState();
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
        identity={
          <RoomIdentity name={snapshot.room.name}>
            {connection === "live" && presence.length > 0 && (
              <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Pencil aria-hidden="true" className="size-3" />
                  <span className="sr-only">편집 접속자 수</span>
                  {presence.filter((p) => p.access === "edit").length}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye aria-hidden="true" className="size-3" />
                  <span className="sr-only">보기 접속자 수</span>
                  {presence.filter((p) => p.access === "view").length}
                </span>
              </span>
            )}
          </RoomIdentity>
        }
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

function RoomIdentity({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  return (
    <>
      <Link
        aria-label="메인 화면으로 이동"
        className="grid size-10 shrink-0 place-items-center rounded-lg pointer-coarse:size-12 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
        to="/"
      >
        <House className="h-4 w-4" />
      </Link>
      <div className="min-w-0">
        <RoomTitle className="min-w-0 truncate text-[clamp(22px,3vw,34px)]">
          {name}
        </RoomTitle>
        {children}
      </div>
    </>
  );
}
