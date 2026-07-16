export const roomAccessModes = ["edit", "view"] as const;

export type RoomAccessMode = (typeof roomAccessModes)[number];

export function canEditRoom(access: RoomAccessMode) {
  return access === "edit";
}
