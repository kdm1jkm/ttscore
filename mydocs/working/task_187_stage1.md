# Task #187 Stage 1 보고서 — 이름 입력 정책 정리

GitHub Issue: [#187](https://github.com/kdm1jkm/ttscore/issues/187)
구현계획서: [`task_187_impl.md`](../plans/task_187_impl.md)
Stage: 1

## 단계 목적

참가자 이름에서 최소·최대 글자 수 제한을 제거하고, 빈 이름 거부와 제어 문자 제거라는 기존 입력 품질 정책은 유지한다. 생성 화면과 기존 방의 참가자 추가 폼, 서버 액션 초안 파서가 동일한 정책을 적용하게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-rules.ts` | 이름을 공백 제거 후 비어 있지 않은지만 검증하도록 변경했다. |
| `src/app/actions/room-form.ts` | 참가자 이름을 더 이상 잘라내지 않도록 입력 정리를 분리했다. |
| `src/app/actions/room-create-form.ts` | 생성 초안의 참가자 이름 100자 스키마 제한과 이름 중복 검사를 제거했다. |
| `src/app/create/create-room-setup.tsx` | 생성 화면의 최소 길이·동명이인 클라이언트 차단을 제거했다. |
| `src/app/r/[roomCode]/_controls/room-add-member-form.tsx` | 기존 방 참가자 추가 폼의 최소 길이 제약을 제거했다. |
| `tests/domain/room/room-rules.test.ts` | 한 글자·긴 이름 허용과 빈 이름 거부를 검증한다. |
| `tests/domain/room/room-form.test.ts` | 긴 이름 보존 및 동명이인 생성 초안 허용을 검증한다. |
| `mydocs/plans/task_187_impl.md` | 생성 초안 파서를 Stage 1 산출물로 명시했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 단계다. 기존 빈 이름 거부와 제어 문자 제거 동작은 보존했고, 참가자 이름의 길이·중복 제한만 제거했다. 제품 문서는 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm test -- tests/domain/room/room-rules.test.ts tests/domain/room/room-form.test.ts
pnpm lint
git diff --check
```

결과:

- OK — `pnpm test -- ...`가 전체 테스트 517개를 실행해 모두 통과했다. (package script가 전달된 파일 인자와 함께 전체 glob을 유지한다.)
- OK — 대상 이름 규칙·폼 테스트는 8개 모두 통과했다.
- OK — `pnpm lint`가 310개 파일을 검사해 오류 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 긴 이름의 대진·결과·현황표·순위 표시 흐름은 다음 Stage에서 참가자 ID 기준 회귀 테스트와 수동 시나리오로 확인한다.

## 다음 단계 영향

- 방 생성 서비스에는 아직 이름 기반 중복 거부가 남아 있다. Stage 2에서 이를 제거하고 생성된 동명이인이 각각의 ID를 유지하는지 검증한다.

## 승인 요청

- 작업지시자가 수행계획서부터 최종보고서까지 승인했으므로, 승인된 범위에 따라 Stage 2로 진행한다.
