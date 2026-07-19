# 구현계획서 — Task #118

수행계획서: [task_118.md](task_118.md)
GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 운영 Realtime 파티션 원인 조사 | mydocs/working/task_118_stage1.md | partition bound·관리 주체·migration 읽기 전용 대조 |
| 2 | 최소 수정과 재발 방지 검증 | 필요한 supabase/scripts/tests 파일과 Stage 2 보고서 | local 저장·Broadcast rollback·자동 테스트 |
| 3 | 운영 적용과 저장 흐름 검증 | 운영 적용 기록과 Stage 3 보고서 | migration/dry-run·저장·Broadcast·port 10118 |
| 4 | 통합 검증과 최종 보고 인계 | Stage 4 보고서 | 전체 검증·clean 상태·수용 기준 대조 |
| 5 | 파티션 독립 저장과 CI Realtime 검증 | 저장/발행 분리·local Supabase 시나리오·Stage 5 보고서 | 파티션 없는 저장·Broadcast·계약 검증 |
| 6 | CI 실행 비용 축소 | Verify workflow 경량화·Stage 6 보고서 | CI가 local Supabase를 기동하지 않음 |

## 문서 위치 확인

수행계획서의 판단과 동일하게 공식 제품·배포 문서는 현재 변경하지 않는다. 조사·단계 결과는 mydocs/working/에 두며, 재사용 가능한 절차를 실제로 추가해야 할 때만 별도 승인 후 docs/deployment.md를 수정한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 단계 보고서 | mydocs/working/ | mydocs/working/task_118_stage{N}.md | OK | Stage별 결과와 다음 단계 승인 요청을 기록한다. |
| 공식 배포 문서 | 변경 없음 | 해당 없음 | OK | 사건별 결과는 task 보고서에 남긴다. |

## Stage 1 — 운영 Realtime 파티션 원인 조사

### 산출물

신규:

- mydocs/working/task_118_stage1.md

수정:

- 없음

### 변경 내용

- 운영 realtime.messages의 relation 종류, partition bound, 현재·다음 시각 범위, 생성·보존 책임을 읽기 전용으로 확인한다.
- 운영 migration 이력과 supabase/migrations/·supabase/schema.sql 계약을 대조한다.
- 호스팅 Supabase 관리 영역 문제인지 저장소 관리 구성의 누락인지 분류한다.
- schema drift, 대상 프로젝트 불일치, 백업·복구 상태 미확인이 있으면 변경 없이 중단하고 기록한다.

### 검증

~~~~bash
gh issue view 118 --repo kdm1jkm/ttscore --json number,title,state
pnpm exec supabase migration list --linked
pnpm exec supabase db push --linked --dry-run
git status --short
git diff --check
~~~~

파티션 조회는 지원되는 읽기 전용 DB 세션의 pg_inherits 또는 pg_partition_tree로 수행한다. secret·연결 URL·실제 경기방 식별값은 기록하지 않는다.

### 커밋

~~~~text
Task #118 Stage 1: 운영 Realtime 파티션 원인 조사
~~~~

## Stage 2 — 최소 수정과 재발 방지 검증

### 산출물

신규:

- mydocs/working/task_118_stage2.md
- 저장소 관리 대상일 때만 supabase/migrations/{timestamp}_*.sql

수정:

- 원인에 따라 supabase/schema.sql, scripts/verify-local-supabase.mjs, 관련 tests/ 파일
- 공식 운영 절차가 확정되고 별도 승인된 경우에만 docs/deployment.md

### 변경 내용

- Stage 1에서 확정한 관리 주체에 맞는 최소 해결책만 구현한다.
- 호스팅 관리 영역이면 저장소 migration으로 realtime.messages를 임의 변경하지 않고, 지원되는 운영 조치와 파티션 범위 검증을 보고서에 고정한다.
- 저장소 관리 구성이라면 forward-only migration과 schema snapshot 계약을 보존하면서 필요한 생성 또는 검증을 추가한다.
- replace_room_document의 security definer·CAS 계약을 유지하되, `realtime.messages` 파티션 상태가 경기방 저장을 실패시키지 않도록 저장과 private Broadcast 발행을 분리한다.

### 검증

~~~~bash
pnpm supabase:verify -- -p ttscore-supabase-118
pnpm exec node --env-file-if-exists=.env --test tests/realtime-publish.test.ts tests/supabase-migrations.test.ts
pnpm lint
git diff --check
~~~~

검증 실패 상태에서는 Stage 보고서와 커밋을 만들지 않는다. 운영 조치만 필요해 소스 변경이 없으면 그 판단 근거와 검증 한계를 보고서에 명시한다.

### 커밋

~~~~text
Task #118 Stage 2: Realtime 파티션 재발 방지 검증 보완
~~~~

## Stage 3 — 운영 적용과 저장 흐름 검증

### 산출물

- 운영 적용 전후 확인 기록
- mydocs/working/task_118_stage3.md
- Stage 2에서 승인된 migration·검증 변경

### 변경 내용

- 대상 프로젝트, 현재 앱 commit, migration 목록, backup/PITR 또는 보호 백업, dry-run을 확인한다.
- 별도 운영 적용 승인을 받은 뒤에만 migration 또는 관리형 Supabase 조치를 수행한다.
- 적용 후 partition bound와 migration 상태를 다시 확인하고 합성 경기방의 생성·수정·Realtime 수신을 검증한다.
- Issue #118의 Next.js port 10118을 사용한다. pnpm dev -p 10118과 pnpm start -p 10118을 명시하고, 점유 시 임의 변경하지 않는다.
- production build 검증은 pnpm local:final -- 118을 사용하고 종료 후 앱과 ttscore-local-final-118 자원을 확인한다.

### 검증

~~~~bash
pnpm exec supabase migration list --linked
pnpm exec supabase db push --linked --dry-run
pnpm local:final -- 118
pnpm dev -p 10118
pnpm start -p 10118
git status --short
git diff --check
~~~~

실제 HTTP 응답, 서버 종류, 종료 결과를 기록한다. 운영 DB 적용 명령은 대상 확인과 별도 승인 없이 실행하지 않는다.

### 커밋

~~~~text
Task #118 Stage 3: 운영 경기방 저장과 Realtime 스모크 검증
~~~~

## Stage 4 — 통합 검증과 최종 보고 인계

### 산출물

- mydocs/working/task_118_stage4.md
- 최종 보고서 작성에 필요한 검증 결과 묶음

### 변경 내용

- Stage 1~3 보고서·실제 변경 범위·Issue #118 수용 기준을 대조한다.
- 전체 자동 검증, migration 계약, 파티션 범위, 저장·Realtime 결과를 재확인한다.
- 실행하지 못한 검증은 성공으로 표시하지 않고 검증 한계와 남은 위험으로 분리한다.
- Stage 4 승인 후 task-final-report 절차로 최종 보고서와 PR을 인계한다.

### 검증

~~~~bash
pnpm lint
pnpm test
pnpm build
pnpm supabase:verify -- -p ttscore-supabase-118
git diff --check
git status --short
~~~~

### 커밋

~~~~text
Task #118 Stage 4: 통합 검증 결과 정리
~~~~

## Stage 5 — 파티션 독립 저장과 CI Realtime 검증

### 산출물

- `supabase/migrations/20260719153000_decouple_room_broadcast.sql`
- `supabase/schema.sql` 최신 snapshot
- `src/server/data/realtime-broadcast.ts`
- `scripts/verify-local-supabase.mjs` 파티션 누락 회귀 시나리오
- `.github/workflows/verify.yml` 로컬 Supabase 검증 단계
- `tests/integration/supabase/supabase-verify-workflow.test.ts`
- `mydocs/working/task_118_stage5.md`

### 변경 내용

- `replace_room_document`는 경기방 CAS 저장만 수행하고 `realtime.messages`에 직접 insert하지 않는다.
- 저장 성공 후 서버측 Supabase Realtime private WebSocket Broadcast를 시도하며, Broadcast 장애는 저장 성공을 실패로 되돌리지 않는다.
- 실제 로컬 검증에서 구독 후 당일 파티션 생성, 파티션 제거, 파티션 없는 저장 성공, 정상 Broadcast를 확인한다.
- CI에서 새 로컬 Supabase Compose 스택을 기동해 위 검증을 실행하고, 성공·실패와 관계없이 스택을 정리한다.

### 검증

~~~~bash
pnpm lint
pnpm test
pnpm build
pnpm supabase:verify -- -p ttscore-supabase-118
git diff --check
~~~~

### 커밋

~~~~text
Task #118 Stage 5: 파티션 독립 저장과 CI Realtime 검증
~~~~

## Stage 6 — CI 실행 비용 축소

### 산출물

- `.github/workflows/verify.yml`에서 local Supabase 기동·검증·정리 단계 제거
- `tests/integration/supabase/supabase-verify-workflow.test.ts`에서 CI의 local Supabase 비의존 계약 검증
- `mydocs/working/task_118_stage6.md`

### 변경 내용

- GitHub Actions의 표준 Verify workflow는 `pnpm verify`만 실행하도록 단순화한다.
- 실제 DB·Realtime 파티션 검증은 로컬 또는 별도 수동 환경에서 `pnpm env:local`, `pnpm supabase:up`, `pnpm supabase:verify`, `pnpm supabase:down` 순서로 실행한다.
- 애플리케이션 저장 RPC와 Broadcast 분리 계약 테스트는 기존 CI 테스트 묶음에 남긴다.

### 검증

~~~~bash
pnpm test -- --test-name-pattern="integration / supabase / verify workflow"
pnpm lint
git diff --check
~~~~

### 커밋

~~~~text
Task #118 Stage 6: CI Supabase 기동 제거
~~~~

## 검증

- 각 Stage 검증은 보고서 작성 전에 실행한다.
- Stage 1 승인 후 Stage 2, Stage 2 검증·보고서 승인 후 Stage 3, Stage 3 승인 후 Stage 4로 진행한다.
- 실패한 검증, 점유된 10118, 확인되지 않은 운영 대상, migration drift가 있으면 해당 Stage를 완료하지 않는다.
- PR 최초 게시 전 git status --short가 clean인지 확인한다.

## 커밋

- 구현계획서는 Stage 진입 전 별도 계획 커밋으로 기록한다.
- 각 Stage 커밋은 해당 Stage 산출물과 mydocs/working/task_118_stage{N}.md를 함께 묶는다.
- 단계 커밋은 Task #118 Stage {N}: ... 형식을 사용한다.
- 운영 조치만 수행되어 소스 변경이 없어도 변경 없음과 운영 근거를 담은 Stage 보고서를 커밋한다.

## 단계 의존성

- Stage 1은 관리 주체와 해결 경로가 기록·승인된 뒤 Stage 2로 진입한다.
- Stage 2는 자동 검증 통과와 보고서 승인 뒤 Stage 3으로 진입한다.
- Stage 3은 운영 적용·스모크 검증과 보고서 승인 뒤 Stage 4로 진입한다.
- Stage 4는 통합 검증과 보고서 승인 뒤 최종 보고서·PR로 인계한다.
- Stage 5는 사용자 승인으로 추가되었으며, 저장/발행 분리와 local 파티션 검증을 완료한 뒤 Stage 6으로 이어진다.
- Stage 6은 GitHub Actions의 실행 시간을 줄이기 위해 CI에서 local Supabase 기동을 제거하고, 실제 DB 검증을 로컬·별도 환경으로 분리한다.

## 위험과 대응

- **관리 영역 오판**: relation 관리 경계를 확인하고 불명확하면 migration·SQL 적용을 중단한다.
- **파티션 경계 재발**: 현재와 다음 경계 및 생성·보존 책임을 함께 확인한다.
- **Broadcast 지연**: 저장과 발행이 분리되므로 발행 장애 시 저장 결과는 보존되고, 다른 구독자는 재연결·복구 경로에 의존한다.
- **운영 데이터 위험**: backup/PITR, 대상 프로젝트, dry-run, migration 이력 확인 전 변경하지 않는다.
- **검증 자원 잔류**: 10118과 local Supabase project를 로컬 검증 후 확인·정리한다. GitHub Actions는 local Supabase를 기동하지 않는다.

## 승인 요청 사항

- 4개 Stage의 분할과 단계 의존성을 승인해 주십시오.
- Stage 1의 운영 realtime.messages 읽기 전용 확인 범위를 승인해 주십시오.
- Stage 2의 관리 주체별 분기와 원자성 보존 원칙을 승인해 주십시오.
- Stage 3의 별도 운영 적용 승인, port 10118, backup·dry-run 조건을 승인해 주십시오.
- 승인 후 Stage 1 조사와 단계 보고서 작성으로 진행합니다.
