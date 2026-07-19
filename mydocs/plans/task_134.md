# 수행계획서

GitHub Issue: [#134](https://github.com/kdm1jkm/ttscore/issues/134)

## 목적

운영 Supabase에는 이미 적용된 `20260719153000_decouple_room_broadcast.sql`과 로컬에 남아 있는 내용상 중복 migration `20260719120000_separate_room_realtime_event.sql`의 이력 충돌을 정리한다. 운영에 적용된 후속 migration을 canonical history로 확정하고, 로컬 migration 목록·schema snapshot·계약 테스트가 같은 순서를 가리키도록 맞춘다.

중복 migration 때문에 GitHub Actions의 Supabase migration workflow가 pending migration preview 단계에서 중단되지 않게 하고, 데이터 손실이나 운영 DB 직접 SQL 변경 없이 이후 migration 배포가 진행되도록 한다. 같은 timestamp/history 충돌이 다시 추가되지 않도록 migration 계약 테스트와 운영 배포 문서의 검증 경계를 함께 보강한다.

## 배경

PR #131 merge 후 [Supabase migration 배포 workflow](https://github.com/kdm1jkm/ttscore/actions/runs/29686810215)가 `Preview pending migrations` 단계에서 실패했다. 운영 DB에는 `20260719153000_decouple_room_broadcast.sql`이 적용되어 있지만 로컬에는 더 이른 `20260719120000_separate_room_realtime_event.sql`이 미적용 상태로 남아 있으며, 두 SQL의 내용은 동일하다. Supabase CLI는 migration version history를 선형으로 관리하므로 이 상태에서는 이후 migration 배포도 계속 막힐 수 있다.

현재 `tests/integration/supabase/supabase-migrations.test.ts`는 두 파일을 모두 reviewed history로 고정하고 있다. 따라서 중복 파일 제거에 맞춰 기대 목록과 canonical SQL 비교 대상을 갱신해야 한다. `docs/deployment.md`에도 현재 저장소의 누적 migration보다 적은 예시와 목록이 남아 있어 운영 절차를 실제 canonical history와 일치시킨다. Task #128은 종료되었으므로 이번 작업은 해당 migration history 정합성 문제에만 집중한다.

## 범위

### 포함

- 운영에 이미 적용된 `20260719153000_decouple_room_broadcast.sql`을 canonical migration으로 유지한다.
- 내용상 중복이며 운영 history에 없는 `20260719120000_separate_room_realtime_event.sql`을 제거한다.
- Supabase migration 계약 테스트가 canonical 파일 목록, 순서, 최신 함수 계약, schema snapshot 정합성을 검증하도록 갱신한다.
- `docs/deployment.md`의 누적 migration 목록, dry-run 예시, 적용 후 확인 절차를 canonical history와 일치하도록 갱신한다.
- 전체 테스트·Biome·TypeScript·production build와 Supabase migration workflow의 dry-run·apply·최종 migration list를 검증한다.
- 기존 `replace_room_document` 함수와 저장 데이터가 보존되는지 정적·로컬·원격 검증 결과를 기록한다.

### 제외

- Realtime 전파, Zustand snapshot 등 애플리케이션 기능 변경
- `replace_room_document`의 SQL 동작 자체를 변경하는 신규 기능
- 운영 DB에서 직접 SQL을 실행하거나 migration history를 임의로 repair하는 작업
- `--include-all`을 최종 해결로 사용하는 우회
- migration 충돌 문제와 무관한 schema·권한·데이터 모델 변경
- Supabase 운영 workflow의 인증·secret 설정 또는 배포 플랫폼 변경

## 설계 방향

- **후속 적용 migration을 canonical로 유지**: 운영에 적용된 `20260719153000_decouple_room_broadcast.sql`을 유일한 최신 migration으로 남기고, 운영에 미적용된 동일 내용의 이전 timestamp 파일은 삭제한다. 이미 적용된 SQL을 새 migration으로 복제하거나 운영 DB를 수동 변경하지 않는다.
- **migration history는 단조 증가 순서로 고정**: 계약 테스트는 실제 디렉터리의 정렬된 목록이 승인된 canonical 목록과 정확히 일치하는지 검증하고, 중복·누락·예상 밖 timestamp가 다시 들어오면 실패하도록 한다.
- **schema snapshot과 함수 계약 보존**: `supabase/schema.sql`의 `replace_room_document` 정의는 canonical migration과 계속 일치해야 하며, 이번 task에서는 SQL 함수 동작이나 기존 room 데이터를 변경하지 않는다.
- **배포 workflow는 기존 안전 경계를 유지**: workflow의 목록 조회 → dry-run → apply → 최종 목록 확인 순서를 유지하고, `migration repair`, `db reset`, `--include-all`을 자동화하지 않는다. 변경이 필요한 경우에만 계약 테스트와 함께 최소 범위로 보강한다.
- **운영 문서와 검증 결과를 분리**: 실제 운영 적용은 GitHub Actions의 승인된 workflow 실행으로 확인하고, 계획·단계·최종 보고서는 `mydocs/`에 남긴다. 원격 DB 연결 문자열과 식별 가능한 데이터는 출력·문서화하지 않는다.

## 문서 위치 판단

운영자가 migration history와 Supabase 배포 절차를 따라야 하므로 기존 공식 배포 문서인 `docs/deployment.md`를 갱신한다. 계획서와 단계별·최종 결과 보고서는 제품 문서가 아닌 Hyper-Waterfall 작업 산출물이므로 `mydocs/`에 둔다. `mydocs/manual/`은 에이전트 운영 규칙 위치이므로 제품 배포 절차를 옮기거나 추가하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/deployment.md` | 공식 운영·배포 문서 | 개발자·운영자 | `docs/` | `mydocs/manual/` | Supabase migration의 실제 배포·검증 절차를 설명하는 제품 운영 문서이므로 공식 문서 루트를 유지한다. |
| `mydocs/plans/task_134.md` 및 단계·최종 보고서 | 작업 산출물 | 작업자·에이전트·리뷰어 | `mydocs/` | `docs/` | 승인·구현·검증 과정을 추적하는 내부 산출물이므로 제품 문서와 분리한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_134.md`
- `mydocs/plans/task_134_impl.md`
- `mydocs/working/task_134_stage{N}.md`
- `mydocs/report/task_134_report.md`

수정:

- `tests/integration/supabase/supabase-migrations.test.ts`
- `docs/deployment.md`
- 필요 시 `.github/workflows/deploy-supabase.yml` 및 `tests/integration/supabase/supabase-deploy-workflow.test.ts`의 migration 검증 경계

삭제:

- `supabase/migrations/20260719120000_separate_room_realtime_event.sql`

보존 확인:

- `supabase/migrations/20260719153000_decouple_room_broadcast.sql`
- `supabase/schema.sql`
- `public.replace_room_document`의 기존 계약과 저장 데이터

이번 task 산출물:

- 수행계획서와 구현계획서
- canonical migration history 및 계약 테스트 변경
- 배포 문서 갱신
- 단계별 완료보고서와 최종 결과보고서
- 로컬·CI·원격 migration 검증 결과

## 잠정 단계

- **Stage 1 — canonical migration history 정리**
  - 중복 migration의 동일 SQL과 운영 적용 version을 대조하고, 후속 migration을 canonical로 확정한다.
  - 미적용 중복 파일을 제거하고 schema snapshot·기존 RPC 계약이 변하지 않는지 확인한다.

- **Stage 2 — migration 계약 테스트와 배포 문서 정합화**
  - 계약 테스트의 승인 목록·순서·최신 함수 비교 대상을 canonical history에 맞춘다.
  - `docs/deployment.md`의 migration 수, 적용 예시와 post-deploy 확인 절차를 실제 목록에 맞게 갱신한다.
  - workflow가 기존 list → dry-run → apply → final list 순서를 유지하고 금지된 우회를 사용하지 않는지 확인한다.

- **Stage 3 — 로컬 Supabase migration 실행 검증**
  - 로컬 빈 DB에서 canonical migration 전체를 적용하고 migration list가 local/remote 기준으로 정합한지 확인한다.
  - 기존 `replace_room_document` 함수, room 관련 schema와 저장 데이터 보존 경계를 검증한다.
  - 실패 시 운영 DB에 직접 SQL을 실행하지 않고 원인을 수정한 뒤 같은 단계에서 재검증한다.

- **Stage 4 — 통합 품질 검증과 원격 workflow 확인**
  - 전체 테스트·Biome·TypeScript·production build·diff 검사를 실행한다.
  - GitHub Actions Supabase migration workflow를 dry-run, apply, final migration list 순서로 재검증하고 운영 migration history와 local 목록의 일치를 확인한다.
  - 검증 결과와 미실행 외부 검증이 있으면 한계를 단계 보고서·최종 보고서에 기록한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `Get-FileHash` 또는 동등한 read-only 비교로 두 중복 migration SQL이 동일함을 확인한다.
  - migration history에 canonical 파일만 남았는지 `Get-ChildItem supabase/migrations`와 계약 테스트로 확인한다.
  - `git diff --check`

- Stage 2
  - `node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts`
  - `node --env-file-if-exists=.env --test tests/deployment/deployment-docs.test.ts`
  - workflow의 migration list → dry-run → apply → final verification 순서와 `migration repair|db reset|--include-all` 부재를 정적 검증한다.

- Stage 3
  - `pnpm supabase:up -- -p ttscore-supabase-134` 후 로컬 migration 적용·목록 확인과 `pnpm supabase:verify -- -p ttscore-supabase-134`를 실행한다.
  - `pnpm supabase:down -- -p ttscore-supabase-134`로 로컬 stack을 종료하고 종료 결과를 기록한다.
  - 운영 migration에 대해서는 직접 `repair`·SQL 실행을 하지 않고 승인된 workflow 또는 read-only migration list 결과만 사용한다.

- Stage 4
  - `node --env-file-if-exists=.env --test tests/**/*.test.ts`
  - `node_modules/.bin/biome.cmd check src tests scripts next.config.ts postcss.config.mjs`
  - `node_modules/.bin/tsc.CMD --noEmit`
  - `node_modules/.bin/next.cmd build`
  - Next.js 서버를 별도로 검증할 경우 Issue #134의 계산 port `10134`를 사용해 `pnpm dev -p 10134` 또는 `pnpm start -p 10134`를 실행하고 HTTP 응답과 종료 결과를 기록한다. port가 점유 중이면 다른 port로 바꾸지 않는다.
  - GitHub Actions에서 production `migration list`, `db push --dry-run`, `db push`, 최종 JSON migration list가 모두 성공하고 local/remote version이 일치하는지 확인한다.

### 통합 검증

- 로컬 migration 목록에서 운영에 미적용된 중복 migration이 사라지고 canonical migration history가 정렬된 상태로 일치한다.
- Supabase migration workflow의 dry-run, apply, final verification이 순서대로 성공한다.
- `public.replace_room_document` 함수와 저장 데이터가 보존되며, 이번 task가 SQL 동작을 변경하지 않는다.
- migration 계약 테스트가 canonical history를 검증하고 중복·순서 충돌의 재발을 감지한다.
- 자동 `migration repair`, `db reset`, `--include-all`, 운영 DB 직접 SQL 실행이 사용되지 않는다.
- 검증에 사용한 Supabase stack과 Next.js 서버가 종료되고, `git status --short`가 PR 준비 전 clean이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **운영 history와 로컬 파일의 불일치**: 중복 파일을 제거해도 원격 history에 다른 drift가 있으면 workflow가 계속 실패할 수 있다. 적용 전후 migration list를 read-only로 확인하고, 예상 밖 version이 보이면 중단한다.
- **동일 SQL의 의미 오판**: 파일이 현재 동일해 보여도 운영에 적용된 migration의 version과 후조건을 잘못 선택할 수 있다. canonical은 Issue에서 확인된 운영 적용 version으로 고정하고 함수·권한·schema snapshot 계약을 함께 비교한다.
- **문서와 실제 목록의 재불일치**: 이후 migration이 추가되면 예시가 다시 낡을 수 있다. 계약 테스트의 명시적 canonical 목록과 배포 후 최종 list 검증을 유지한다.
- **원격 검증 권한·환경 부족**: GitHub Actions 재실행이나 운영 list 확인 권한이 없으면 수용 기준의 원격 부분을 완료할 수 없다. 로컬·정적 검증을 먼저 완료하고, 실행하지 못한 원격 검증은 최종 보고서의 한계로 분리해 기록한다.
- **임시 로컬 자원 잔류**: Supabase stack 또는 Next.js 서버가 남으면 다른 작업과 충돌할 수 있다. 지정한 project명·port를 기록하고 단계 종료 시 명시적으로 종료한다.

## 승인 요청 사항

- `20260719153000_decouple_room_broadcast.sql`을 canonical migration으로 유지하고 `20260719120000_separate_room_realtime_event.sql`을 삭제하는 범위를 승인해 주십시오.
- migration 계약 테스트와 `docs/deployment.md`를 실제 canonical history에 맞춰 갱신하는 범위를 승인해 주십시오.
- `replace_room_document` SQL 동작·기존 저장 데이터·Realtime 애플리케이션 기능은 변경하지 않는 설계 방향을 승인해 주십시오.
- 운영 DB 직접 SQL·임의 `migration repair`·`--include-all` 우회는 사용하지 않고, 승인된 Supabase workflow에서 dry-run·apply·final list를 검증하는 범위를 승인해 주십시오.

승인되면 `task_134_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
