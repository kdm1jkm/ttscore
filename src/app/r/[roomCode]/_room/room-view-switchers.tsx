import Link from "next/link";
import type * as React from "react";
import { Button } from "@/components/ui/button";
import type { AggregateSortMode, MatchSortMode } from "@/lib/room-sort-modes";
import { cn } from "@/lib/utils";
import { type RoomTab, roomTabHref, roomTabLabel, roomTabs } from "./room-tabs";

function SegmentedControl({
  className,
  label,
  ...props
}: React.ComponentProps<"fieldset"> & { label: string }) {
  return (
    <fieldset
      className={cn(
        "m-0 flex min-w-0 rounded-lg border border-border bg-card p-0.5",
        className,
      )}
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
        "h-7 px-3 text-[13px] aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90",
        !active &&
          "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary",
        className,
      )}
      size="sm"
      variant={active ? "default" : "ghost"}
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
      <Link href={href}>{label}</Link>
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
