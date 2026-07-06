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

export function roomSortSwitcherKind(tab: RoomTab) {
  return tab === "status" ? "status" : "match";
}

export function roomSortSwitcherLabel(tab: RoomTab) {
  return roomSortSwitcherKind(tab) === "status" ? "현황 정렬" : "경기 정렬";
}
