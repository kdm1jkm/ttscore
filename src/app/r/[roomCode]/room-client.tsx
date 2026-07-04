"use client";

import { House, Maximize2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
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
import { RoundRobinMatrix } from "./room-matrix";
import { RunControls } from "./room-run-controls";
import { RoomShare } from "./room-share";
import { StatusOnlyView } from "./room-status-view";

type RoomViewMode = "default" | "status";

type Props = {
  initialSnapshot: RoomSnapshot;
  viewMode?: RoomViewMode;
};

export function RoomClient({ initialSnapshot, viewMode = "default" }: Props) {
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
  if (viewMode === "status") {
    return (
      <StatusOnlyView
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        members={approvedMembers}
        snapshot={snapshot}
      />
    );
  }

  return (
    <Shell className="grid gap-4 py-5 pb-14 max-[620px]:gap-3 max-[620px]:py-3">
      <RoomHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              aria-label="메인 화면으로 이동"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border bg-card text-primary transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
              href="/"
            >
              <House className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <RoomTitle className="truncate text-[clamp(22px,3vw,34px)]">
                {snapshot.room.name}
              </RoomTitle>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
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
        <>
          <section className="grid items-start gap-3.5">
            <Panel className="overflow-visible" id="status">
              <PanelBody>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="m-0 text-[17px] font-extrabold text-foreground">
                      현황
                    </h2>
                  </div>
                  <Button asChild size="icon-sm" variant="outline">
                    <Link
                      aria-label="현황 화면만 보기"
                      href={`/r/${roomCode}?view=status`}
                    >
                      <Maximize2 />
                    </Link>
                  </Button>
                </div>
                <RoundRobinMatrix
                  matchDrafts={matchDrafts}
                  memberIndexById={memberIndexById}
                  members={approvedMembers}
                  snapshot={snapshot}
                />
              </PanelBody>
            </Panel>
          </section>

          <MatchListSection
            matchDrafts={matchDrafts}
            memberIndexById={memberIndexById}
            roomCode={roomCode}
            snapshot={snapshot}
          />
        </>
      )}
    </Shell>
  );
}
