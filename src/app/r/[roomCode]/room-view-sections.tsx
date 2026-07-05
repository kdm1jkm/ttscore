"use client";

import type { RoomSnapshot } from "@/server/rooms";
import type { AggregateSortMode } from "./room-aggregate-ranking";
import { MatchListSection, type MatchSortMode } from "./room-matches";
import { type MatchDraft, RoundRobinMatrix } from "./room-matrix";
import { RoundRobinSummary } from "./room-matrix-summary";
import { SegmentedButton, SegmentedLink } from "./room-segmented-controls";
import { type RoomTab, roomTabHref } from "./room-tabs";

export function RoomTabSwitcher({
  activeTab,
  roomCode,
  useLinks,
  onTabChange,
}: {
  activeTab: RoomTab;
  roomCode: string;
  useLinks: boolean;
  onTabChange?: (tab: RoomTab) => void;
}) {
  return (
    <fieldset className="m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5">
      <legend className="sr-only">경기방 보기</legend>
      {useLinks ? (
        <>
          <SegmentedLink
            active={activeTab === "status"}
            href={roomTabHref({ roomCode, tab: "status" })}
            label="현황"
          />
          <SegmentedLink
            active={activeTab === "matches"}
            href={roomTabHref({ roomCode, tab: "matches" })}
            label="경기"
          />
        </>
      ) : (
        <>
          <SegmentedButton
            active={activeTab === "status"}
            label="현황"
            onClick={() => onTabChange?.("status")}
          />
          <SegmentedButton
            active={activeTab === "matches"}
            label="경기"
            onClick={() => onTabChange?.("matches")}
          />
        </>
      )}
    </fieldset>
  );
}

export function RoomSortSwitcher({
  matchSortMode,
  onMatchSortModeChange,
  onStatusSortModeChange,
  statusSortMode,
  tab,
}: {
  matchSortMode: MatchSortMode;
  onMatchSortModeChange: (mode: MatchSortMode) => void;
  onStatusSortModeChange: (mode: AggregateSortMode) => void;
  statusSortMode: AggregateSortMode;
  tab: RoomTab;
}) {
  if (tab === "status") {
    return (
      <fieldset className="m-0 flex min-w-0 shrink-0 rounded-lg border border-border bg-card p-0.5">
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
    );
  }

  return (
    <fieldset className="m-0 flex min-w-0 shrink-0 rounded-lg border border-border bg-card p-0.5">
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
  );
}

export function RoomTabContent({
  matchDrafts,
  matchSortMode,
  memberIndexById,
  members,
  roomCode,
  snapshot,
  statusSortMode,
  tab,
}: {
  matchDrafts: Record<string, MatchDraft>;
  matchSortMode: MatchSortMode;
  memberIndexById: Map<string, number>;
  members: RoomSnapshot["members"];
  roomCode: string;
  snapshot: RoomSnapshot;
  statusSortMode: AggregateSortMode;
  tab: RoomTab;
}) {
  if (tab === "matches") {
    return (
      <MatchListSection
        embedded
        matchDrafts={matchDrafts}
        memberIndexById={memberIndexById}
        roomCode={roomCode}
        sortMode={matchSortMode}
        snapshot={snapshot}
      />
    );
  }

  return (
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
  );
}
