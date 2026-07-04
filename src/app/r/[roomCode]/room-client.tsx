"use client";

import { House, Maximize2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import {
  Eyebrow,
  Notice,
  Panel,
  PanelBody,
  RoomHeader,
  RoomTitle,
  SectionHeading,
  Shell,
} from "@/components/ttscore/app-chrome";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { RoomControlPanel } from "./room-controls";
import { GroupsKnockoutOverview } from "./room-groups-knockout";
import { useRoomLiveState } from "./room-live-state";
import { MatchCard, MatchListSection } from "./room-matches";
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
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                aria-label="메인 화면으로 이동"
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 font-mono text-xs font-black text-primary shadow-sm transition hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
                href="/"
              >
                <span className="grid h-5 w-5 place-items-center rounded-md bg-primary text-primary-foreground">
                  <House className="h-3.5 w-3.5" />
                </span>
                TTScore
              </Link>
              <Eyebrow>경기방</Eyebrow>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <RunControls snapshot={snapshot} roomCode={roomCode} />
            </div>
          </div>
          <RoomTitle>{snapshot.room.name}</RoomTitle>
          <RoomShare
            roomName={snapshot.room.name}
            shareUrl={snapshot.room.shareUrl}
          />
        </div>
      </RoomHeader>

      {snapshot.room.isCompleted ? (
        <Notice>종료된 경기방입니다. 결과는 보존됩니다.</Notice>
      ) : null}

      <GroupsKnockoutOverview snapshot={snapshot} />

      <section className="grid items-start gap-3.5">
        <Panel
          className="overflow-hidden border-l-4 border-l-table"
          id="status"
        >
          <PanelBody>
            <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
              <div className="min-w-0">
                <h2 className="m-0 text-base font-black text-foreground">
                  현황
                </h2>
                <p className="m-0 font-mono text-[11px] font-black uppercase text-muted-foreground">
                  행 기준 세트
                </p>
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
              roomCode={roomCode}
              showMatchButtons
              snapshot={snapshot}
            />
          </PanelBody>
        </Panel>
      </section>

      <MatchListSection
        memberIndexById={memberIndexById}
        roomCode={roomCode}
        snapshot={snapshot}
      />

      {snapshot.bracket.matches.length > 0 ? (
        <section className="grid gap-4" id="matches">
          <SectionHeading
            title="본선 경기"
            meta={`${snapshot.bracket.matches.length} matches`}
          />
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
            {snapshot.bracket.matches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        </section>
      ) : null}

      <RoomControlPanel snapshot={snapshot} roomCode={roomCode} />
    </Shell>
  );
}
