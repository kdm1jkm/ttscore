export const minimumScheduleMemberCount = 2;
export const minimumDisplayNameLength = 2;
export const maximumDisplayNameLength = 40;
export const maximumAffiliationLength = 40;

export function hasEnoughMembersForSchedule(memberCount: number) {
  return memberCount >= minimumScheduleMemberCount;
}

function hasValidDisplayNameLength(displayName: string) {
  return (
    displayName.length >= minimumDisplayNameLength &&
    displayName.length <= maximumDisplayNameLength
  );
}

function normalizedDisplayName(displayName: string) {
  return displayName.trim();
}

function displayNameLengthMessage() {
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

export function affiliationInput(affiliation: string | undefined) {
  const normalizedAffiliation = String(affiliation ?? "")
    .split("")
    .filter(isAllowedShortTextChar)
    .join("")
    .trim()
    .slice(0, maximumAffiliationLength);

  return {
    affiliation: normalizedAffiliation || undefined,
    message: "",
    ok: true as const,
  };
}

export function scheduleMemberCountMessage() {
  return `참가자가 ${minimumScheduleMemberCount}명 이상 필요합니다.`;
}

function isAllowedShortTextChar(char: string) {
  const code = char.charCodeAt(0);
  return code > 31 && code !== 127;
}
