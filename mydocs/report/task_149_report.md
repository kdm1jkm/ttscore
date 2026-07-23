# Task #149 최종 보고서

GitHub Issue: [#149](https://github.com/kdm1jkm/ttscore/issues/149)

## 작업 요약

- 대상 이슈: #149
- 단계 수: 4
- 작업 목적: production에 이미 applied된 `20260719153000` 이후로 Task #28 migration history를 정리해 Supabase production workflow의 out-of-order 실패를 정상 경로로 복구한다.

Task #149는 `20260719090000_add_event_competition_storage.sql`, `20260719120000_add_room_tournament_ownership.sql`을 production canonical `20260719153000_decouple_room_broadcast.sql` 이후 version으로 이동하고, fresh local apply와 production pending apply가 모두 최신 decoupled room write 계약에 수렴하도록 SQL·테스트·운영 문서를 갱신했다.

PR 게시 전 `origin/main`에 Task #150 merge commit이 추가되어, 그대로 게시하면 Task #150 문서·테스트 변경을 되돌리는 PR diff가 생겼다. 이는 진행 불가능 상태이므로 rebase 없이 `origin/main`을 merge commit으로 통합했고, 통합 후 전체 검증을 다시 실행했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `supabase/migrations/20260719153000_decouple_room_broadcast.sql` | ownership column 도입 전 fresh apply가 가능하도록 9인자 decoupled `replace_room_document` 단계로 보정 | migration 누적 적용 경로 |
| `supabase/migrations/20260720090000_add_event_competition_storage.sql` | 기존 `20260719090000` storage migration을 `20260719153000` 이후 version으로 이동 | Supabase canonical migration history |
| `supabase/migrations/20260720093000_add_room_tournament_ownership.sql` | 기존 `20260719120000` ownership migration을 이동하고 최종 14인자 decoupled `replace_room_document`를 형성하도록 보정 | room ownership SQL, room write RPC |
| `tests/integration/supabase/supabase-migrations.test.ts` | 9개 canonical migration 순서와 이동된 파일명, decoupled RPC 보존 검증 갱신 | migration 계약 테스트 |
| `tests/integration/supabase/supabase-schema.test.ts` | 최종 `replace_room_document`가 Broadcast 결합 없이 동작하는지 snapshot·migration 누적 양쪽에서 검증 | schema 계약 테스트 |
| `tests/deployment/deployment-docs.test.ts` | 9개 reviewed migration boundary와 Task #149 production 재실행 기준 검증 추가 | 운영 문서 테스트 |
| `docs/deployment.md` | 9개 canonical migration 목록, baseline 표, Task #149 재실행 기준, 최신 14인자 decoupled RPC 설명 갱신 | 공식 운영 문서 |
| `mydocs/plans/task_149.md` | 수행계획서 | 작업 산출물 |
| `mydocs/plans/task_149_impl.md` | 구현계획서 | 작업 산출물 |
| `mydocs/working/task_149_stage1.md` | Stage 1 보고서 | 작업 산출물 |
| `mydocs/working/task_149_stage2.md` | Stage 2 보고서 | 작업 산출물 |
| `mydocs/working/task_149_stage3.md` | Stage 3 보고서 | 작업 산출물 |
| `mydocs/working/task_149_stage4.md` | Stage 4 보고서 | 작업 산출물 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `docs/deployment.md` | `docs/deployment.md` | `docs/deployment.md` | OK | 수행계획서에서 기존 Supabase migration 운영 절차와 canonical 목록의 진실 원천으로 승인받은 위치다. |
| 작업 계획·보고서 | `mydocs/` | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | Hyper-Waterfall 산출물 표준 위치와 일치한다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| canonical migration version 수 | 9개이나 production applied `20260719153000` 앞에 pending 2개 존재 | 9개 모두 유지, Task #28 pending 2개가 `20260719153000` 이후로 이동 |
| production `20260719153000` 이후 pending migration | `20260720100000`, `20260720110000` 외에 out-of-order `20260719090000`, `20260719120000` 존재 | `20260720090000`, `20260720093000`, `20260720100000`, `20260720110000` 시간순 pending |
| 최종 `replace_room_document` 계약 | 14인자 decoupled RPC가 schema snapshot에 존재하지만 이동 전 ownership migration은 Broadcast 결합 RPC를 재생성 | 14인자 decoupled RPC를 ownership migration의 최종 후조건으로 고정 |
| 통합 Node test | 기존 39개 수준 | 41개 통과, decoupled room write와 Task #149 문서 검증 추가 |
| PR diff 범위 | origin/main 전진 후 게시 시 Task #150 변경 되돌림 위험 | `origin/main` merge 후 Task #149 관련 13개 파일 diff |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 저장소 migration 순서가 production canonical `20260719153000` 이후로 정상 정렬된다. | OK — `supabase-migrations.test.ts`가 `20260719153000`, `20260720090000`, `20260720093000`, `20260720100000`, `20260720110000` 순서를 검증한다. |
| Supabase CLI가 out-of-order migration을 요구하지 않는 구조가 된다. | OK — production 재실행 기준에서 `20260719153000` 이후 pending 4개만 남도록 문서화했고, local fresh apply가 통과했다. |
| 최신 `replace_room_document` decoupled RPC 계약이 보존된다. | OK — schema/migration 테스트가 최종 함수 본문에 `p_change jsonb`, `insert into realtime.messages`, `set_config('realtime.topic'...)` 부재를 검증한다. |
| Event·Competition storage, ownership, runtime, summary migration 계약이 보존된다. | OK — migration/schema 테스트와 local `supabase:verify`가 해당 계약을 검증했다. |
| migration/schema 테스트가 갱신된 canonical history를 검증한다. | OK — Node test 41개 통과. |
| local Supabase fresh migration 검증이 통과한다. | OK — `corepack pnpm supabase:up -- -p ttscore-supabase-149`와 `corepack pnpm supabase:verify -- -p ttscore-supabase-149` 통과. |
| production deploy workflow가 정상 dry-run/apply/final list로 진행될 수 있다. | OK(로컬/정적 기준) — workflow 테스트가 dry-run/apply/final list 순서와 우회 금지 조건을 검증했다. 실제 production Actions 결과는 PR merge 후 확인해야 한다. |

### 단계별 검증 결과

- Stage 1: [task_149_stage1.md](../working/task_149_stage1.md) — migration 순서·SQL 보정 후 `supabase-migrations.test.ts` 8개 통과.
- Stage 2: [task_149_stage2.md](../working/task_149_stage2.md) — migration/schema/deploy workflow Node test 36개 통과.
- Stage 3: [task_149_stage3.md](../working/task_149_stage3.md) — deployment docs·deploy workflow Node test 9개 통과.
- Stage 4: [task_149_stage4.md](../working/task_149_stage4.md) — local Supabase fresh apply, `supabase:verify`, lint/build, container cleanup 통과.

최종 PR 게시 전 재검증:

- `node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts tests/deployment/deployment-docs.test.ts` — OK, `tests 41`, `pass 41`, `fail 0`.
- `corepack pnpm supabase:up -- -p ttscore-supabase-149` — OK, local Supabase stack health check 통과.
- `corepack pnpm supabase:verify -- -p ttscore-supabase-149` — OK, JSONB compatibility, Event·Competition atomic creation, immutable ownership, parent membership, IDOR boundaries, runtime Room atomicity, Realtime verification 통과.
- `corepack pnpm supabase:down -- -p ttscore-supabase-149` — OK, 컨테이너와 network 제거.
- `corepack pnpm lint` — OK, `Checked 294 files in 90ms. No fixes applied.`
- `corepack pnpm build` — OK, Next.js 16.2.10 production build 통과.
- `git diff --check` — OK.
- `git status --short` — OK, 출력 없음.
- `docker ps --filter name=ttscore-supabase-149 --format {{.Names}}` — OK, 출력 없음.

## 잔여 위험과 후속 작업

### 잔여 위험

- production `Deploy Supabase migrations` workflow의 실제 `db push --dry-run`, apply, final list 결과는 PR merge 후 GitHub Actions에서만 확인할 수 있다.
- `origin/main` Task #150 변경을 보존하기 위해 merge commit `a6f3e65d`가 local task branch에 포함됐다. rebase나 squash는 사용하지 않았다.
- `.env.local`과 `node_modules/`는 검증 과정에서 생성됐지만 gitignored 상태이며 커밋에 포함하지 않았다.

### 후속 작업 후보

- PR merge 후 production `Deploy Supabase migrations` workflow run에서 pending 목록이 `20260720090000`, `20260720093000`, `20260720100000`, `20260720110000` 순서로 표시되고 final local/remote list가 일치하는지 확인한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
