import { idIndexById } from "@ttscore/domain/lib/id-index";
import { canEditRoom } from "@ttscore/domain/room/access";
import { House } from "lucide-react";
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
};

export function RoomClient({ activeTab = "status" }: Props) {
  const { snapshot, connection, lastError, presence } = useRoomSyncState();
  const { updatePresence } = useRoomSyncActions();
  useEffect(
    () => updatePresence({ view: activeTab }),
    [updatePresence, activeTab],
  );
  const matchDrafts = useMemo(
    () => matchDraftsFromSnapshot(snapshot),
    [snapshot],
  );
  useEffect(() => {
    document.title =
      snapshot.room.name +
      " · " +
      (activeTab === "matches" ? "경기" : "현황") +
      " | TTScore";
  }, [snapshot.room.name, activeTab]);
  const roomCode = snapshot.room.code;
  const isSetupPhase = snapshot.room.phase === "setup";
  const isCompleted = snapshot.room.phase === "completed";
  const { matchSortMode, setMatchSortMode, setStatusSortMode, statusSortMode } =
    useRoomSortPreferences(roomCode, !isSetupPhase);
  const canEdit = canEditRoom(snapshot.room.access);
  const members = snapshot.members;
  const memberIndexById = useMemo(() => idIndexById(members), [members]);
  const connectionMessage =
    lastError ||
    {
      live: null,
      connecting: "경기방에 연결하는 중입니다.",
      reconnecting: "경기방에 다시 연결하는 중입니다.",
      offline: "경기방 연결이 끊겼습니다.",
    }[connection];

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
              <span className="shrink-0 text-xs text-muted-foreground">
                편집 {presence.filter((p) => p.access === "edit").length} · 보기{" "}
                {presence.filter((p) => p.access === "view").length}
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
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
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
