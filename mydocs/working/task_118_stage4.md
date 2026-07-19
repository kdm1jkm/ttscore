GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)
구현계획서: [`task_118_impl.md`](../plans/task_118_impl.md)
Stage: 4

## 단계 목적

Stage 1~3의 원인 분류·local guard·운영 Realtime 복구·경기방 저장 스모크 결과를 Issue #118 수용 기준과 대조하고, 전체 자동 검증과 배포 전 상태를 최종 확인해 최종 보고서·PR 단계로 인계한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_118_stage4.md` | 전체 검증, 운영 파티션 재확인, Issue 수용 기준 대조, 최종 인계 조건 기록 |

## 본문 변경 정도 / 본문 무손실 여부

Stage 4에서는 애플리케이션 소스, migration, schema snapshot을 변경하지 않았다. Stage 2의 local current-day partition guard와 Stage 3의 운영 복구·스모크 결과를 재검증하고 문서만 추가했다. 운영 Realtime 관리 테이블에 임의 SQL을 실행하거나 운영 데이터를 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
pnpm supabase:verify -- -p ttscore-supabase-118
pnpm exec supabase migration list --linked
pnpm exec supabase db push --linked --dry-run
git diff --check
git status --short
```

결과:

- `pnpm lint`: OK
  - Biome이 223개 파일을 검사했고 수정 사항과 오류가 없었다.
- `pnpm test`: OK
  - 전체 309개 테스트 통과, 실패·취소·skip·todo 없음.
- `pnpm build`: OK
  - Next.js 16.2.10 production build, TypeScript 검사, 정적 페이지 생성과 route 최적화 통과.
- `pnpm supabase:verify -- -p ttscore-supabase-118`: OK
  - `Realtime current-day messages partition exists.` 확인.
  - JSONB v1→v3 호환성, 단일 쓰기·CAS retry, 원자적 Broadcast RPC, Broadcast rollback, anonymous auth, receive-only Realtime 검증 통과.
  - `ttscore-supabase-118` 컨테이너·네트워크는 검증 후 정리했다.
- 운영 migration 대조: OK
  - 4개 migration version이 local·remote와 모두 일치했다.
  - `pnpm exec supabase db push --linked --dry-run`은 `Remote database is up to date.`를 반환했다.
- 운영 Realtime 파티션 읽기 전용 재확인: OK
  - partition key는 `RANGE (inserted_at)`이며, `current_partition_exists=true`.
  - 현재 `2026-07-19`와 다음 `2026-07-20`~`2026-07-22` 일별 bound가 연속으로 존재한다.
- 운영 경기방·Realtime 수용 기준: OK
  - Stage 3에서 임시 확인 사용자와 합성 경기방으로 생성·수정, revision 2 저장, private `room:changed` Broadcast 수신을 확인했다.
  - 사용자 정정 범위를 반영해 운영에서 경기방 생성 후 일정이 있는 상세 점수 경기를 대상으로 점수를 1→2로 두 번 수정했다. 두 `replace_room_document` 호출이 revision 2·3으로 저장되고 `match.updated` private Broadcast 두 건이 수신됐다.
  - 임시 사용자·경기방 사후 count는 각각 0이었다.
- Next.js runtime: OK
  - `pnpm dev -p 10118`과 `pnpm start -p 10118`에서 `/health` HTTP 200.
  - Stage 3의 `local:final`은 대화형 중단을 기다리는 스크립트 특성상 비대화식 원명령이 timeout됐으나, 동일 `runLocalFinal` 경로를 자동 중단 러너로 재실행해 HTTP 200과 정상 compose 정리를 확인했다.
- `git diff --check`: OK, 경고 없음.
- `git status --short`: 보고서 작성 전 작업 트리 clean 확인.
- Issue #118: OPEN 상태 유지. Issue 상태는 최종 PR merge 후 closing keyword에 따른 GitHub 자동 종료로만 처리한다.

## 수용 기준 대조

| 기준 | 결과 | 근거 |
|---|---|---|
| 운영 경기방 생성·수정 성공 | 충족 | Stage 3 운영 합성 경기방 스모크 |
| `23514` 및 partition 누락 오류 재발 없음 | 충족 | 복구 후 저장 스모크와 현재·향후 partition bound |
| 저장 결과 Realtime 구독 반영 | 충족 | private `room:changed` Broadcast 수신 |
| 현재·다음 경계에서 실패 방지 또는 사전 탐지 | 충족 | 운영 current/future partition과 Stage 2 local guard |
| 관련 테스트·배포 검증 통과 | 충족 | lint, 309 tests, build, local Supabase verify |

## 잔여 위험

- 최초 당일 partition 누락의 관리형 Realtime 내부 원인(janitor·tenant health·service trigger 중 어느 경로인지)은 service log가 없어 확정하지 않았다.
- 이번 조치는 지원되는 Realtime WebSocket 경로로 partition 생성을 유도한 것이므로, hosted Realtime 상태에 대한 모니터링과 장애 알림이 필요하다. local guard는 탐지는 하지만 운영 자동 복구는 하지 않는다.
- 운영 anonymous sign-in은 비활성화되어 있다. 운영 smoke는 임시 확인 사용자와 제한된 정리 권한으로 수행했으며, 앱이 익명 인증을 전제로 동작한다고 해석하지 않는다.
- 비대화식 `local:final` CLI는 앱 기동 후 중단 신호를 받아야 종료되는 현재 동작을 유지한다. 최종 보고서에는 이 검증 실행 방식의 한계를 명시한다.

## 다음 단계 영향

- Stage 4 결과 승인 후 `task-final-report` 절차로 최종 보고서 작성, clean 최초 게시 확인, `publish/task118` push, main 대상 PR 생성으로 인계한다.
- PR 본문에는 Issue #118 closing keyword를 포함하고, merge 후 GitHub가 Issue를 자동 종료했는지 확인한다. Issue를 수동으로 완료 처리하지 않는다.
- 최종 보고·PR 단계에서 운영 secret, 실제 room 식별값, 관리형 Realtime 내부 로그를 노출하지 않는다.

## 승인 요청

- Stage 4 전체 검증과 Issue #118 수용 기준 대조 결과를 승인해 주십시오.
- 승인되면 `task-final-report` 절차로 최종 보고서·커밋·PR 인계를 진행합니다.
