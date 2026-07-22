# Task #145 최종 보고서

GitHub Issue: [#145](https://github.com/kdm1jkm/ttscore/issues/145)

## 작업 요약

- 대상 이슈: #145 `Task: 세부 점수 입력 local optimistic latency 개선과 Realtime 수렴 보강`
- 단계 수: 4
- 작업 목적: 세부 점수 입력 화면에서 origin client는 local optimistic으로 즉시 반영하고, 서버는 DB SOT·direct Realtime Broadcast·authoritative/rejected 수렴 계약을 유지하면서 concurrent score 입력의 delta/value 병합과 stale provisional 방어를 강화한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/_live/room-live-model.ts` | stale/future provisional `baseRevision` gating, local detailed score pending 적용, rollback, server echo dedupe를 구현했다. | `/r/[roomCode]` 공유 Zustand Realtime 상태 |
| `src/app/r/[roomCode]/_live/room-live-store.ts`, `src/app/r/[roomCode]/_live/room-live-state.ts` | local optimistic 적용·rollback store action과 store API hook을 추가했다. | 경기방 client state mutation 경계 |
| `src/domain/room-scoring.ts` | `clientMutationId`, `intent`, `observedScore`를 포함한 score change 계약과 step/set/clear 병합 정책을 추가했다. | 세부 점수 도메인 입력 병합 |
| `src/app/actions/room-match-input.ts` | Server Action 입력에서 delta/value/observed/clientMutationId를 검증한다. | 사용자 입력 검증 경계 |
| `src/server/room-application-service.ts` | 검증된 client mutation id를 Realtime event correlation id로 사용하고, DB SOT·CAS·canonical snapshot 생성은 서버 기준으로 유지한다. | 서버 mutation 저장·Realtime 발행 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts`, `use-match-score-sync.ts`, `match-input-client.tsx` | 세부 점수 입력 payload에 observed/target/delta/clientMutationId를 포함하고, edit·비 final 상태에서 local optimistic을 먼저 적용한다. | 세부 점수 입력 UX latency |
| `src/lib/uuid-v7.ts` | browser-safe UUIDv7 helper를 추가했다. | client mutation id 생성 |
| `docs/architecture.md` | local optimistic layer와 `clientMutationId`의 correlation-only 경계를 Realtime 일관성 문서에 반영했다. | 공식 아키텍처 문서 |
| `tests/domain/room/room-live-model.test.ts`, `tests/domain/room/room-realtime-mutations.test.ts` | stale/future provisional, local optimistic, rollback, server event id 보존을 검증한다. | Realtime 상태·서버 발행 회귀 방지 |
| `tests/domain/match/room-match-input.test.ts`, `tests/domain/match/match-input-draft.test.ts`, `tests/domain/room/room-scoring.test.ts`, `tests/lib/uuid-v7.test.ts` | payload 생성·검증·병합·UUIDv7 helper를 검증한다. | 입력 계약 회귀 방지 |
| `mydocs/plans/task_145.md`, `mydocs/plans/task_145_impl.md`, `mydocs/working/task_145_stage1.md`~`task_145_stage4.md` | 수행계획서, 구현계획서, 단계 보고서를 작성했다. | Hyper-Waterfall 작업 기록 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `docs/architecture.md` | `docs/architecture.md` | `docs/architecture.md` | OK | 수행계획서와 구현계획서에서 Realtime consistency 공식 문서 위치로 판단했고 Stage 4에서 동일 파일만 최소 수정했다. |
| `mydocs/plans/task_145.md` | `mydocs/plans/task_145.md` | `mydocs/plans/task_145.md` | OK | Hyper-Waterfall 수행계획서 위치 규칙과 일치한다. |
| `mydocs/plans/task_145_impl.md` | `mydocs/plans/task_145_impl.md` | `mydocs/plans/task_145_impl.md` | OK | Hyper-Waterfall 구현계획서 위치 규칙과 일치한다. |
| `mydocs/working/task_145_stage1.md`~`task_145_stage4.md` | `mydocs/working/` | `mydocs/working/` | OK | 단계 보고서 위치 규칙과 일치한다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| origin client 세부 점수 첫 화면 반영 | Server Action/Reatime round trip 이후 반영되는 경로 | local optimistic browser smoke 기준 `6ms` |
| 다른 client 세부 점수 반영 | 기존 Realtime 수신 경로 | local dev 두 탭 smoke 기준 `220ms` |
| stale/future provisional 처리 | `baseRevision` 확인 없이 pending으로 남거나 최신 authoritative 위에 재적용될 수 있음 | `event.baseRevision !== state.revision`이면 무시, stale authoritative도 revision 후퇴 없음 |
| 세부 점수 +/− payload | delta 중심 요청 | `observedScore + delta === score` 검증, DB current가 다르면 current에 delta 재적용 |
| 전체 테스트 | Task 전 기준 N/A | 66 tests / 24 suites / pass 66 |
| Stage 커밋 수 | 0 | 계획 2개 + Stage 1~4 4개 = 6개 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| DB SOT 유지 | OK — `public.rooms` 저장 RPC와 authoritative snapshot 투영 경로를 유지했고, `docs/architecture.md`에 DB SOT 경계를 재확인했다. |
| normal path에 DB fetch/RSC refresh/전체 snapshot 재계산 추가 없음 | OK — `/r/[roomCode]/layout.tsx`의 initial snapshot 경계와 `RoomRealtimeProvider` 공유 store 구조를 유지했고 client component boundary tests가 통과했다. |
| stale/future provisional 방어 | OK — `room-live-model.test.ts`에서 stale authoritative, stale provisional, future provisional을 검증했다. |
| 세부 점수 delta+value 병합 | OK — `room-scoring.test.ts`와 `room-match-input.test.ts`에서 step 일관성, stale observedScore merge, set/clear 절대값 처리를 검증했다. |
| local optimistic origin latency 개선 | OK — browser smoke에서 Alpha +1 입력 후 origin paint `6ms`를 관측했다. |
| Realtime 수렴 | OK — local Supabase 두 탭 smoke에서 remote client가 같은 입력을 `220ms`에 `Alpha 3`, `1세트 3:0`으로 반영했다. |
| receive-only/private Realtime·server-only secret 유지 | OK — `tests/integration/supabase/realtime-publish.test.ts` 포함 전체 tests 통과, `src/server/data` server-only boundary tests 통과. |
| build/lint | OK — direct Biome check와 direct Next build 통과. `pnpm lint/build`는 workspace `packages` 필드 문제로 실행 전 실패해 잔여 위험에 기록했다. |

### 단계별 검증 결과

- Stage 1: [Stage 1 보고서](../working/task_145_stage1.md) — `room-live-model` `baseRevision` gating tests, client component boundary tests, `git diff --check` 통과.
- Stage 2: [Stage 2 보고서](../working/task_145_stage2.md) — targeted score payload tests 24개, `tsc --noEmit`, Biome check 통과.
- Stage 3: [Stage 3 보고서](../working/task_145_stage3.md) — local optimistic/reducer/server mutation targeted tests 32개, `tsc --noEmit`, Biome check 통과.
- Stage 4: [Stage 4 보고서](../working/task_145_stage4.md) — 전체 tests 66개, direct build, browser two-session smoke, cleanup 통과.

## 잔여 위험과 후속 작업

### 잔여 위험

- `pnpm lint`와 `pnpm build`는 현재 `pnpm-workspace.yaml`의 `packages` 필드 부재로 `packages field missing or empty`에서 실행 전 실패한다. 이번 task 산출물은 direct binary로 동일 lint/build 본문을 검증했다.
- `verify-local-supabase.mjs`는 partitionless save 검증을 위해 current-day `realtime.messages` partition을 제거한다. 같은 Supabase 인스턴스로 browser Realtime smoke를 이어서 수행하려면 partition 복구 또는 Supabase 재기동이 필요하다.
- browser smoke latency는 Windows local dev, local Supabase, headless Chromium 기준이다. hosted 운영 latency와 Broadcast 실패율은 배포 환경에서 별도 관측해야 한다.
- authoritative Broadcast가 저장 성공 후 실패하면 DB SOT는 보존되지만, 열린 화면은 새로고침 전까지 수렴하지 못할 수 있다. 이는 Task #128 구조의 잔여 delivery 위험이다.

### 후속 작업 후보

- `pnpm-workspace.yaml`의 `packages` 필드와 pnpm v11 script 실행 호환성 복구.
- 운영 환경에서 origin click-to-paint, remote Realtime 반영, Broadcast 실패율 계측.
- Realtime partitionless 검증 후 smoke를 이어서 실행할 때 partition 복구 절차를 자동화할지 별도 task로 판단.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
