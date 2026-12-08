import type * as React from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type RoomTab, roomTabHref, roomTabLabel, roomTabs } from "./room-tabs";
import type { AggregateSortMode, MatchSortMode } from "./sort-modes.ts";

function SegmentedControl({
  className,
  label,
  ...props
}: React.ComponentProps<"fieldset"> & { label: string }) {
  return (
    <fieldset
      className={cn("m-0 flex min-w-0 gap-4 border-0 p-0", className)}
      {...props}
    >
      <legend className="sr-only">{label}</legend>
      {props.children}
    </fieldset>
  );
}

function SegmentedControlItem({
  active,
  className,
  ...props
}: React.ComponentProps<typeof Button> & { active: boolean }) {
  return (
    <Button
      aria-pressed={active}
      className={cn(
        "h-8 rounded-none border-0 border-b-2 px-0 text-sm hover:bg-transparent",
        active
          ? "border-foreground text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
        className,
      )}
      size="sm"
      variant="ghost"
      {...props}
    />
  );
}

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
    <SegmentedControlItem active={active} onClick={onClick} type="button">
      {label}
    </SegmentedControlItem>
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
    <SegmentedControlItem active={active} asChild>
      <Link to={href}>{label}</Link>
    </SegmentedControlItem>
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
    <SegmentedControl className="shrink-0" label={label}>
      {options.map((option) => (
        <SegmentedButton
          active={value === option.value}
          key={option.value}
          label={option.label}
          onClick={() => onChange(option.value)}
        />
      ))}
    </SegmentedControl>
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
    <SegmentedControl label="경기방 보기">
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
    </SegmentedControl>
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
