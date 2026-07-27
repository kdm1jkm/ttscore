# Task #187 Stage 2 보고서 — 동명이인 등록 허용

GitHub Issue: [#187](https://github.com/kdm1jkm/ttscore/issues/187)
구현계획서: [`task_187_impl.md`](../plans/task_187_impl.md)
Stage: 2

## 단계 목적

방 생성 서비스에 남아 있던 이름 기반 중복 거부를 제거하고, 동명이인과 긴 이름이 저장·대진·Realtime 데이터 검증을 통과하도록 도메인 경계를 정리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room-application-service.ts` | 방 생성 시 정규화된 이름 Set으로 중복을 거부하던 로직을 제거했다. |
| `src/domain/room-document.ts` | 참가자와 경기 snapshot 이름을 1자 이상으로만 검증하도록 변경했다. |
| `src/domain/room-events.ts` | Realtime 경기 이벤트의 선수 이름을 1자 이상으로만 검증하도록 변경했다. |
| `src/domain/room-messages.ts` | 사용하지 않는 동명이인 오류 메시지를 제거했다. |
| `tests/domain/room/room-application-service.test.ts` | 긴 동명이인 두 명이 고유 ID로 저장되고 대진에 각각 포함되는지 검증한다. |
| `tests/domain/room/room-messages.test.ts` | 제거된 오류 메시지 기대값을 정리했다. |
| `mydocs/plans/task_187_impl.md` | 실제 도메인·Realtime 스키마 산출물을 Stage 2에 반영했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 단계다. 참가자의 식별 기준은 표시 이름이 아닌 UUID이며, 기존 ID 기반 대진·정렬·결과 구조를 보존했다. 동명이인은 같은 표시 이름을 가지되 서로 다른 UUID와 경기 snapshot을 가진다.

## 검증 결과

실행 명령:

```bash
pnpm test -- tests/domain/room/room-application-service.test.ts tests/domain/room/room-messages.test.ts
pnpm lint
git diff --check
```

결과:

- OK — `pnpm test -- ...`가 전체 자동 테스트 517개를 실행해 모두 통과했다.
- OK — 동명이인·긴 이름 방 생성 테스트가 별도 UUID와 대진의 두 `memberId`를 확인했다.
- OK — `pnpm lint`가 310개 파일을 오류 없이 검사했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 실제 브라우저에서 긴 이름의 말줄임표·가로 스크롤과 동명이인 결과 입력·현황표·순위 표기가 깨지지 않는지 Stage 3에서 확인해야 한다.

## 다음 단계 영향

- Stage 3은 현재 자동 테스트를 전체 실행·빌드하고, Issue 포트 `10187`에서 생성·결과 입력·현황표·순위 표시 시나리오를 수동 점검한다.

## 승인 요청

- 작업지시자가 수행계획서부터 최종보고서까지 승인했으므로, 승인된 범위에 따라 Stage 3으로 진행한다.
