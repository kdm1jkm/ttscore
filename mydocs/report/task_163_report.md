# 최종 보고서 — Event·Competition client Realtime subscription과 snapshot refresh 구현

GitHub Issue: [#163](https://github.com/kdm1jkm/ttscore/issues/163)

## 작업 요약

- 대상 이슈: #163
- 단계 수: 3
- 작업 목적: Event/Competition 화면에서 remote mutation을 private Realtime Broadcast로 감지하고 최신 server snapshot을 no-refresh로 반영한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/event-competition-realtime.ts` | Event/Competition Realtime resource/event/mutation schema, topic helper, refresh gate, diagnostic type 추가 | Event/Competition 전용 Realtime 계약 |
| `src/server/data/event-competition-realtime-publisher.ts` | server-only Supabase REST Broadcast publisher 추가 | 저장 성공 후 Event/Competition private topic publish |
| `src/server/data/realtime.ts` | Event/Competition publisher singleton export 추가 | server action publish dependency |
| `src/app/_live/event-competition-realtime.tsx` | anonymous auth, private channel subscribe, payload validation, `router.refresh()` trigger, diagnostic surface 구현 | Event/Competition client subscription boundary |
| `src/app/actions/events.ts` | Event name update, competition create/reorder 후 Event topic publish 연결 및 return union narrowing | Event remote mutation delivery |
| `src/app/actions/competitions.ts` | DSL 저장·적용, 참가자 저장, 시작 후 Competition topic publish 연결; event-owned competition은 parent Event topic publish | Competition remote mutation delivery와 Event summary refresh |
| `src/server/events.ts` | Event page model에 stable `realtimeKey` 추가 | Event topic 구독 key |
| `src/server/competitions.ts` | Competition page model에 stable `realtimeKey` 추가 | Competition topic 구독 key |
| `src/app/e/[eventCode]/page.tsx` | EventConsole에 `realtimeKey` 전달 | Event page server-to-client props |
| `src/app/event-console.tsx` | Event와 현재 snapshot 내 Competition target을 refresh subscription으로 감쌈 | Event 화면 no-refresh snapshot refresh |
| `src/app/competition-console.tsx` | Competition target subscription과 remote refresh 후 controlled state sync 추가 | Competition 화면 no-refresh snapshot refresh |
| `supabase/migrations/20260724120000_allow_event_competition_realtime_topics.sql` | receive-only private Realtime policy에 Event/Competition topic 허용 추가 | Supabase anonymous authenticated subscribe 권한 |
| `tests/event-competition-realtime.test.ts` | payload, refresh gate, boundary, console wrapping/state sync assertion 추가 | source boundary/unit coverage |
| `tests/integration/supabase/realtime-publish.test.ts` | Event/Competition direct Broadcast publisher boundary와 non-sensitive diagnostics 검증 | Supabase publish integration contract |
| `tests/integration/supabase/supabase-migrations.test.ts` | 신규 migration history 반영 | migration drift 방지 |
| `tests/integration/supabase/supabase-schema.test.ts` | Event/Competition private topic receive policy assertion 추가 | schema snapshot drift 방지 |
| `mydocs/plans/task_163_impl.md` | Stage 2 targeted test 경로 정정 | 작업 산출물 정확성 |
| `mydocs/working/task_163_stage1.md` | Stage 1 보고서 작성 | 작업 산출물 |
| `mydocs/working/task_163_stage2.md` | Stage 2 보고서 작성 | 작업 산출물 |
| `mydocs/working/task_163_stage3.md` | Stage 3 보고서 작성 | 작업 산출물 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 작업 산출물 | `mydocs/plans`, `mydocs/working`, `mydocs/report` | `mydocs/plans/task_163_impl.md`, `mydocs/working/task_163_stage1.md`, `mydocs/working/task_163_stage2.md`, `mydocs/working/task_163_stage3.md`, `mydocs/report/task_163_report.md` | OK | 수행계획서의 산출물 위치와 일치 |
| 제품/사용자/기여자/API/아키텍처 문서 | 해당 없음 | 해당 없음 | OK | 이번 task는 코드, migration, 작업 산출물만 변경 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| Event/Competition client Realtime provider | 없음 | `EventCompetitionRealtimeRefresh` 추가 |
| Event/Competition Realtime mutation schema | 없음 | 8개 mutation: event 3개, competition 5개 |
| Event/Competition source boundary test | 기존 snapshot flow 중심 | payload·stale gate·subscribe failure·Room 독립성·state sync 포함 |
| Supabase Realtime receive topic policy | `room:%` | `room:%`, `event:%`, `competition:%` |
| 전체 test 결과 | 변경 전 미실행 | `tests 468`, `pass 468`, `fail 0` |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 두 브라우저 Event 화면에서 remote mutation 후 no-refresh 갱신 또는 refresh trigger 확인 | OK — 브라우저 A가 Event 이름을 `Task 163 Event Final Updated`로 저장했고 브라우저 B가 수동 새로고침 없이 `revision 2`와 변경 이름 표시 |
| 두 브라우저 Competition 화면에서 remote mutation 후 no-refresh 갱신 또는 refresh trigger 확인 | OK — 브라우저 A가 참가자 `One`, `Two`를 저장했고 브라우저 B가 수동 새로고침 없이 `revision 2 · 참가자 2명` 표시 |
| Room Realtime과 Event/Competition Realtime 독립 경계 검증 | OK — `tests/event-competition-realtime.test.ts`가 Room client fetch 금지와 Room/Event-Competition module boundary를 검증, Room provider/source는 변경하지 않음 |
| 실패 시 subscribe, publish, auth/policy, snapshot refresh 중 원인 분리 | OK — client diagnostic code(`auth-session`, `auth-anonymous`, `realtime-auth`, `subscribe`, `payload`, `snapshot-refresh`)와 server publish warning 경계를 구현; Stage 3에서 policy miss를 `CHANNEL_ERROR`로 분리 후 migration으로 보정 |
| 관련 targeted tests | OK — `node --test tests/event-competition-realtime.test.ts tests/integration/supabase/realtime-publish.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-migrations.test.ts`는 최종 `pnpm test`에 포함되어 통과 |
| `git diff --check` | OK — 최종 검증 명령에서 경고 없음 |
| `git status --short` | PR 전 최종 커밋 직후 재확인 예정 |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_163_stage1.md) — `node --test tests/event-competition-realtime.test.ts`, `git diff --check` 통과
- Stage 2: [단계 보고서](../working/task_163_stage2.md) — `node --test tests/event-competition-realtime.test.ts tests/integration/supabase/realtime-publish.test.ts`, `pnpm lint`, `git diff --check` 통과
- Stage 3: [단계 보고서](../working/task_163_stage3.md) — `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm supabase:verify -- -p ttscore-supabase-163`, `git diff --check`, Event/Competition two-browser smoke 통과

## 잔여 위험과 후속 작업

### 잔여 위험

- Server Action 저장 성공 후 direct Broadcast publish만 실패하면 저장은 유지되고 remote no-refresh는 다음 성공 이벤트나 수동 새로고침까지 stale할 수 있다. 현재 구현은 non-sensitive warning과 client diagnostic으로 publish 경계를 분리한다.
- Event 화면은 현재 snapshot에 포함된 Competition target을 구독한다. 새로 추가된 Competition의 상세 mutation까지 감지하려면 Event topic publish 또는 refresh 후 새 Competition target 구독이 필요하며, 이번 구현은 두 경계를 모두 적용했다.

### 후속 작업 후보

- [#169](https://github.com/kdm1jkm/ttscore/issues/169) — Event/Competition Realtime publish·subscribe 실패 시 stale 시간을 제한하는 기본 polling fallback 추가.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
