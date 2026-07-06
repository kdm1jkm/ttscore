const roomTabItems = [
  { label: "현황", segment: "status", value: "status" },
  { label: "경기", segment: "matches", value: "matches" },
] as const;

export type RoomTab = (typeof roomTabItems)[number]["value"];

export const roomTabs = roomTabItems.map((tab) => tab.value);

export function roomTabLabel(tab: RoomTab) {
  return roomTabItem(tab).label;
}

export function roomTabSegment(tab: RoomTab) {
  return roomTabItem(tab).segment;
}

export function roomTabFromSegment(
  segment: string | undefined,
): RoomTab | null {
  return roomTabItems.find((tab) => tab.segment === segment)?.value ?? null;
}

function roomTabItem(tab: RoomTab) {
  return roomTabItems.find((item) => item.value === tab) ?? roomTabItems[0];
}

export function roomTabHref({
  roomCode,
  tab,
}: {
  roomCode: string;
  tab: RoomTab;
}) {
  return `${roomHref(roomCode)}/${roomTabSegment(tab)}`;
}

export function roomHref(roomCode: string) {
  return `/r/${roomCode}`;
}

export function roomMatchHref({
  matchIndex,
  roomCode,
}: {
  matchIndex: number;
  roomCode: string;
}) {
  return `${roomHref(roomCode)}/m/${matchIndex}`;
}
