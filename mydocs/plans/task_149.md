# Task #149 수행계획서

GitHub Issue: [#149](https://github.com/kdm1jkm/ttscore/issues/149)

## 목적

production Supabase migration 이력이 이미 `20260719153000_decouple_room_broadcast.sql`을 적용한 상태에서, 저장소에 그보다 이른 Task #28 migration 두 개가 추가되어 `Deploy Supabase migrations` workflow가 out-of-order migration으로 중단되는 문제를 복구한다.

이번 task의 결과는 `--include-all`, 운영 `db reset`, 자동 `migration repair`, SQL Editor 직접 변경 없이 GitHub Actions의 정상 `migration list -> db push --dry-run -> db push -> final list` 경로로 production migration이 진행될 수 있는 저장소 상태다. fresh local Supabase도 같은 최종 schema로 수렴해야 한다.

## 배경

Issue #149는 PR #147 merge 후 production workflow 실패를 기록한다. production remote history에는 `20260719153000`이 이미 applied인데, 현재 저장소에는 `20260719090000_add_event_competition_storage.sql`, `20260719120000_add_room_tournament_ownership.sql`이 그보다 앞선 timestamp로 존재한다. Supabase CLI는 remote에 없는 local migration이 이미 적용된 remote version보다 과거이면 안전한 순방향 적용으로 판단하지 않고 out-of-order 상태로 중단한다.

현재 저장소의 migration 파일은 시간순으로 9개이며, Task #28 신규 storage·ownership migration이 `20260719153000` 앞에 있다. `tests/integration/supabase/supabase-migrations.test.ts`는 이 순서를 고정하고 있고, `docs/deployment.md`는 신규 프로젝트·baseline·자동 배포 절차에서 canonical migration 목록과 우회 금지 정책을 설명한다. `.github/workflows/deploy-supabase.yml`은 이미 dry-run/apply/final list 순서를 검증 테스트에 포함한다.

## 범위

### 포함

- `supabase/migrations/`의 Task #28 신규 migration 순서를 production canonical `20260719153000` 이후로 재배치하거나 동등한 forward-only 복구 구조로 정리한다.
- Event·Competition storage, room tournament ownership, competition runtime, event competition summary migration의 최종 schema 계약을 보존한다.
- 최신 decoupled `replace_room_document` RPC 계약을 보존하고, 이동된 migration이 이를 구형 Broadcast 결합 RPC로 되돌리지 않게 한다.
- `supabase/schema.sql` snapshot과 migration 누적 결과가 같은 최종 계약을 갖는지 확인한다.
- migration/schema/deploy workflow 관련 테스트를 새 canonical history에 맞게 갱신한다.
- `docs/deployment.md`의 canonical migration 목록과 production workflow 재실행 기준을 갱신한다.
- local Supabase fresh apply 및 `pnpm supabase:verify` 또는 동등 검증 결과를 단계 보고서에 기록한다.

### 제외

- production DB에 승인 없이 직접 SQL을 실행하지 않는다.
- `--include-all`, 운영 `db reset`, 자동 `migration repair`, SQL Editor 직접 변경으로 workflow 실패를 우회하지 않는다.
- Task #28 기능 요구사항을 확장하지 않는다.
- Vercel 배포 구조 또는 production app 배포 순서를 변경하지 않는다.
- Supabase secret, project ref, access code, 사용자 데이터 원문을 문서·로그에 남기지 않는다.

## 설계 방향

- 기준점은 production에 이미 적용된 `20260719153000_decouple_room_broadcast.sql`이다. 새로 적용될 Task #28 관련 migration은 이 version보다 뒤에 위치해야 한다.
- 우선 방침은 timestamp만으로 충돌을 해소하는 단순 rename이 아니라, 이동 후 fresh local apply와 production pending apply가 모두 성립하는지 SQL 의존성을 확인하는 것이다. 특히 현재 ownership migration은 `replace_room_document`를 다시 정의하므로, `20260719153000` 이후 실행되어도 decoupled RPC 계약을 보존하도록 조정한다.
- 새 timestamp는 기존 `20260720100000_add_competition_runtime.sql`, `20260720110000_add_event_competition_summary.sql`와 충돌하지 않도록 `20260719153000` 이후이면서 runtime·summary보다 앞선 순서를 우선 검토한다. 순서 예시는 storage -> ownership -> runtime -> summary다.
- 이미 production에 applied인 `20260719153000` version 자체를 삭제하거나 뒤로 이동하지 않는다. fresh local apply가 깨지는 의존성이 확인되면, 해당 migration 또는 뒤따르는 forward migration을 최소 변경해 canonical 누적 결과를 맞춘다.
- deployment workflow는 현재의 read-only permission, production environment, `SUPABASE_DB_URL`, dry-run/apply/final list 순서를 유지한다. 우회 옵션을 추가하지 않는다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/deployment.md` | 공식 문서 | 운영자/기여자 | `docs/deployment.md` | `mydocs/tech/task_149_*.md` | 기존 Supabase migration 운영 절차와 canonical 목록의 진실 원천이며 README와 테스트가 참조한다. |
| `mydocs/plans/task_149.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/plans/task_149.md` | 해당 없음 | Hyper-Waterfall 수행계획서 표준 위치다. |
| `mydocs/plans/task_149_impl.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/plans/task_149_impl.md` | 해당 없음 | 승인 후 단계별 구현 계획을 고정하는 표준 위치다. |
| `mydocs/working/task_149_stage{N}.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/working/` | 해당 없음 | 단계별 완료보고서 표준 위치다. |
| `mydocs/report/task_149_report.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 결과보고서 표준 위치다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_149.md`
- `mydocs/plans/task_149_impl.md`
- `mydocs/working/task_149_stage{N}.md`
- `mydocs/report/task_149_report.md`

수정 또는 이동:

- `supabase/migrations/20260719090000_add_event_competition_storage.sql`
- `supabase/migrations/20260719120000_add_room_tournament_ownership.sql`
- `supabase/migrations/20260719153000_decouple_room_broadcast.sql` — fresh local apply 의존성 보정이 필요한 경우에만 최소 수정
- `supabase/migrations/20260720100000_add_competition_runtime.sql` — 새 canonical 순서와 의존성 확인 결과 필요한 경우에만 수정
- `supabase/migrations/20260720110000_add_event_competition_summary.sql` — 새 canonical 순서와 의존성 확인 결과 필요한 경우에만 수정
- `supabase/schema.sql`
- `tests/integration/supabase/supabase-migrations.test.ts`
- `tests/integration/supabase/supabase-schema.test.ts`
- `tests/integration/supabase/supabase-deploy-workflow.test.ts`
- `tests/deployment/deployment-docs.test.ts`
- `docs/deployment.md`

이번 task 산출물:

- `mydocs/plans/task_149.md`
- `mydocs/plans/task_149_impl.md`
- `mydocs/working/task_149_stage{N}.md`
- `mydocs/report/task_149_report.md`

## 잠정 단계

- **Stage 1 — Migration history 재배치 설계와 SQL 정합화**
  - Task #28 migration timestamp를 `20260719153000` 이후 canonical 순서로 재배치한다.
  - 이동 후 `replace_room_document`, `create_room_with_access_codes`, Event·Competition storage, ownership 제약, runtime, summary SQL 의존성을 정리한다.
  - 검증 관점: migration 파일명 정렬, 중복 version 부재, decoupled RPC 보존, fresh apply 가능성.
- **Stage 2 — Schema snapshot과 계약 테스트 갱신**
  - `supabase/schema.sql`과 migration 누적 결과의 최종 계약을 맞춘다.
  - migration/schema/deploy workflow 테스트를 새 canonical history와 우회 금지 조건에 맞게 갱신한다.
  - 검증 관점: Node test로 migration 순서·권한·RPC signature·workflow 순서 검증.
- **Stage 3 — 배포 문서와 운영 재실행 기준 정리**
  - `docs/deployment.md`의 신규 프로젝트 목록, production canonical 기준, 재실행 기준을 새 migration history에 맞게 갱신한다.
  - production workflow 재실행은 로컬 검증 통과 뒤 `main` merge/수동 dispatch에서 dry-run/apply/final list를 확인하는 승인 대기 지점으로 기록한다.
  - 검증 관점: deployment docs 테스트와 비밀값 비노출 확인.
- **Stage 4 — 로컬 Supabase fresh apply와 통합 검증**
  - local Supabase를 빈 상태로 올려 migration 전체 적용과 `pnpm supabase:verify` 또는 동등 검증을 수행한다.
  - `pnpm lint`, `pnpm build`, 관련 Node test를 실행한다.
  - 검증 관점: fresh local DB와 schema snapshot이 수렴하고 Next.js task port `10149` 기준 검증이 필요하면 같은 port를 사용한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts`
  - migration filename 정렬 수동 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts`
- Stage 3
  - `node --env-file-if-exists=.env --test tests/deployment/deployment-docs.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts`
- Stage 4
  - `pnpm env:local -- --force` 또는 기존 `.env.local` 상태를 보존한 동등 준비
  - `pnpm supabase:up -- -p ttscore-supabase-149`
  - `pnpm supabase:verify`
  - `pnpm supabase:down -- -p ttscore-supabase-149`
  - `pnpm lint`
  - `pnpm build`

### 통합 검증

- `node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts tests/deployment/deployment-docs.test.ts`
- `pnpm lint`
- `pnpm build`
- local Supabase fresh apply 및 `pnpm supabase:verify`가 통과한다.
- production `Deploy Supabase migrations` workflow는 `main` 반영 후 `db push --dry-run`에서 out-of-order 요구 없이 pending migration만 표시하고, apply/final list가 local/remote 일치로 끝나야 한다. 원격 실행은 PR merge 및 작업지시자 승인 뒤 확인한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

Next.js HTTP 서버 검증이 필요한 경우 Issue 번호 149 기준 port는 `10149`이며, `pnpm dev -p 10149`와 `pnpm start -p 10149`만 사용한다. Supabase API·DB port는 이 계산 대상이 아니다.

## 리스크

- **이미 applied된 `20260719153000`과 fresh local 의존성 충돌**: migration 순서를 바꾸면 decoupled RPC가 ownership column을 먼저 요구할 수 있다. Stage 1에서 SQL 의존성을 실제로 확인하고, production version은 유지하면서 fresh apply와 forward apply가 모두 가능한 최소 보정만 적용한다.
- **RPC 계약 회귀**: ownership migration이 `p_change jsonb`를 받는 Broadcast 결합 `replace_room_document`를 다시 만들면 최신 앱 저장 경계가 깨진다. 테스트에서 decoupled signature와 Realtime 직접 insert 부재를 고정한다.
- **운영 이력 오판**: remote migration list 원문에는 민감 정보가 없어야 하지만 연결 URL과 project ref는 문서화하지 않는다. production 검증은 GitHub Actions 결과와 version 일치만 기록한다.
- **local Supabase 환경 의존성**: Docker Desktop 또는 port 충돌로 fresh apply 검증이 실패할 수 있다. 실패 시 원인과 실행한 명령을 단계 보고서에 기록하고, 임의 port 변경으로 성공 처리하지 않는다.

## 승인 요청 사항

- Task #28 신규 migration을 production canonical `20260719153000` 이후로 재배치하는 방향 승인.
- 이동된 migration이 최신 decoupled `replace_room_document` 계약을 보존하도록 SQL을 최소 수정하는 방향 승인.
- `docs/deployment.md`를 공식 운영 문서 위치로 갱신하는 판단 승인.
- production 직접 SQL, `--include-all`, 운영 `db reset`, 자동 `migration repair`를 제외하는 범위 승인.

승인되면 `task_149_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
