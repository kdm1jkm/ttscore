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

export function normalizedDisplayName(displayName: string) {
  return displayName.trim();
}

export function displayNameLengthMessage() {
  return `참가자 이름을 ${minimumDisplayNameLength}-${maximumDisplayNameLength}자로 입력해 주세요.`;
}

export function displayNameInput(displayName: string) {
  const normalizedName = normalizedDisplayName(displayName);

  return hasValidDisplayNameLength(normalizedName)
    ? { displayName: normalizedName, message: "", ok: true as const }
    : {
        displayName: normalizedName,
        message: displayNameLengthMessage(),
        ok: false as const,
      };
}

export function scheduleMemberCountMessage() {
  return `참가자가 ${minimumScheduleMemberCount}명 이상 필요합니다.`;
}
