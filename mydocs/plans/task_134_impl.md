# 구현계획서

수행계획서: [`task_134.md`](task_134.md)
GitHub Issue: [#134](https://github.com/kdm1jkm/ttscore/issues/134)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | canonical migration history 정리 | 중복 migration 삭제, migration 계약 테스트 갱신 | SQL 동일성·파일 목록·Supabase migration/schema 계약 테스트 |
| 2 | 배포 문서와 workflow 검증 경계 정합화 | `docs/deployment.md` 및 필요한 workflow 계약 테스트 갱신 | migration 문서 테스트·workflow 순서·금지 우회 정적 검증 |
| 3 | 로컬 Supabase migration 실행 검증 | canonical migration 로컬 적용·검증 기록 | 로컬 migration list, schema/data 계약, stack 종료 |
| 4 | 통합 품질 검증과 원격 workflow 확인 | 전체 품질 검증, 단계/최종 보고서, PR 게시 | 전체 테스트·Biome·TypeScript·build·원격 workflow·clean 상태 |

## 문서 위치 확인

수행계획서에서 판단한 공식 배포 문서 위치와 작업 산출물 위치를 유지한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `docs/deployment.md` | `docs/` | `docs/deployment.md` | OK | Supabase 운영 migration 절차를 설명하는 공식 문서 |
| `mydocs/plans/task_134_impl.md` | `mydocs/` | `mydocs/plans/task_134_impl.md` | OK | 승인된 수행계획의 구현 단위 |
| 단계/최종 보고서 | `mydocs/` | `mydocs/working/`, `mydocs/report/` | OK | Hyper-Waterfall 작업 산출물 |

## Stage 1 — canonical migration history 정리

### 산출물

신규:

- `mydocs/working/task_134_stage1.md`

수정:

- `tests/integration/supabase/supabase-migrations.test.ts`

삭제:

- `supabase/migrations/20260719120000_separate_room_realtime_event.sql`

보존:

- `supabase/migrations/20260719153000_decouple_room_broadcast.sql`
- `supabase/schema.sql`

### 변경 내용

- 두 중복 SQL의 동일성을 read-only로 대조한 뒤 운영에 적용된 `20260719153000_decouple_room_broadcast.sql`을 canonical 최신 migration으로 유지한다.
- 운영에 미적용된 `20260719120000_separate_room_realtime_event.sql`을 제거한다.
- migration 계약 테스트의 승인 파일 목록을 5개 canonical migration의 시간순 목록으로 변경한다.
- 제거된 중복 migration 참조를 없애고 최신 `replace_room_document` 함수와 schema snapshot 비교가 canonical 파일을 기준으로 수행되도록 정리한다.

### 검증

```powershell
Get-FileHash supabase/migrations/20260719120000_separate_room_realtime_event.sql
Get-FileHash supabase/migrations/20260719153000_decouple_room_broadcast.sql
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts
git diff --check
```

### 커밋

```text
Task #134 Stage 1: canonical migration history 정리
```

## Stage 2 — 배포 문서와 workflow 검증 경계 정합화

### 산출물

신규:

- `mydocs/working/task_134_stage2.md`

수정:

- `docs/deployment.md`
- 필요 시 `.github/workflows/deploy-supabase.yml`
- 필요 시 `tests/integration/supabase/supabase-deploy-workflow.test.ts`
- 필요 시 `tests/deployment/deployment-docs.test.ts`

### 변경 내용

- `docs/deployment.md`의 신규 프로젝트·기존 배포·배포 후 확인 예시를 현재 5개 canonical migration에 맞춘다.
- migration list → dry-run → apply → final list 순서를 보존하고, 운영 DB 직접 변경·자동 repair·reset·`--include-all` 금지 경계를 문서와 계약 테스트에서 확인한다.
- workflow source 변경이 필요하지 않으면 파일은 수정하지 않고 기존 workflow 계약 테스트 결과로 충분함을 보고서에 기록한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-deploy-workflow.test.ts tests/deployment/deployment-docs.test.ts
rg -n -i "migration list|dry-run|db push|migration repair|db reset|include-all|20260719120000|20260719153000" docs/deployment.md .github/workflows/deploy-supabase.yml tests/integration/supabase tests/deployment
git diff --check
```

### 커밋

```text
Task #134 Stage 2: migration 배포 문서와 검증 경계 정합화
```

## Stage 3 — 로컬 Supabase migration 실행 검증

### 산출물

신규:

- `mydocs/working/task_134_stage3.md`

수정:

- Stage 3 검증 과정에서 소스 수정이 필요한 경우에만 승인된 파일

### 변경 내용

- project명 `ttscore-supabase-134`로 로컬 Supabase를 시작하고 canonical migration을 빈 DB에 적용한다.
- migration list와 `pnpm supabase:verify -- -p ttscore-supabase-134` 결과로 schema, RPC, Realtime 정책 계약을 확인한다.
- 기존 저장 데이터 보존 기준은 로컬 검증 데이터로 확인하고, 운영 데이터·연결 문자열·식별 가능한 값을 보고서에 남기지 않는다.
- 검증 후 같은 project명으로 stack을 종료하고 잔여 컨테이너·프로세스가 없는지 확인한다.

### 검증

```powershell
pnpm supabase:up -- -p ttscore-supabase-134
pnpm exec supabase migration list --local
pnpm supabase:verify -- -p ttscore-supabase-134
pnpm supabase:down -- -p ttscore-supabase-134
git status --short
git diff --check
```

로컬 Supabase가 실행되지 않거나 Docker 환경이 없으면 명령·오류를 보고서에 기록하고, 가능한 정적·단위 검증과 구분한다. 운영 DB에는 `migration repair` 또는 임의 SQL을 실행하지 않는다.

### 커밋

```text
Task #134 Stage 3: canonical migration 로컬 검증
```

## Stage 4 — 통합 품질 검증과 원격 workflow 확인

### 산출물

신규:

- `mydocs/working/task_134_stage4.md`

수정:

- `mydocs/report/task_134_report.md`

### 변경 내용

- 전체 테스트, Biome, TypeScript, production build와 `git diff --check`를 실행한다.
- Next.js 서버 검증이 필요한 경우 Issue #134의 계산 port `10134`만 사용하고, HTTP 응답과 종료 결과를 기록한다.
- GitHub Actions의 Supabase migration workflow에서 production migration list, dry-run, apply, final JSON list 순서와 local/remote version 일치를 확인한다.
- 모든 단계 보고서를 포함해 최종 보고서를 작성하고, PR 게시 전 local/task134를 clean 상태로 둔다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/**/*.test.ts
node_modules/.bin/biome.cmd check src tests scripts next.config.ts postcss.config.mjs
node_modules/.bin/tsc.CMD --noEmit
node_modules/.bin/next.cmd build
git diff --check
git status --short
```

원격 workflow 확인은 GitHub Actions run URL과 확인 시점을 기록한다. 실행하지 못한 외부 검증은 `검증 한계` 또는 `남은 리스크`에만 적고 성공한 것처럼 기록하지 않는다.

### 커밋

```text
Task #134 Stage 4 + 최종 보고서: migration history 정합성 검증 완료
```

## 검증

- 각 Stage의 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 검증 실패 상태에서는 단계 보고서와 커밋을 만들지 않고 원인을 회복한다.
- 문서 위치나 변경 범위가 수행계획서와 달라지면 구현계획서를 먼저 갱신하고 승인받는다.
- PR 게시 전 최신 `origin/main`을 `git fetch origin` 후 `git merge origin/main`으로 통합한다.

## 커밋

- Stage 1~3은 해당 소스 산출물과 `mydocs/working/task_134_stage{N}.md`를 한 커밋으로 묶는다.
- Stage 4는 최종 보고서를 포함해 마지막 단계 산출물과 한 커밋으로 묶는다.
- 모든 커밋은 `local/task134`에만 쌓고, 최초 게시 시 `publish/task134`로만 push한다.

## 단계 의존성

- Stage 2는 Stage 1의 canonical 파일과 계약 테스트가 확정된 뒤 진행한다.
- Stage 3은 Stage 2의 문서·workflow 검증이 통과한 뒤 진행한다.
- Stage 4는 Stage 3의 로컬 stack 종료와 migration 검증 결과가 정리된 뒤 진행한다.
- PR 생성은 모든 Stage 보고서, 최종 보고서, 통합 검증, `origin/main` merge와 clean 상태 확인 뒤 수행한다.

## 위험과 대응

- **원격 migration drift**: 예상 밖 remote version 또는 schema drift가 확인되면 workflow를 우회하지 않고 적용을 중단하며 결과를 보고한다.
- **로컬 Docker 자원 잔류**: 지정 project명으로 down을 실행하고 컨테이너·프로세스를 확인한다.
- **원격 검증 미실행**: 운영 자격·승인 경계가 없으면 로컬 검증과 원격 검증을 분리해 기록한다.
- **PR head 변경**: PR 생성 후 실제 충돌이 있을 때만 `origin/main` merge와 재검증을 수행하며, 단순한 main 전진만으로 head를 갱신하지 않는다.

## 승인 요청 사항

- 승인된 수행계획에 따른 4개 Stage와 산출물·검증 명령·커밋 메시지를 승인해 주십시오.
- Stage 1~2에서 canonical migration 제거·계약 테스트·배포 문서를 우선 변경하고, workflow source는 필요할 때만 최소 수정하는 범위를 승인해 주십시오.
- 운영 DB 직접 SQL·임의 repair 없이 로컬 및 승인된 GitHub Actions workflow로 migration 정합성을 확인하는 방향을 승인해 주십시오.

승인되면 Stage 1 구현과 검증을 진행한다.
