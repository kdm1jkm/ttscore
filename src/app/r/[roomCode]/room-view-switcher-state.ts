import type { AggregateSortMode, MatchSortMode } from "@/lib/room-sort-modes";
import type { RoomTab } from "./room-tabs";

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

export function roomSortSwitcherState(tab: RoomTab) {
  return roomSortSwitchers[tab];
}
