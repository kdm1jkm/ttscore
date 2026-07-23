# 구현계획서

수행계획서: [`task_149.md`](task_149.md)
GitHub Issue: [#149](https://github.com/kdm1jkm/ttscore/issues/149)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Migration history 재배치와 SQL 정합화 | `supabase/migrations/` rename·SQL 보정, Stage 1 보고서 | canonical version 정렬, decoupled RPC 보존, migration 계약 테스트 |
| 2 | Schema snapshot과 Supabase 계약 테스트 갱신 | `supabase/schema.sql`, `tests/integration/supabase/*`, Stage 2 보고서 | migration/schema/workflow Node test |
| 3 | 배포 문서와 운영 재실행 기준 정리 | `docs/deployment.md`, `tests/deployment/deployment-docs.test.ts`, Stage 3 보고서 | 배포 문서 테스트, workflow 우회 금지 테스트 |
| 4 | 로컬 Supabase fresh apply와 통합 검증 | fresh local Supabase 검증 결과, Stage 4 보고서 | local migration apply, `pnpm supabase:verify`, lint/build |

## 문서 위치 확인

수행계획서의 "문서 위치 판단"과 동일하게 공식 운영 문서는 기존 `docs/deployment.md`에 반영하고, 내부 작업 산출물은 `mydocs/`에 둔다. 제품 사용자 문서나 별도 API 문서는 새로 만들지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `docs/deployment.md` | `docs/deployment.md` | `docs/deployment.md` | OK | Supabase migration 운영 절차와 canonical 목록의 기존 진실 원천 |
| 작업 계획·보고서 | `mydocs/` | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | Hyper-Waterfall 내부 산출물 |

## Stage 1 — Migration history 재배치와 SQL 정합화

### 산출물

수정 또는 이동:

- `supabase/migrations/20260719090000_add_event_competition_storage.sql`
- `supabase/migrations/20260719120000_add_room_tournament_ownership.sql`
- 새 canonical timestamp를 가진 Task #28 migration 파일
- `supabase/migrations/20260719153000_decouple_room_broadcast.sql` — fresh local apply 의존성 보정이 필요한 경우에만 수정
- `supabase/migrations/20260720100000_add_competition_runtime.sql` — 앞선 migration 순서 변경에 따른 의존성 보정이 필요한 경우에만 수정
- `supabase/migrations/20260720110000_add_event_competition_summary.sql` — 앞선 migration 순서 변경에 따른 의존성 보정이 필요한 경우에만 수정

보고:

- `mydocs/working/task_149_stage1.md`

### 변경 내용

- production에 이미 applied된 `20260719153000_decouple_room_broadcast.sql`은 version을 유지한다.
- Task #28 storage·ownership migration은 `20260719153000` 이후, runtime·summary 이전 순서로 이동한다. 기본 후보는 `20260720090000_add_event_competition_storage.sql`, `20260720093000_add_room_tournament_ownership.sql`이다.
- 이동 후 fresh local apply가 깨지지 않도록 `20260719153000`의 dependency와 ownership migration의 `replace_room_document` 재정의를 점검한다.
- ownership migration이 `realtime.messages` insert 책임을 되살리거나 `p_change jsonb` 인자를 가진 구형 결합 RPC를 최종 계약으로 만들지 않도록 조정한다.
- SQL 보정은 forward-only 누적 결과와 production pending apply가 같은 최종 schema에 도달하는 범위로 제한한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts
git diff --check
```

### 커밋

```text
Task #149 Stage 1: Supabase migration history 순서 복구
```

소스 변경과 `mydocs/working/task_149_stage1.md`를 같은 커밋에 포함한다.

## Stage 2 — Schema snapshot과 Supabase 계약 테스트 갱신

### 산출물

수정:

- `supabase/schema.sql`
- `tests/integration/supabase/supabase-migrations.test.ts`
- `tests/integration/supabase/supabase-schema.test.ts`
- `tests/integration/supabase/supabase-deploy-workflow.test.ts`

보고:

- `mydocs/working/task_149_stage2.md`

### 변경 내용

- migration 누적 결과와 `supabase/schema.sql`의 최신 함수 signature, RLS, 권한, trigger, table constraint 계약을 맞춘다.
- migration filename 기대값을 새 canonical 순서로 갱신한다.
- `replace_room_document`의 decoupled signature와 `realtime.messages` insert 부재를 테스트로 고정한다.
- Event·Competition storage, ownership, runtime, summary 계약이 이동 후에도 유지되는지 기존 테스트를 새 파일명에 맞게 갱신한다.
- deploy workflow 테스트는 `--include-all`, `db reset`, 자동 `migration repair`가 계속 금지되는지 확인한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts
git diff --check
```

### 커밋

```text
Task #149 Stage 2: Supabase schema 계약 테스트 갱신
```

소스·테스트 변경과 `mydocs/working/task_149_stage2.md`를 같은 커밋에 포함한다.

## Stage 3 — 배포 문서와 운영 재실행 기준 정리

### 산출물

수정:

- `docs/deployment.md`
- `tests/deployment/deployment-docs.test.ts`

보고:

- `mydocs/working/task_149_stage3.md`

### 변경 내용

- 신규 Supabase 프로젝트와 기존 production workflow 절차의 canonical migration version 수와 목록을 새 순서로 갱신한다.
- production에 `20260719153000`이 이미 applied된 상태에서 이후 pending migration만 정상 workflow로 적용해야 한다는 재실행 기준을 기록한다.
- `--include-all`, 운영 `db reset`, 자동 `migration repair`, SQL Editor 직접 변경 금지를 유지한다.
- secret, project ref, access code, 사용자 데이터 원문을 문서에 넣지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/deployment/deployment-docs.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts
git diff --check
```

### 커밋

```text
Task #149 Stage 3: production migration 재실행 문서 정리
```

문서·테스트 변경과 `mydocs/working/task_149_stage3.md`를 같은 커밋에 포함한다.

## Stage 4 — 로컬 Supabase fresh apply와 통합 검증

### 산출물

보고:

- `mydocs/working/task_149_stage4.md`
- local Supabase fresh apply 및 통합 검증 결과

### 변경 내용

- 빈 local Supabase 환경에서 migration 전체가 시간순으로 적용되는지 확인한다.
- `pnpm supabase:verify`로 local DB 계약을 확인한다.
- migration/schema/deploy workflow/docs 테스트와 `pnpm lint`, `pnpm build`를 실행한다.
- Next.js HTTP 서버 검증이 필요하면 Issue #149 계산 port `10149`만 사용한다. 이번 task의 핵심은 DB migration이므로 브라우저 UI 변경 검증은 기본 범위가 아니다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts tests/deployment/deployment-docs.test.ts
pnpm supabase:up -- -p ttscore-supabase-149
pnpm supabase:verify
pnpm supabase:down -- -p ttscore-supabase-149
pnpm lint
pnpm build
git diff --check
git status --short
```

`.env.local` 준비가 필요하면 기존 파일 보존 여부를 확인하고 `pnpm env:local` 또는 `pnpm env:local -- --force` 실행 결과를 Stage 4 보고서에 기록한다. 로컬 Supabase 종료는 반드시 같은 Compose project명으로 수행한다.

### 커밋

```text
Task #149 Stage 4: Supabase migration 통합 검증 완료
```

검증 보고서와 필요한 최종 보정 변경을 같은 커밋에 포함한다.

## 공통 검증·커밋 규칙

- 각 Stage 검증이 실패하면 단계 보고서와 커밋을 만들지 않고 실패 원인을 먼저 수정한다.
- 각 Stage의 소스 변경과 해당 단계 보고서는 하나의 커밋으로 묶는다.
- Stage 시작 전 이전 단계 커밋·작업 트리 상태를 확인한다.
- Issue #149의 Next.js 검증 port는 항상 `10149`이며, Supabase API·DB port는 로컬 Supabase 스크립트의 별도 선택 규칙을 따른다.
- production secret, 연결 문자열, project ref, access code, room/event/competition UUID, 사용자 데이터 원문을 문서와 로그에 남기지 않는다.
- 실제 실행하지 않은 검증은 성공으로 보고하지 않는다.

## 위험과 대응

- **fresh local apply와 production pending apply의 경로 차이**: production은 `20260719153000` 이후 migration만 적용하지만 fresh local은 전체 migration을 처음부터 적용한다. Stage 1에서 두 경로의 SQL 후조건이 같은지 확인하고 테스트로 고정한다.
- **decoupled RPC 회귀**: 이동된 ownership migration이 구형 Broadcast 결합 RPC를 만들 수 있다. 최종 `replace_room_document` signature와 `realtime.messages` insert 부재를 schema·migration 테스트에 넣는다.
- **운영 우회 유혹**: `--include-all`이나 repair는 즉시 실패를 숨길 수 있지만 canonical history를 더 복잡하게 만든다. workflow와 문서 테스트에서 금지 문자열을 유지한다.
- **Docker/local Supabase 실패**: Docker Desktop 비가동 또는 port 충돌이면 실패로 기록하고 원인 분리 후 재실행한다. 임의 다른 Compose project명이나 task port로 성공 처리하지 않는다.

## 커밋 순서

- 구현계획서: `Task #149: 구현 계획서 작성`
- Stage 1: `Task #149 Stage 1: Supabase migration history 순서 복구`
- Stage 2: `Task #149 Stage 2: Supabase schema 계약 테스트 갱신`
- Stage 3: `Task #149 Stage 3: production migration 재실행 문서 정리`
- Stage 4: `Task #149 Stage 4: Supabase migration 통합 검증 완료`

## 단계 의존성

- Stage 1은 구현계획서 승인 후에만 migration 파일명과 SQL을 변경한다.
- Stage 2는 Stage 1의 canonical migration 순서와 SQL 후조건이 확정된 뒤 진행한다.
- Stage 3은 Stage 2의 테스트 계약이 확정된 뒤 공식 운영 문서를 갱신한다.
- Stage 4는 Stage 3까지의 코드·문서 변경이 확정된 뒤 로컬 Supabase fresh apply와 통합 검증을 수행한다.
- Stage 4 보고서 승인 후 `task-final-report` 절차로 최종 보고·PR 게시를 진행한다.

## 승인 요청 사항

- 위 4개 Stage를 순서대로 진행하고 각 Stage의 산출물과 완료보고서를 하나의 커밋으로 묶는 절차.
- Task #28 migration을 `20260719153000` 이후로 옮기되 decoupled RPC를 최종 계약으로 유지하는 구체화 방향.
- `docs/deployment.md`를 공식 운영 문서로 갱신하고 production 직접 SQL, `--include-all`, 운영 `db reset`, 자동 `migration repair`를 계속 제외하는 범위.
- Stage 4 local Supabase 검증에서 Compose project `ttscore-supabase-149`와 필요한 경우 Next.js port `10149`를 사용하는 절차.

작업지시자가 이미 "stage 4까지 승인"을 명시했으므로, 본 구현계획서 커밋 후 Stage 1부터 Stage 4까지 순서대로 진행한다.
