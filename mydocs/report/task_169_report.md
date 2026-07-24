# 최종 보고서 — Event·Competition Realtime stale fallback polling 추가

GitHub Issue: [#169](https://github.com/kdm1jkm/ttscore/issues/169)

## 작업 요약

- 대상 이슈: #169
- 단계 수: 4
- 작업 목적: Event/Competition Realtime delivery가 실패하거나 누락돼도 remote snapshot stale 시간이 기본 polling 간격으로 제한되도록 fallback을 추가한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/event-competition-realtime.ts` | polling policy constants, capped exponential backoff, ±20% jitter delay 계산 함수, polling diagnostic code 추가 | Event/Competition Realtime fallback 계약 |
| `src/app/_live/event-competition-realtime.tsx` | 기존 Realtime refresh provider에 10초 polling fallback, in-flight coalescing, visibility pause/resume, polling error backoff, 마지막 수신 성공 timer reset 추가 | Event/Competition client snapshot refresh boundary |
| `tests/event-competition-realtime.test.ts` | polling interval/backoff/jitter, diagnostic 분리, pending flag cleanup regression 검증 추가 | Event/Competition Realtime source/unit coverage |
| `tests/event-competition-ui.test.ts` | polling diagnostic surface가 shared Event/Competition boundary에만 존재하고 Room provider에 번지지 않는지 검증 | UI/source boundary regression |
| `mydocs/plans/task_169.md` | 수행계획서 작성 및 정책 보정 | 작업 산출물 |
| `mydocs/plans/task_169_impl.md` | 구현계획서 작성 | 작업 산출물 |
| `mydocs/working/task_169_stage1.md` | refresh boundary, Next.js docs, Task #163 merge 사유 기록 | 작업 산출물 |
| `mydocs/working/task_169_stage2.md` | polling fallback 구현·targeted test 결과 기록 | 작업 산출물 |
| `mydocs/working/task_169_stage3.md` | diagnostic regression test 결과 기록 | 작업 산출물 |
| `mydocs/working/task_169_stage4.md` | browser smoke·통합 검증 결과 기록 | 작업 산출물 |
| `mydocs/report/task_169_report.md` | 최종 수용 기준 검증과 잔여 위험 정리 | 작업 산출물 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/plans/task_169.md` | `mydocs/plans/` | `mydocs/plans/task_169.md` | OK | 수행계획서 위치 규칙과 일치 |
| `mydocs/plans/task_169_impl.md` | `mydocs/plans/` | `mydocs/plans/task_169_impl.md` | OK | 구현계획서 위치 규칙과 일치 |
| `mydocs/working/task_169_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_169_stage1.md` ~ `task_169_stage4.md` | OK | 단계 보고서 위치 규칙과 일치 |
| `mydocs/report/task_169_report.md` | `mydocs/report/` | `mydocs/report/task_169_report.md` | OK | 최종 보고서 위치 규칙과 일치 |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 이번 변경은 내부 refresh fallback 동작이며 공식 제품/사용자/API/아키텍처 문서 변경이 필요하지 않음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| Event/Competition polling fallback 기본 interval | 없음 | `10_000ms` |
| polling refresh error backoff | 없음 | `10_000ms → 20_000ms → 40_000ms → 80_000ms → 160_000ms → 240_000ms` cap |
| jitter | 없음 | 각 tick ±20% |
| 마지막 수신 성공 timer reset | Realtime refresh trigger의 즉시 refresh만 존재 | Realtime, polling, visibility 복귀 refresh 성공 모두 timer anchor reset |
| Event/Competition targeted tests | 기존 Realtime boundary 중심 | interval/backoff/jitter/diagnostic/pending cleanup regression 포함 |
| 전체 test 결과 | 변경 전 미실행 | post-merge `tests 484`, `pass 484`, `fail 0` |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| Realtime 이벤트가 없어도 Event/Competition remote snapshot이 기본 polling 간격 내 갱신된다. | OK — WebSocket constructor를 throw하도록 차단한 public Event/Competition browser에서 수동 새로고침 없이 remote mutation 결과가 반영됨 |
| Realtime 이벤트 수신 시 기존 no-refresh 경로가 유지되고 polling과 중복 refresh storm이 발생하지 않는다. | OK — 기존 `EventCompetitionRealtimeRefresh` subscription과 `router.refresh()` 경로를 유지했고, `refreshPendingRef`, pending release, cleanup reset, targeted tests로 in-flight skip을 방어함 |
| polling interval과 실패 diagnostic이 source/test/browser smoke에서 확인된다. | OK — source constants `10_000ms`, `240_000ms`, `0.2`; tests가 jitter/backoff/diagnostics를 검증; browser smoke에서 WebSocket 차단 fallback 갱신 확인 |
| publish/subscribe/auth 실패와 polling refresh 동작을 분리한다. | OK — Realtime codes(`auth-session`, `auth-anonymous`, `realtime-auth`, `subscribe`, `publish`, `payload`, `snapshot-refresh`)와 polling codes(`polling-refresh-error`, `polling-skipped-in-flight`, `polling-visibility-paused`)를 분리 |
| Event/Competition targeted tests | OK — `node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-ui.test.ts`: `tests 14`, `pass 14`, `fail 0` |
| Event/Competition two-browser smoke | OK — Event public browser와 Competition public browser 모두 WebSocket 차단 조건에서 polling 갱신 확인 |
| `pnpm test` | OK — `corepack pnpm test`: post-merge `tests 484`, `pass 484`, `fail 0` |
| `pnpm build` | OK — `corepack pnpm build`: post-merge Next.js 16.2.10 production build 성공 |
| `git diff --check` | OK — post-merge 검증에서 경고 없음 |
| `git status --short` | OK — PR 게시 전 빈 출력 |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_169_stage1.md) — Task #163 산출물 확인, `origin/main` merge 사유 기록, Next.js docs 확인, `git diff --check` 통과.
- Stage 2: [단계 보고서](../working/task_169_stage2.md) — polling fallback 구현, targeted tests `tests 13`, `pass 13`, `fail 0`, `git diff --check` 통과.
- Stage 3: [단계 보고서](../working/task_169_stage3.md) — diagnostic boundary test 보강, targeted tests `tests 14`, `pass 14`, `fail 0`, `git diff --check` 통과.
- Stage 4: [단계 보고서](../working/task_169_stage4.md) — browser smoke, `corepack pnpm test`, `corepack pnpm build`, `git diff --check` 통과. PR 게시 전 `origin/main` 재merge 후 `corepack pnpm test`는 `tests 484`, `pass 484`, `fail 0`, `corepack pnpm build`는 성공.

## 보안 확인

- production secret 원문을 읽거나 기록하지 않았다.
- Supabase destructive operation은 수행하지 않았다.
- diagnostics에는 access token, service role key, secret key 값을 포함하지 않는다.
- WebSocket 차단 smoke는 browser runtime override만 사용했고 production code에 test-only fallback을 넣지 않았다.

## 작업 중 예외 merge 기록

- `local/task169` 시작 뒤 `origin/main`이 Task #163 산출물 8커밋을 포함해 전진했다.
- #169는 #163의 `EventCompetitionRealtimeRefresh` 위에 polling fallback을 추가하는 작업이라 현재 branch의 #163 부재 상태에서는 구현이 불가능했다.
- Stage 1에서 `git fetch origin` 후 `git merge origin/main --no-edit`를 수행했다.
- PR 게시 직전 작업지시자가 “merge origin/main 이후 pr 게시”를 명시해 다시 `git fetch origin` 후 `git merge origin/main --no-edit`를 수행했다. 이 merge에는 Task #171 관련 최신 `origin/main` 변경이 포함됐다.
- 두 merge 모두 conflict는 없었다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Browser smoke는 local Supabase와 headless Chromium 조건에서 수행했다. production network jitter, background timer throttling, 장시간 tab sleep은 실제 배포 후 관찰 대상이다.
- `router.refresh()`는 refresh trigger API이며 RSC payload 완료 이벤트를 제공하지 않는다. 이번 구현은 existing Task #163의 짧은 pending release window와 cleanup reset으로 refresh storm을 제한한다.

### 후속 작업 후보

- 없음. 운영 telemetry 대규모 도입은 Issue #169 범위 밖이다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
