export const minimumScheduleMemberCount = 2;
export const maximumRoundRobinMembers = 64;
export const maximumAffiliationLength = 40;

export function hasEnoughMembersForSchedule(memberCount: number) {
  return memberCount >= minimumScheduleMemberCount;
}

function normalizedDisplayName(displayName: string) {
  return displayName.trim();
}

export function displayNameInput(displayName: string) {
  const normalizedName = normalizedDisplayName(displayName);

  return normalizedName
    ? { displayName: normalizedName, message: "", ok: true as const }
    : {
        displayName: normalizedName,
        message: "참가자 이름을 입력해 주세요.",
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

export function roundRobinMemberLimitMessage() {
  return `풀리그 참가자는 ${maximumRoundRobinMembers}명까지 추가할 수 있습니다.`;
}

function isAllowedShortTextChar(char: string) {
  const code = char.charCodeAt(0);
  return code > 31 && code !== 127;
}
