export const roomMessages = {
  duplicateSchedule: "이미 대진이 생성되었습니다.",
  scheduleRequired: "대진을 생성한 뒤 종료할 수 있습니다.",
  matchNotFound: "경기를 찾을 수 없습니다.",
  memberNotFound: "참가자를 찾을 수 없습니다.",
  missingProgressScore: "진행 점수를 찾을 수 없습니다.",
  participantSetupClosed: "대진 생성 후에는 참가자 관리를 변경할 수 없습니다.",
  readOnlyAccess: "보기 전용 링크에서는 변경할 수 없습니다.",
  roomClosed: "종료되어 변경할 수 없습니다.",
  invalidCorrection: "확정된 세트는 마지막 세트만 되돌릴 수 있습니다.",
  eliminationCorrectionLocked:
    "다음 라운드 경기가 이미 만들어져 토너먼트 결과를 바꿀 수 없습니다.",
  memberLimitReached: "참가자는 512명까지 추가할 수 있습니다.",
  invalidRequest: "요청이 올바르지 않습니다.",
  invalidScoreOperation:
    "점수 변경 요청이 올바르지 않습니다. 최신 상태를 다시 조회해 주세요.",
  conflictingOperation: "같은 점수 연산 ID에 다른 내용을 사용할 수 없습니다.",
  scoreModeMismatch: "점수 기록 방식과 입력이 일치하지 않습니다.",
  detailedScoreOnly: "세부 점수 방식에서만 점수를 기록할 수 있습니다.",
  winnerOnlyScoreOnly: "세부 점수 방식입니다.",
} as const;
