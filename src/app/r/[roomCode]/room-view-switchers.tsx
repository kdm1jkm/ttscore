"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { AggregateSortMode } from "./room-aggregate-ranking";
import type { MatchSortMode } from "./room-match-display";
import { type RoomTab, roomTabHref } from "./room-tabs";

const segmentedButtonClass =
  "h-7 px-3 text-[13px] aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90";

function inactiveClass(active: boolean) {
  return active
    ? ""
    : "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary";
}

function SegmentedButton({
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
      className={`${segmentedButtonClass} ${inactiveClass(active)}`}
      onClick={onClick}
      size="sm"
      type="button"
      variant={active ? "default" : "ghost"}
    >
      {label}
    </Button>
  );
}

function SegmentedLink({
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
      className={`${segmentedButtonClass} ${inactiveClass(active)}`}
      size="sm"
      variant={active ? "default" : "ghost"}
    >
      <Link href={href}>{label}</Link>
    </Button>
  );
}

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
