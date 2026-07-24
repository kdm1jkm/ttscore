# Task #154 Stage 2 보고서 — `/create` pending/error/success smoke

GitHub Issue: [#154](https://github.com/kdm1jkm/ttscore/issues/154)
구현계획서: [`task_154_impl.md`](../plans/task_154_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 운영 URL `https://ttscore.kro.kr/create`에서 경기방 생성의 pending, success, error 상태를 브라우저로 직접 관찰하고, 성공 후 `/r/[roomCode]` 기본 읽기 화면 진입 여부를 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_154_stage2.md` | 운영 `/create` pending/success/error smoke 결과와 error MISS 원인 분리 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 없음. 운영 브라우저 smoke 결과만 내부 작업 보고서로 추가했다. 생성된 합성 방의 room code, access code, room UUID, 전체 URL은 문서에 남기지 않았다.

## Smoke 결과 요약

| 항목 | 결과 | 근거 |
|---|---|---|
| 참가자 2명 입력 후 제출 가능 | OK | 브라우저 DOM에서 `2명` 표시와 제출 버튼 enabled 확인 |
| pending 상태 | OK | 제출 직후 `경기 만드는 중` 문구가 관찰됨 |
| success 상태 | OK | 약 0.8초 뒤 `/r/[roomCode]` shape로 redirect됨 |
| room code 형식 | OK | path length 25, `/r/` 접두사 제외 22자 room code 형식 관찰. 원문은 기록하지 않음 |
| 기본 읽기 화면 load | OK | redirect 후 title이 합성 방 이름 기반으로 바뀌고 heading, 참가자 2명, 공유/읽기 관련 본문이 관찰됨 |
| app-level Supabase-backed error 상태 | MISS | production 훼손 없는 실제 Supabase 실패 환경이 없고, 브라우저 POST abort는 app 오류 메시지가 아니라 브라우저 reload/back 오류 화면으로 귀결됨 |
| configured failure message | MISS | `경기방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.` 문구는 관찰되지 않음 |

## 검증 결과

실행 명령:

```bash
# Browser smoke: https://ttscore.kro.kr/create에서 참가자 2명 입력, 제출, pending/success 관찰
# Browser error probe: 같은 URL에서 첫 POST를 브라우저 request interception으로 abort해 비파괴 오류 주입 가능성 확인
git diff --check
```

결과:

- OK: 성공 smoke 전 제출 가능 상태는 `participantText=true`, `submitDisabled=false`였다.
- OK: 제출 직후 `경기 만드는 중` 상태가 여러 관찰 샘플에서 확인됐다.
- OK: success smoke는 `/r/[roomCode]` shape로 redirect됐고 최종 title은 합성 방 이름 기반 `TTScore` title이었다.
- OK: 성공 후 읽기 화면에서 합성 참가자 2명과 경기/참가자/현황 계열 본문이 확인됐다.
- MISS: error probe에서 첫 POST 1건을 abort했을 때 pending은 순간 관찰됐지만 app-level configured failure message는 나오지 않았다. 최종 화면은 `/create` path의 브라우저 오류 화면(`Reload`, `Back`)이었다.
- OK: `git diff --check`는 출력 없이 통과했다.

## 원인 분리

- pending/success/room 진입은 production 운영 Supabase-backed 경로에서 OK다.
- error 상태는 제품 결함으로 판정하지 않는다. production을 훼손하지 않고 실제 server action 내부 Supabase 실패를 만들 수 있는 승인된 배포 환경이 없었기 때문이다.
- 브라우저 POST abort는 네트워크 계층 실패를 만들지만, `createRoomWithSetupAction`의 `catch`가 처리하는 Supabase-backed server action 실패와 다르다. 따라서 이 결과는 app-level error UI 검증으로 인정하지 않고 MISS로 분리한다.

## 잔여 위험

- 승인된 실패 배포 환경 또는 안전한 서버 측 실패 주입 장치가 없으면 `createRoomWithSetupAction`의 configured failure message를 배포 브라우저에서 직접 관찰할 수 없다.
- 검증용 합성 방은 destructive DB cleanup 제외 원칙에 따라 운영 데이터에 남을 수 있다. 식별값은 문서화하지 않았다.

## 다음 단계 영향

- Stage 3은 Stage 2 success smoke로 확보한 유효 `/r/[roomCode]` 세션을 원문 기록 없이 사용해 기본/확대/reduced motion 브라우저 회귀를 확인한다.
- 최종 보고서에서는 `/create` pending과 success는 OK, error는 MISS로 기록하되 실패 원인을 `승인된 안전한 Supabase 실패 환경 부재`로 분리한다.

## 승인 요청

- 작업지시자가 `최종보고서 작성까지 승인`을 명시했으므로 Stage 2 산출물 커밋 후 Stage 3으로 계속 진행한다.
