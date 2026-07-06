import type { AggregateSortMode, MatchSortMode } from "@/lib/room-sort-modes";
import type { RoomTab } from "./room-tabs";

export const statusSortOptions = [
  { label: "선수순", value: "index" },
  { label: "순위순", value: "rank" },
] as const satisfies ReadonlyArray<{ label: string; value: AggregateSortMode }>;

export const matchSortOptions = [
  { label: "순서순", value: "index" },
  { label: "현황순", value: "status" },
] as const satisfies ReadonlyArray<{ label: string; value: MatchSortMode }>;

const roomSortSwitchers = {
  matches: { kind: "match", label: "경기 정렬" },
  status: { kind: "status", label: "현황 정렬" },
} as const satisfies Record<
  RoomTab,
  { kind: "match" | "status"; label: string }
>;

export function roomSortSwitcherKind(tab: RoomTab) {
  return roomSortSwitchers[tab].kind;
}

export function roomSortSwitcherLabel(tab: RoomTab) {
  return roomSortSwitchers[tab].label;
}
