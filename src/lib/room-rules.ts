export const minimumScheduleMemberCount = 2;
export const minimumDisplayNameLength = 2;
export const maximumDisplayNameLength = 40;

export function hasEnoughMembersForSchedule(memberCount: number) {
  return memberCount >= minimumScheduleMemberCount;
}

export function hasValidDisplayNameLength(displayName: string) {
  return (
    displayName.length >= minimumDisplayNameLength &&
    displayName.length <= maximumDisplayNameLength
  );
}
