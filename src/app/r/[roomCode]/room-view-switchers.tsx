"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { AggregateSortMode, MatchSortMode } from "@/lib/room-sort-modes";
import { type RoomTab, roomTabHref, roomTabLabel, roomTabs } from "./room-tabs";

const segmentedButtonClass =
  "h-7 px-3 text-[13px] aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90";

const statusSortOptions = [
  { label: "선수순", value: "index" },
  { label: "순위순", value: "rank" },
] as const satisfies ReadonlyArray<{ label: string; value: AggregateSortMode }>;

const matchSortOptions = [
  { label: "순서순", value: "index" },
  { label: "현황순", value: "status" },
] as const satisfies ReadonlyArray<{ label: string; value: MatchSortMode }>;

const roomSortSwitchers = {
  matches: { kind: "match", label: "경기 정렬", options: matchSortOptions },
  status: { kind: "status", label: "현황 정렬", options: statusSortOptions },
} as const satisfies Record<
  RoomTab,
  | {
      kind: "match";
      label: string;
      options: ReadonlyArray<{ label: string; value: MatchSortMode }>;
    }
  | {
      kind: "status";
      label: string;
      options: ReadonlyArray<{ label: string; value: AggregateSortMode }>;
    }
>;

function inactiveClass(active: boolean) {
  return active
    ? ""
    : "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary";
}

function roomSortSwitcherState(tab: RoomTab) {
  return roomSortSwitchers[tab];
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

function SortFieldset<Mode extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (mode: Mode) => void;
  options: ReadonlyArray<{ label: string; value: Mode }>;
  value: Mode;
}) {
  return (
    <fieldset className="m-0 flex min-w-0 shrink-0 rounded-lg border border-border bg-card p-0.5">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <SegmentedButton
          active={value === option.value}
          key={option.value}
          label={option.label}
          onClick={() => onChange(option.value)}
        />
      ))}
    </fieldset>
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
      {useLinks
        ? roomTabs.map((tab) => (
            <SegmentedLink
              active={activeTab === tab}
              href={roomTabHref({ roomCode, tab })}
              key={tab}
              label={roomTabLabel(tab)}
            />
          ))
        : roomTabs.map((tab) => (
            <SegmentedButton
              active={activeTab === tab}
              key={tab}
              label={roomTabLabel(tab)}
              onClick={() => onTabChange?.(tab)}
            />
          ))}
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
  const state = roomSortSwitcherState(tab);

  if (state.kind === "status") {
    return (
      <SortFieldset
        label={state.label}
        onChange={onStatusSortModeChange}
        options={state.options}
        value={statusSortMode}
      />
    );
  }

  return (
    <SortFieldset
      label={state.label}
      onChange={onMatchSortModeChange}
      options={state.options}
      value={matchSortMode}
    />
  );
}
