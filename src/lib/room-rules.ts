export const minimumScheduleMemberCount = 2;

export function hasEnoughMembersForSchedule(memberCount: number) {
  return memberCount >= minimumScheduleMemberCount;
}
