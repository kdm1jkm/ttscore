# Task #30 Stage 1 완료 보고서 - 대진 생성 셔플 요청 규칙

GitHub Issue: [#30](https://github.com/kdm1jkm/ttscore/issues/30)
구현계획서: [`task_30_impl.md`](../plans/task_30_impl.md)
Stage: 1

## 단계 목적

영구 방 설정을 추가하지 않고, 대진 생성 요청의 일시적인 `shuffleEnabled` 값으로 참가자 배치 순서를 결정한다. 토글을 켠 요청만 무작위 순서를 사용하고, CAS 충돌 재시도에서도 최초 무작위 결과를 유지하는 것이 이번 Stage의 목적이다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room-application-service.ts` | `generateSchedule` 요청에 선택적 `shuffleEnabled`를 추가하고, 원본 참가자 ID 순서와 준비된 대진용 순서를 분리했다. |
| `tests/room-application-service.test.ts` | 셔플 켬·끔의 대진 배치와 CAS 재시도 중 난수 재사용을 검증하는 테스트를 추가했다. |
| `mydocs/working/task_30_stage1.md` | Stage 1 구현·검증·잔여 위험을 기록했다. |
| `mydocs/orders/20260716.md` | Stage 1 완료 및 Stage 2 승인 대기 상태로 갱신했다. |

## 본문 변경 정도 / 본문 무손실 여부

방 문서 스키마, 스냅샷, 참가자 목록 순서, 이미 생성된 대진은 변경하지 않았다. `shuffleEnabled`가 없거나 정확히 `true`가 아닌 경우에는 기존 입력 순서로 대진을 만들므로 기존 호출의 동작을 보존한다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-application-service.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 대상 테스트 8개가 모두 통과했다. 추가한 테스트는 셔플 요청이 없을 때의 기존 순서, 요청이 켜졌을 때의 무작위 순서, CAS 충돌 뒤에도 난수를 두 번만 소비하는 조건을 확인했다.
- OK — `pnpm lint`가 193개 파일을 검사해 오류 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — 분리 worktree에 의존성이 없어 최초 테스트가 `zod` 모듈 누락으로 시작하지 못했다. 잠긴 의존성을 `pnpm install --offline --frozen-lockfile`로 복원한 뒤 모든 검증을 재실행했다. 네트워크 다운로드나 lockfile 변경은 없었다.

## 잔여 위험

- Stage 2에서 `FormData`의 활성값을 명시적으로 불리언으로 변환해야 한다. Next.js Server Action은 신뢰할 수 없는 POST 진입점이므로 단순 truthy 변환을 사용하면 안 된다.
- 기존 수동 `순서 섞기` UI·액션·공개 함수는 Stage 2에서 함께 제거한다. 현재 Stage 1에서는 이전 조작 경로를 의도적으로 보존했다.

## 다음 단계 영향

- Stage 2는 `RoomControlPanel`의 클라이언트 임시 상태를 `RunControls`의 `경기 시작` 폼에 전달하고, 서버 액션에서 검증한 불리언을 이번 Stage의 `generateSchedule` 입력으로 넘긴다.
- 새 선택은 방 문서·스냅샷·재접속 상태에 저장하지 않으며, 새로고침 시 기본값 `끔`으로 초기화한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 임시 토글·서버 액션 연결로 진행한다.
