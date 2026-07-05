"use client";

import { House, Maximize2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Notice,
  Panel,
  PanelBody,
  RoomHeader,
  RoomTitle,
  Shell,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { RoomControlPanel } from "./room-controls";
import { useRoomLiveState } from "./room-live-state";
import { RunControls } from "./room-run-controls";
import { RoomShare } from "./room-share";
import { StatusOnlyView } from "./room-status-view";
import { type RoomTab, roomTabLabel } from "./room-tabs";
import {
  RoomSortSwitcher,
  RoomTabContent,
  RoomTabSwitcher,
} from "./room-view-sections";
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

  async function openFullscreenView(tab: RoomTab) {
    setFullscreenTab(tab);
    await toggleFullscreen();
  }

  return (
    <Shell className="grid w-[min(1440px,calc(100%_-_32px))] gap-4 py-5 pb-14 max-[620px]:w-[min(calc(100%_-_20px),1240px)] max-[620px]:gap-3 max-[620px]:py-3">
      <RoomHeader
        className={isSetupPhase ? undefined : "pb-2 max-[620px]:pb-2"}
      >
        <div className="grid gap-2">
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
            <Link
              aria-label="메인 화면으로 이동"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
              href="/"
            >
              <House className="h-4 w-4" />
            </Link>
            <RoomTitle className="min-w-0 truncate text-[clamp(22px,3vw,34px)]">
              {snapshot.room.name}
            </RoomTitle>
            <div className="flex min-w-0 shrink-0 items-center justify-end">
              {!isSetupPhase && !snapshot.room.isCompleted ? (
                <RunControls snapshot={snapshot} roomCode={roomCode} />
              ) : null}
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            {!isSetupPhase ? (
              <>
                <RoomTabSwitcher
                  activeTab={activeTab}
                  roomCode={roomCode}
                  useLinks
                />
                <RoomSortSwitcher
                  matchSortMode={matchSortMode}
                  onMatchSortModeChange={setMatchSortMode}
                  onStatusSortModeChange={setStatusSortMode}
                  statusSortMode={statusSortMode}
                  tab={activeTab}
                />
              </>
            ) : null}
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5">
              <RoomShare shareUrl={snapshot.room.shareUrl} />
              {!isSetupPhase ? (
                <Button
                  aria-label={`${roomTabLabel(activeTab)} 전체화면`}
                  disabled={!fullscreenAvailable}
                  onClick={() => {
                    void openFullscreenView(activeTab);
                  }}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                >
                  <Maximize2 />
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </RoomHeader>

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
