import {
  hasEnoughMembersForSchedule,
  minimumScheduleMemberCount,
} from "../../../lib/room-rules.ts";

export function runControlState({
  hasMatches,
  isCompleted,
  memberCount,
}: {
  hasMatches: boolean;
  isCompleted: boolean;
  memberCount: number;
}) {
  const showStartAction = !isCompleted && !hasMatches;

  return {
    canGenerateSchedule:
      showStartAction && hasEnoughMembersForSchedule(memberCount),
    startActionTitle: hasEnoughMembersForSchedule(memberCount)
      ? "경기 시작"
      : `참가자 ${minimumScheduleMemberCount}명 이상 필요`,
    showCompleteAction: !isCompleted && hasMatches,
    showStartAction,
  };
}
