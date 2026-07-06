"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { AggregateSortMode, MatchSortMode } from "@/lib/room-sort-modes";
import { type RoomTab, roomTabHref, roomTabLabel, roomTabs } from "./room-tabs";
import {
  matchSortOptions,
  roomSortSwitcherKind,
  roomSortSwitcherLabel,
  statusSortOptions,
} from "./room-view-switcher-state";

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
  if (roomSortSwitcherKind(tab) === "status") {
    return (
      <SortFieldset
        label={roomSortSwitcherLabel(tab)}
        onChange={onStatusSortModeChange}
        options={statusSortOptions}
        value={statusSortMode}
      />
    );
  }

  return (
    <SortFieldset
      label={roomSortSwitcherLabel(tab)}
      onChange={onMatchSortModeChange}
      options={matchSortOptions}
      value={matchSortMode}
    />
  );
}
