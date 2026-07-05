"use client";

import { House, Maximize2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Notice,
  Panel,
  PanelBody,
  RoomHeader,
  RoomTitle,
  Shell,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import {
  readRoomViewPreferences,
  updateRoomViewPreferences,
} from "@/lib/room-view-preferences";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import type { RoomSnapshot } from "@/server/rooms";
import { RoomControlPanel } from "./room-controls";
import { useRoomLiveState } from "./room-live-state";
import { MatchListSection, type MatchSortMode } from "./room-matches";
import { RoundRobinMatrix, RoundRobinSummary } from "./room-matrix";
import type { AggregateSortMode } from "./room-matrix-summary";
import { RunControls } from "./room-run-controls";
import { RoomShare } from "./room-share";
import { StatusOnlyView } from "./room-status-view";
import { type RoomTab, roomTabHref, roomTabLabel } from "./room-tabs";

type Props = {
  activeTab?: RoomTab;
  initialSnapshot: RoomSnapshot;
};

export function RoomClient({ activeTab = "status", initialSnapshot }: Props) {
  const { matchDrafts, snapshot } = useRoomLiveState(initialSnapshot);
  const roomCode = snapshot.room.code;
  const [statusSortMode, setStatusSortMode] =
    useState<AggregateSortMode>("index");
  const [matchSortMode, setMatchSortMode] = useState<MatchSortMode>("index");
  const [fullscreenTab, setFullscreenTab] = useState<RoomTab>(activeTab);
  const [preferencesRoomCode, setPreferencesRoomCode] = useState("");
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

  useEffect(() => {
    const preferences = readRoomViewPreferences(roomCode);

    if (preferences.statusSortMode) {
      setStatusSortMode(preferences.statusSortMode);
    }

    if (preferences.matchSortMode) {
      setMatchSortMode(preferences.matchSortMode);
    }

    if (preferences.fullscreenTab) {
      setFullscreenTab(preferences.fullscreenTab);
    }

    setPreferencesRoomCode(roomCode);
  }, [roomCode]);

  useEffect(() => {
    if (preferencesRoomCode !== roomCode) {
      return;
    }

    updateRoomViewPreferences(roomCode, {
      fullscreenTab,
      matchSortMode,
      statusSortMode,
    });
  }, [
    fullscreenTab,
    matchSortMode,
    preferencesRoomCode,
    roomCode,
    statusSortMode,
  ]);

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
              <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
                <legend className="sr-only">경기방 보기</legend>
                <RoomTabButton
                  active={activeTab === "status"}
                  href={roomTabHref({ roomCode, tab: "status" })}
                  label="현황"
                />
                <RoomTabButton
                  active={activeTab === "matches"}
                  href={roomTabHref({ roomCode, tab: "matches" })}
                  label="경기"
                />
              </fieldset>
            ) : null}
            {!isSetupPhase && activeTab === "status" ? (
              <fieldset className="m-0 flex min-w-0 shrink-0 rounded-lg border border-border bg-card p-0.5">
                <legend className="sr-only">현황 정렬</legend>
                <SortModeButton
                  active={statusSortMode === "index"}
                  label="선수순"
                  onClick={() => setStatusSortMode("index")}
                />
                <SortModeButton
                  active={statusSortMode === "rank"}
                  label="순위순"
                  onClick={() => setStatusSortMode("rank")}
                />
              </fieldset>
            ) : null}
            {!isSetupPhase && activeTab === "matches" ? (
              <fieldset className="m-0 flex min-w-0 shrink-0 rounded-lg border border-border bg-card p-0.5">
                <legend className="sr-only">경기 정렬</legend>
                <SortModeButton
                  active={matchSortMode === "index"}
                  label="순서순"
                  onClick={() => setMatchSortMode("index")}
                />
                <SortModeButton
                  active={matchSortMode === "status"}
                  label="현황순"
                  onClick={() => setMatchSortMode("status")}
                />
              </fieldset>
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
            {activeTab === "status" ? (
              <div className="grid gap-3">
                <RoundRobinMatrix
                  matchDrafts={matchDrafts}
                  memberIndexById={memberIndexById}
                  members={members}
                  sortMode={statusSortMode}
                  snapshot={snapshot}
                />
                <div className="min-[960px]:hidden">
                  <RoundRobinSummary
                    matchDrafts={matchDrafts}
                    memberIndexById={memberIndexById}
                    members={members}
                    sortMode={statusSortMode}
                    snapshot={snapshot}
                  />
                </div>
              </div>
            ) : null}
            {activeTab === "matches" ? (
              <MatchListSection
                embedded
                matchDrafts={matchDrafts}
                memberIndexById={memberIndexById}
                roomCode={roomCode}
                sortMode={matchSortMode}
                snapshot={snapshot}
              />
            ) : null}
          </PanelBody>
        </Panel>
      )}
    </Shell>
  );
}

function SortModeButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-pressed={active}
      className={`h-7 px-3 text-[13px] ${
        active
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary"
      }`}
      onClick={onClick}
      size="sm"
      type="button"
      variant={active ? "default" : "ghost"}
    >
      {label}
    </Button>
  );
}

function RoomTabButton({
  active,
  href,
  label,
}: {
  active: boolean;
  href: string;
  label: string;
}) {
  return (
    <Button
      asChild
      aria-pressed={active}
      className={`h-7 px-3 text-[13px] ${
        active
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary"
      }`}
      size="sm"
      variant={active ? "default" : "ghost"}
    >
      <Link href={href}>{label}</Link>
    </Button>
  );
}
