"use client";

import { Shrink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import { MatchListSection, type MatchSortMode } from "./room-matches";
import {
  type MatchDraft,
  RoundRobinMatrix,
  RoundRobinSummary,
} from "./room-matrix";
import type { AggregateSortMode } from "./room-matrix-summary";
import { SegmentedButton } from "./room-segmented-controls";
import { RoomShare } from "./room-share";
import type { RoomTab } from "./room-tabs";

export function StatusOnlyView({
  snapshot,
  members,
  memberIndexById,
  matchDrafts,
  matchSortMode,
  exitFullscreen,
  onMatchSortModeChange,
  onStatusSortModeChange,
  onViewModeChange,
  shareUrl,
  viewMode,
  statusSortMode,
}: {
  snapshot: RoomSnapshot;
  members: RoomSnapshot["members"];
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  matchSortMode: MatchSortMode;
  exitFullscreen: () => Promise<void>;
  onMatchSortModeChange: (mode: MatchSortMode) => void;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  onViewModeChange: (tab: RoomTab) => void;
  shareUrl: string;
  viewMode: RoomTab;
  statusSortMode: AggregateSortMode;
}) {
  const roomCode = snapshot.room.code;

  async function goBackToRoom() {
    await exitFullscreen();
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)]">
        <header className="flex min-h-0 flex-wrap items-center justify-between gap-2 px-2 py-2 text-foreground">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
              <legend className="sr-only">전체화면 보기</legend>
              <SegmentedButton
                active={viewMode === "status"}
                label="현황"
                onClick={() => onViewModeChange("status")}
              />
              <SegmentedButton
                active={viewMode === "matches"}
                label="경기"
                onClick={() => onViewModeChange("matches")}
              />
            </fieldset>
            {viewMode === "status" ? (
              <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
                <legend className="sr-only">현황 정렬</legend>
                <SegmentedButton
                  active={statusSortMode === "index"}
                  label="선수순"
                  onClick={() => onStatusSortModeChange("index")}
                />
                <SegmentedButton
                  active={statusSortMode === "rank"}
                  label="순위순"
                  onClick={() => onStatusSortModeChange("rank")}
                />
              </fieldset>
            ) : null}
            {viewMode === "matches" ? (
              <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
                <legend className="sr-only">경기 정렬</legend>
                <SegmentedButton
                  active={matchSortMode === "index"}
                  label="순서순"
                  onClick={() => onMatchSortModeChange("index")}
                />
                <SegmentedButton
                  active={matchSortMode === "status"}
                  label="현황순"
                  onClick={() => onMatchSortModeChange("status")}
                />
              </fieldset>
            ) : null}
          </div>
          <div className="flex items-center justify-end gap-1.5">
            <RoomShare shareUrl={shareUrl} />
            <Button
              aria-label="전체화면 해제"
              onClick={goBackToRoom}
              size="icon-sm"
              title="전체화면 해제"
              type="button"
              variant="outline"
            >
              <Shrink />
            </Button>
          </div>
        </header>
        <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto overflow-x-hidden p-2">
          <div className="my-auto w-full min-w-0">
            {viewMode === "status" ? (
              <div className="grid w-full min-w-0 gap-3">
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
            {viewMode === "matches" ? (
              <MatchListSection
                embedded
                matchDrafts={matchDrafts}
                memberIndexById={memberIndexById}
                roomCode={roomCode}
                sortMode={matchSortMode}
                snapshot={snapshot}
              />
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
