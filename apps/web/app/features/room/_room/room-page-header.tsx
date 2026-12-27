import type { RoomSnapshot } from "@ttscore/domain/room/types";
import { Eye, House, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { RoomHeader, RoomTitle } from "@/components/ttscore/app-chrome";
import { RunControls } from "../_controls/room-run-controls";
import { useRoomSyncState } from "../sync/room-sync-provider";
import { RoomShare } from "./room-share";

type HeaderRoom = Pick<RoomSnapshot["room"], "phase" | "shareUrls">;

export function RoomPageHeader({
  canEdit,
  hasMatches,
  identity,
  isSetupPhase,
  memberCount,
  room,
  roomCode,
}: {
  canEdit: boolean;
  hasMatches: boolean;
  identity: ReactNode;
  isSetupPhase: boolean;
  memberCount: number;
  room: HeaderRoom;
  roomCode: string;
}) {
  return (
    <RoomHeader className="border-b border-border pb-4 max-[620px]:pb-3">
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        {identity}
        <div className="flex min-w-0 shrink-0 items-center justify-end gap-2">
          {canEdit && !isSetupPhase && room.shareUrls ? (
            <RoomShare shareUrls={room.shareUrls} />
          ) : null}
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
