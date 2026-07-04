"use client";

import { House, Maximize2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import type { RoomSnapshot } from "@/server/rooms";
import { RoomControlPanel } from "./room-controls";
import { useRoomLiveState } from "./room-live-state";
import { MatchListSection } from "./room-matches";
import { RoundRobinMatrix, RoundRobinSummary } from "./room-matrix";
import {
  AggregateSortControl,
  type AggregateSortMode,
} from "./room-matrix-summary";
import { RunControls } from "./room-run-controls";
import { RoomShare } from "./room-share";
import { StatusOnlyView } from "./room-status-view";

type RoomTab = "matrix" | "summary" | "matches";
export type RoomViewMode = "default" | RoomTab;

type Props = {
  initialSnapshot: RoomSnapshot;
  viewMode?: RoomViewMode;
};

export function RoomClient({ initialSnapshot, viewMode = "default" }: Props) {
  const [activeTab, setActiveTab] = useState<RoomTab>("matrix");
  const [sortMode, setSortMode] = useState<AggregateSortMode>("rank");
  const router = useRouter();
  const { matchDrafts, snapshot } = useRoomLiveState(initialSnapshot);
  const roomCode = snapshot.room.code;
  const isSetupPhase =
    !snapshot.room.isCompleted &&
    snapshot.room.phase === "setup" &&
    snapshot.room.status === "setup";

  const approvedMembers = snapshot.members;
  const memberIndexById = useMemo(
    () =>
      new Map(
        approvedMembers.map((member, index) => [member.id, index + 1] as const),
      ),
    [approvedMembers],
  );
  if (viewMode !== "default") {
    return (
      <StatusOnlyView
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        members={approvedMembers}
        snapshot={snapshot}
        viewMode={viewMode}
      />
    );
  }

  async function openFullscreenView(tab: RoomTab) {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {}

    router.push(`/r/${roomCode}?view=${tab}`);
  }

  return (
    <Shell className="grid w-[min(1680px,calc(100%_-_32px))] gap-4 py-5 pb-14 max-[620px]:w-[min(calc(100%_-_20px),1240px)] max-[620px]:gap-3 max-[620px]:py-3">
      <RoomHeader>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 min-[621px]:flex min-[621px]:justify-between min-[621px]:gap-3">
          <Link
            aria-label="메인 화면으로 이동"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
            href="/"
          >
            <House className="h-4 w-4" />
          </Link>
          <div className="col-span-2 row-start-2 min-w-0 min-[621px]:col-auto min-[621px]:row-auto min-[621px]:flex-1">
            <RoomTitle className="truncate text-[clamp(22px,3vw,34px)]">
              {snapshot.room.name}
            </RoomTitle>
          </div>
          <div className="col-start-2 row-start-1 flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2 min-[621px]:col-auto min-[621px]:row-auto">
            <RoomShare shareUrl={snapshot.room.shareUrl} />
            {!isSetupPhase && !snapshot.room.isCompleted ? (
              <RunControls snapshot={snapshot} roomCode={roomCode} />
            ) : null}
          </div>
        </div>
      </RoomHeader>

      {snapshot.room.isCompleted ? (
        <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
      ) : null}

      {isSetupPhase ? (
        <RoomControlPanel snapshot={snapshot} roomCode={roomCode} />
      ) : (
        <Panel className="min-w-0 overflow-visible border-t-0" id="status">
          <PanelBody className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
                <legend className="sr-only">경기방 보기</legend>
                <RoomTabButton
                  active={activeTab === "matrix"}
                  label="현황"
                  onClick={() => setActiveTab("matrix")}
                />
                <RoomTabButton
                  active={activeTab === "summary"}
                  label="집계"
                  onClick={() => setActiveTab("summary")}
                />
                <RoomTabButton
                  active={activeTab === "matches"}
                  label="경기"
                  onClick={() => setActiveTab("matches")}
                />
              </fieldset>
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                {activeTab === "summary" ? (
                  <AggregateSortControl
                    onSortModeChange={setSortMode}
                    sortMode={sortMode}
                  />
                ) : null}
                <Button
                  aria-label={`${roomTabLabel(activeTab)} 전체화면`}
                  onClick={() => {
                    void openFullscreenView(activeTab);
                  }}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                >
                  <Maximize2 />
                </Button>
              </div>
            </div>
            {activeTab === "matrix" ? (
              <RoundRobinMatrix
                matchDrafts={matchDrafts}
                memberIndexById={memberIndexById}
                members={approvedMembers}
                sortMode="index"
                snapshot={snapshot}
              />
            ) : null}
            {activeTab === "summary" ? (
              <RoundRobinSummary
                matchDrafts={matchDrafts}
                memberIndexById={memberIndexById}
                members={approvedMembers}
                sortMode={sortMode}
                snapshot={snapshot}
              />
            ) : null}
            {activeTab === "matches" ? (
              <MatchListSection
                embedded
                matchDrafts={matchDrafts}
                memberIndexById={memberIndexById}
                roomCode={roomCode}
                snapshot={snapshot}
              />
            ) : null}
          </PanelBody>
        </Panel>
      )}
    </Shell>
  );
}

function roomTabLabel(tab: RoomTab) {
  if (tab === "summary") {
    return "집계";
  }

  if (tab === "matches") {
    return "경기";
  }

  return "현황";
}

function RoomTabButton({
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
