export function participantDeleteAllowed({
  canManageParticipants,
  hasMatches,
}: {
  canManageParticipants: boolean;
  hasMatches: boolean;
}) {
  return canManageParticipants && !hasMatches;
}

export function participantMoveDisabled({
  direction,
  index,
  memberCount,
}: {
  direction: "up" | "down";
  index: number;
  memberCount: number;
}) {
  return direction === "up" ? index <= 0 : index >= memberCount - 1;
}
