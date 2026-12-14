import { canEditRoom } from "@ttscore/domain/room/access";
import type { RoomSnapshot } from "@ttscore/domain/room/types";
import { Eye, House, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Notice, RoomHeader, RoomTitle } from "@/components/ttscore/app-chrome";
import { RunControls } from "../_controls/room-run-controls";
import { roomConnectionMessage } from "../sync/connection-message";
import { useRoomSyncState } from "../sync/room-sync-provider";
import { RoomShare } from "./room-share";
import type { RoomTab } from "./room-tabs";
import { RoomSortSwitcher, RoomTabSwitcher } from "./room-view-switchers";
import type { AggregateSortMode, MatchSortMode } from "./sort-modes.ts";

type HeaderRoom = Pick<RoomSnapshot["room"], "phase" | "shareUrls">;

export function RoomPageHeader({
  activeTab,
  canEdit,
  hasMatches,
  identity,
  isSetupPhase,
  matchSortMode,
  memberCount,
  onMatchSortModeChange,
  onStatusSortModeChange,
  room,
  roomCode,
  statusSortMode,
}: {
  activeTab: RoomTab;
  canEdit: boolean;
  hasMatches: boolean;
  identity: ReactNode;
  isSetupPhase: boolean;
  matchSortMode: MatchSortMode;
  memberCount: number;
  onMatchSortModeChange: (mode: MatchSortMode) => void;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  room: HeaderRoom;
  roomCode: string;
  statusSortMode: AggregateSortMode;
}) {
  return (
    <RoomHeader className={isSetupPhase ? undefined : "pb-0 max-[620px]:pb-0"}>
      <div className="grid gap-2">
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          {identity}
          <div className="flex min-w-0 shrink-0 items-center justify-end">
            {canEdit && !isSetupPhase && room.phase !== "completed" ? (
              <RunControls
                hasMatches={hasMatches}
                isCompleted={false}
                memberCount={memberCount}
                roomCode={roomCode}
              />
            ) : null}
          </div>
        </div>
        <div className="grid min-w-0 gap-2 min-[760px]:grid-cols-[minmax(0,1fr)_auto] min-[760px]:items-center">
          <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-2">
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
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 max-[759px]:justify-start">
            {canEdit && !isSetupPhase && room.shareUrls ? (
              <RoomShare shareUrls={room.shareUrls} />
            ) : null}
          </div>
        </div>
      </div>
    </RoomHeader>
  );
}

export function RoomIdentity() {
  const { snapshot, connection, presence } = useRoomSyncState();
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
          {snapshot.room.name}
        </RoomTitle>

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
      </div>
    </>
  );
}

export function SingleMatchHeader() {
  const { snapshot, connection, lastError } = useRoomSyncState();
  const { room } = snapshot;
  const canEdit = canEditRoom(room.access);
  const message = lastError || roomConnectionMessage(connection);
  return (
    <RoomHeader className="duel-header mx-auto grid w-full max-w-xl gap-2 px-4 py-2 phone-landscape:max-w-none">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <RoomIdentity />
        <div className="flex items-center gap-2">
          {canEdit && room.shareUrls && (
            <RoomShare shareUrls={room.shareUrls} />
          )}
          {canEdit && room.phase !== "completed" && (
            <RunControls
              hasMatches
              isCompleted={false}
              memberCount={snapshot.members.length}
              roomCode={room.code}
            />
          )}
        </div>
      </div>
      {room.phase === "completed" ? (
        <Notice>종료되었습니다. 결과는 보존됩니다.</Notice>
      ) : !canEdit ? (
        <Notice>보기 전용 링크입니다.</Notice>
      ) : null}
      {message && <Notice>{message}</Notice>}
    </RoomHeader>
  );
}
