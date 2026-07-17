# Task #63 구현계획서 — 운영 Supabase migration 체계 도입 및 배포 스키마 불일치 해결

수행계획서: [`task_63.md`](task_63.md)
GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 스키마 이력과 운영 대조 기준 확정 | `mydocs/tech/task_63_supabase_migration.md`, migration 경계 명세 | Git 이력·공식 문서·현재 SQL 계약 교차 검토 |
| 2 | migration 진실 원천과 로컬 검증 구현 | `supabase/config.toml`, `supabase/migrations/*.sql`, migration 테스트·스크립트 | 빈 DB·Task #32/#36/#42 상태 업그레이드와 재실행 검증 |
| 3 | 안전한 배포 절차 문서화와 통합 검증 | `docs/deployment.md`, `README.md`, 패키지 명령 | 전체 자동 검증·로컬 Supabase·보안 체크 |
| 3.1 | GitHub Actions production migration 자동화 | `.github/workflows/deploy-supabase.yml`, GitHub `production` environment | event·권한·concurrency·list/dry-run/push 순서와 secret 비노출 검증 |
| 4 | 운영 DB 대조와 승인된 migration 적용 | 운영 대조 기록, 적용 결과, `mydocs/working/task_63_stage4.md` | migration list·schema diff·데이터 보존·RPC/RLS/Realtime 확인 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 운영 Supabase migration 조사 | `mydocs/tech/` | `mydocs/tech/task_63_supabase_migration.md` | OK | task별 과거 이력 복원 근거와 운영 대조 기준을 기록하되 민감값은 제외한다. |
| 운영·배포 절차 | `docs/` | `docs/deployment.md` | OK | TTScore 유지보수자가 장기 사용하는 공식 제품 운영 문서다. |
| 호스팅 설정 진입 안내 | 저장소 루트 | `README.md` | OK | 상세 절차를 중복하지 않고 공식 배포 문서로 연결한다. |

## 공통 안전 원칙

- Supabase CLI는 `devDependencies`에 정확한 버전으로 고정하고 `pnpm exec supabase` 또는 패키지 스크립트로만 실행한다.
- `SUPABASE_ACCESS_TOKEN`, DB 비밀번호, Secret Key, 연결 문자열과 운영 schema dump는 Git에 추가하지 않고 명령 출력에도 노출하지 않는다.
- 프로젝트 link가 만드는 `supabase/.temp/`는 Git에서 제외하고 운영 project ref를 소스에 하드코딩하지 않는다.
- 운영 DB에서는 `db reset`, 데이터 삭제, 전체 스키마 무조건 재실행을 금지한다.
- `migration repair`는 SQL을 적용하거나 되돌리지 않고 이력만 변경하므로, 해당 migration의 모든 후조건이 실제 DB와 일치할 때만 별도 승인 후 실행한다.
- 운영 쓰기 전 `migration list`, schema-only 대조, 데이터 보존 기준, dry-run 결과와 정확한 대상 프로젝트를 보고한다.
- 적용은 한 작업자만 수행하며 실패 시 추가 SQL을 임의 실행하지 않고 transaction 결과와 migration 이력을 다시 확인한다.
- PR workflow에는 production secret을 전달하지 않는다. production workflow는 GitHub `production` environment에서만 실행하고 repository contents read 외 권한을 부여하지 않는다.
- 개인 Supabase Access Token은 GitHub에 저장하지 않는다. production workflow는 프로젝트 하나에만 유효한 percent-encoded `SUPABASE_DB_URL`을 environment secret으로 사용한다.
- 최초 운영 baseline이 정합화되기 전에는 workflow가 자동 repair하지 않는다. Stage 4의 승인된 baseline 이후 `main` push가 pending migration만 적용한다.

## Stage 1 — 스키마 이력과 운영 대조 기준 확정

### 산출물

신규:

- `mydocs/tech/task_63_supabase_migration.md`

수정:

- 없음

### 변경 내용

- Supabase 공식 Database Migrations 문서와 CLI의 `migration list`, `db pull`, `migration repair`, `db push` 동작·옵션을 현재 고정 대상 버전에서 확인한다.
- `supabase/schema.sql`의 Git 이력을 다음 논리 경계로 복원하되 실제 커밋별 SQL diff를 근거로 최종 분할을 확정한다.
  - 초기 room 저장, revision CAS와 rate limit
  - Task #36 접근 코드 테이블과 원자적 방 생성
  - Task #42 DB-origin private Broadcast, 확장 CAS RPC와 수신 정책
- 각 migration에 대해 테이블·제약·함수 인자/소유권/실행 권한·RLS·Realtime 정책의 기대 후조건을 표로 만든다.
- 신규 DB, Task #32 상태, Task #36 상태, 최신 Task #42 상태별 시작점과 적용해야 할 migration을 명시한다.
- 운영 대조에 사용할 읽기 전용 명령과 결과 기록 형식을 정의한다. 운영 URL, project ref, token, 비밀번호, 사용자 데이터 본문은 기록 대상에서 제외한다.
- `supabase/schema.sql`은 로컬 Compose용 최신 스키마 스냅샷으로 유지하되 migration 파일이 진실 원천이 되도록 동등성 검증하는 방안과, 파일 제거·Compose 전환 방안을 비교해 Stage 2 방식을 확정한다.

### 검증

```bash
git log --follow --format="%H %cI %s" -- supabase/schema.sql
git diff 7be2c313^ 7be2c313 -- supabase/schema.sql
git diff 5b5fdad3^ 5b5fdad3 -- supabase/schema.sql
git diff 81ed3776^ 81ed3776 -- supabase/schema.sql
git diff 2af5a196^ 2af5a196 -- supabase/schema.sql
node --env-file-if-exists=.env --test tests/supabase-schema.test.ts
git diff --check
```

검토 항목:

- 공식 문서가 원격 SQL Editor 직접 변경을 금지하고 `supabase_migrations.schema_migrations`를 적용 이력으로 사용한다는 현재 계약과 일치한다.
- 각 migration의 적용 완료 판단이 단순 파일명이나 이력 행이 아니라 실제 후조건 전체를 확인한다.
- `migration repair --status applied`와 `--status reverted`가 스키마 SQL을 실행하지 않는다는 한계를 명시한다.

### 커밋

```text
Task #63 Stage 1: Supabase migration 이력과 운영 대조 기준 확정
```

## Stage 2 — migration 진실 원천과 로컬 검증 구현

### 산출물

신규:

- `supabase/config.toml`
- `supabase/migrations/{timestamp}_create_room_storage.sql`
- `supabase/migrations/{timestamp}_add_room_access_codes.sql`
- `supabase/migrations/{timestamp}_add_atomic_room_broadcast.sql`
- `tests/supabase-migrations.test.ts`
- 필요 시 `scripts/verify-supabase-migrations.mjs`

수정:

- `package.json`
- `pnpm-lock.yaml`
- `.gitignore`
- `docker-compose.yml`
- `supabase/schema.sql`
- `tests/supabase-schema.test.ts`
- 필요 시 `scripts/verify-local-supabase.mjs`

### 변경 내용

- Supabase CLI를 개발 의존성으로 정확한 버전에 고정하고 로컬 검증용 명령만 패키지 스크립트로 노출한다. 운영 `db push`는 대상·dry-run 확인 없이 단축 실행되지 않도록 공식 배포 문서의 명시적 절차로 둔다.
- Git 커밋 시각과 실제 SQL diff를 근거로 세 migration 파일을 시간순으로 작성한다. migration 파일은 이미 적용된 운영 객체를 숨기기 위한 포괄적 `if exists` 처리보다 각 단계의 명시적 전제와 후조건을 우선한다.
- Task #36 migration은 기존 `rooms` 데이터를 변경하지 않고 접근 코드 테이블과 함수·권한을 추가한다. 기존 방에 접근 코드를 추정 생성하거나 JSONB를 변환하지 않는다.
- Task #42 migration은 구형 RPC 시그니처와 권한을 명시적으로 정리하고 최신 5인자 RPC, private Broadcast 정책과 service-role 실행 경계를 만든다.
- `security definer` 함수의 `search_path`, public/anon/authenticated 권한 회수, service_role 최소 실행 권한과 모든 애플리케이션 테이블의 RLS를 정적·통합 테스트한다.
- `supabase/schema.sql`은 migration 결과에서 검증되는 최신 스냅샷으로 유지하거나, Stage 1에서 더 안전하다고 확정한 경우 Compose 적용 경로를 migration 순차 실행으로 전환한다. 두 독립 진실 원천은 허용하지 않는다.
- 빈 DB 전체 적용, Task #32 상태에서 #36·#42 적용, Task #36 상태에서 #42 적용을 격리 DB로 검증한다. 각 경로의 최종 스키마와 핵심 권한은 동일해야 한다.
- 같은 DB에 적용 명령을 다시 실행했을 때 적용할 migration이 없고 데이터가 유지되는지 확인한다.

### 검증

```bash
pnpm install --frozen-lockfile
pnpm exec supabase --version
node --env-file-if-exists=.env --test tests/supabase-schema.test.ts tests/supabase-migrations.test.ts
pnpm lint
git diff --check
```

격리 DB 시나리오:

```text
1. 빈 DB -> 전체 migration -> 최신 후조건 검사
2. Task #32 SQL 상태 -> 후속 migration -> 최신 후조건 검사
3. Task #36 SQL 상태 -> Task #42 migration -> 최신 후조건 검사
4. 최신 상태 -> migration 적용 재실행 -> pending 0건 및 데이터 불변 검사
```

로컬 DB를 시작한 경우 성공·실패와 무관하게 해당 Compose 프로젝트를 종료하고, 다른 worktree의 컨테이너와 볼륨은 변경하지 않는다.

### 커밋

```text
Task #63 Stage 2: Supabase 증분 migration과 로컬 검증 도입
```

## Stage 3 — 안전한 배포 절차 문서화와 통합 검증

### 산출물

신규:

- `docs/deployment.md`

수정:

- `README.md`
- `package.json`
- 필요 시 Stage 2의 테스트·검증 스크립트

### 변경 내용

- 공식 배포 문서에 다음 운영 순서를 작성한다.
  1. CLI 버전과 Git commit 확인
  2. 운영 프로젝트 link 및 `migration list`
  3. schema-only 대조와 migration별 후조건 판정
  4. 백업·복구 가능 상태 및 데이터 보존 기준 확인
  5. 이미 수동 적용된 항목만 승인된 `migration repair --status applied`로 정합화
  6. `db push --dry-run` 결과 검토
  7. additive/호환 DB migration 적용 후 앱 배포
  8. 적용 이력, 데이터 보존, RPC·RLS·Realtime 확인
- 원격 SQL Editor와 Table Editor에서 직접 스키마를 변경하지 않고 모든 후속 변경을 migration 파일로 제출하는 규칙을 명시한다.
- 앱 롤백은 DB migration을 자동 되돌리는 행위가 아니며, 이전 앱이 최신 DB 계약을 읽을 수 있을 때만 가능하다고 명시한다.
- access token, 비밀번호와 link 임시 파일의 저장·로그 금지, 최소 권한, 단일 작업자 배포와 실패 시 중단 규칙을 포함한다.
- README의 “SQL Editor에서 `schema.sql` 실행” 안내를 제거하고 신규 프로젝트와 기존 프로젝트의 migration 진입점을 구분해 `docs/deployment.md`로 연결한다.
- 전체 자동 검증과 실제 로컬 Supabase RPC·RLS·Realtime 검증을 수행하고 서비스가 종료됐는지 확인한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm verify
pnpm audit --prod
git diff --check
```

추가 확인:

- `docker compose ps -a`에 이번 Stage가 시작한 TTScore 컨테이너가 남지 않는다.
- `.env*`, `supabase/.temp/`, 토큰·비밀번호·연결 문자열이 Git 변경에 포함되지 않는다.
- 문서의 모든 운영 쓰기 명령 앞에 대상·diff·백업·승인 확인 단계가 있다.

### 커밋

```text
Task #63 Stage 3: Supabase migration 배포 절차와 통합 검증 확정
```

## Stage 3.1 — GitHub Actions production migration 자동화

### 산출물

신규:

- `.github/workflows/deploy-supabase.yml`
- `tests/supabase-deploy-workflow.test.ts`
- `mydocs/working/task_63_stage3_1.md`

수정:

- `docs/deployment.md`
- `README.md`
- `mydocs/plans/task_63.md`
- `mydocs/plans/task_63_impl.md`

외부 설정:

- GitHub Actions `production` environment
- environment secret `SUPABASE_DB_URL`
- repository variable `SUPABASE_MIGRATIONS_ENABLED=false`
- workflow의 `refs/heads/main` 실행 guard

### 변경 내용

- production workflow는 `push`의 `main`과 `supabase/migrations/**`, CLI 고정 파일, workflow 자체 변경에만 반응하고 수동 복구 검증을 위한 `workflow_dispatch`도 제공한다.
- job에 `environment: production`, `permissions: contents: read`, 고정 concurrency group과 `cancel-in-progress: false`를 적용한다.
- checkout, pnpm 11.7.0, Node 24, frozen install 뒤 migration·schema·workflow 회귀 테스트를 먼저 실행한다.
- environment secret의 project 전용 DB URL을 shell에서 인용하여 사용하고 값 자체는 출력하지 않는다. 개인 Supabase Access Token과 account-wide 관리 권한은 GitHub에 저장하지 않는다.
- `migration list --db-url`, `db push --db-url --dry-run`, `db push --db-url`, 최종 `migration list --db-url`을 순서대로 실행한다.
- 최초 baseline 판단이 필요한 현재 세 migration에는 자동 `migration repair`를 넣지 않는다. Stage 4가 운영 schema를 대조하고 승인된 baseline을 정합화한 뒤 workflow 적용을 검증한다.
- workflow와 문서는 `--include-all`, `db reset`, remote SQL Editor 변경과 secret 값 출력을 금지한다.
- `gh`로 production environment를 만들고 repository 활성화 variable을 `false`로 설정한다. 현재 private 저장소 요금제에서 environment protection rule과 deployment branch policy를 지원하지 않으므로 workflow가 `refs/heads/main`을 직접 검사한다. 작업지시자가 GitHub UI에서 `SUPABASE_DB_URL` secret을 등록하고 Stage 4 baseline을 완료하기 전에는 workflow가 production job을 실행하지 않는다.
- Vercel production 배포는 현재 Git 연동을 유지한다. DB·앱 병렬 배포 위험은 expand-contract migration 규칙으로 제한하며, Vercel workflow 이전은 별도 task로 분리한다.

### 검증

```bash
node --env-file-if-exists=.env --test \
  tests/supabase-deploy-workflow.test.ts \
  tests/deployment-docs.test.ts \
  tests/supabase-migrations.test.ts \
  tests/supabase-schema.test.ts
pnpm lint
git diff --check
gh api repos/kdm1jkm/ttscore/environments/production
gh secret list --repo kdm1jkm/ttscore --env production
gh variable list --repo kdm1jkm/ttscore
```

원격 확인은 secret 값이 아니라 이름, environment와 branch policy만 출력한다. workflow의 실제 production `db push`는 Stage 4 baseline 완료 전 실행하지 않는다.

### 커밋

```text
Task #63 [Stage 3.1]: Supabase production migration CI 연동
```

## Stage 4 — 운영 DB 대조와 승인된 migration 적용

### 산출물

- `mydocs/working/task_63_stage4.md`
- 운영 대조·적용 결과 중 비민감 요약
- 필요 시 발견된 실제 drift를 해소하는 추가 migration 파일과 검증

### 변경 내용

- 작업지시자가 제공하거나 승인한 인증 방식으로 정확한 운영 Supabase 프로젝트를 link한다. project ref, 토큰, DB 비밀번호와 연결 문자열은 문서·Git·채팅 출력에 남기지 않는다.
- 먼저 `migration list`와 schema-only 정보를 읽어 로컬 migration 이력, 원격 이력과 실제 후조건을 대조한다.
- 예상과 다른 객체·권한·정책이 하나라도 있으면 자동 repair나 push를 중단하고 실제 diff와 대응 migration 계획을 보고해 승인을 다시 받는다.
- 실제 스키마와 일치하지만 이력만 없는 migration은 대상 timestamp와 확인한 후조건을 보고한 뒤 승인된 항목만 `migration repair --status applied`로 기록한다.
- 남은 migration의 dry-run SQL, 잠금·호환성, 데이터 보존 기준과 백업 상태를 보고하고 별도 적용 승인을 받는다.
- 승인 후에만 한 작업자가 `db push`를 실행한다. 적용 직후 migration 목록, 애플리케이션 테이블 행 수·대표 JSONB 버전, 함수·권한·RLS·Realtime 정책을 다시 확인한다.
- 배포 앱에서 방 생성·조회·수정, revision CAS, 요청 제한과 private Realtime을 합성 데이터로 검증하고 생성한 데이터만 정리한다.

### 검증

운영 쓰기 전 읽기 전용 확인:

```bash
pnpm exec supabase migration list
pnpm exec supabase db push --dry-run
```

실제 적용 명령은 대상 migration, dry-run, 백업·복구 상태와 별도 승인을 보고한 뒤 실행한다. 적용 후에는 다음을 확인한다.

```text
- local/remote migration 목록 일치
- pending migration 0건
- 기존 rooms 행 수와 대표 data.schemaVersion 보존
- 최신 RPC 시그니처와 service_role 전용 실행 권한
- 모든 애플리케이션 테이블 RLS 활성화
- authenticated private Broadcast select-only 정책
- 배포 앱 핵심 사용자 흐름 정상
```

### 커밋

운영 상태 대조만으로 소스 변경이 없으면 Stage 4 보고서를 별도 커밋한다. 추가 migration이 필요하면 해당 migration·검증·보고서를 함께 묶는다.

```text
Task #63 Stage 4: 운영 Supabase migration 정합화와 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.
- 운영 DB 쓰기는 Stage 4 진입 승인과 별도로 정확한 diff·명령·백업 상태에 대한 승인을 받은 뒤 수행한다.
- 운영 접근 권한이 없으면 Stage 4를 성공으로 간주하지 않고 필요한 최소 접근 방식과 남은 검증을 보고한다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_63_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #63 Stage {N}: {핵심 내용 요약}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 migration 경계·후조건과 스냅샷 책임 확정 후 진행한다.
- Stage 3은 Stage 2의 빈 DB·구버전 업그레이드·재실행 검증과 보고서 승인 후 진행한다.
- Stage 3.1은 Stage 3의 저장소 체계와 공식 배포 절차가 확정된 뒤 진행한다.
- Stage 4는 Stage 3.1의 production environment·workflow 연동과 회귀 검증이 완료되고 작업지시자가 운영 대조 진입을 승인한 뒤 진행한다.
- Stage 4의 `migration repair`와 `db push`는 각각 실제 대조 결과에 대한 추가 승인을 요구한다.

## 위험과 대응

- **운영 스키마와 이력 불일치**: `migration list`만으로 repair하지 않고 migration별 실제 후조건을 모두 대조한다.
- **민감정보 노출**: 환경 변수와 Supabase link 임시 경로만 사용하며 명령·보고서·Git diff에 값을 출력하지 않는다.
- **migration 재구성 오류**: Git의 각 schema 변경 diff와 기존 Task 보고서를 교차 검토하고 세 대표 시작점 업그레이드를 실제 DB에서 검증한다.
- **중복 진실 원천**: migration을 canonical로 고정하고 `schema.sql`을 유지할 경우 자동 동등성 검증 없이는 변경을 허용하지 않는다.
- **권한 완화**: 모든 함수의 public/anon/authenticated 권한 회수, service_role grant, 테이블 RLS와 Realtime select-only 정책을 명시적으로 검사한다.
- **운영 잠금·중단**: additive DDL을 우선하고 dry-run·백업·단일 작업자 적용을 거치며 예상 밖 diff나 오류가 발생하면 추가 쓰기를 중단한다.
- **롤백 오해**: migration SQL을 자동 역실행하지 않고 이전 앱의 최신 DB 호환성을 확인한 앱 롤백만 허용한다.

## 승인 요청 사항

- 4개 Stage의 분할, 산출물과 단계별 커밋 메시지
- 과거 스키마를 초기 저장·Task #36·Task #42의 세 migration 경계로 복원하는 계획
- migration을 진실 원천으로 삼고 `schema.sql`은 자동 동등성 검증이 가능한 스냅샷으로만 유지하거나 Stage 1 결과에 따라 Compose 경로를 전환하는 계획
- CLI를 정확한 개발 의존성 버전으로 고정하고 운영 push 단축 명령을 두지 않는 안전 설계
- Stage 4에서 읽기 전용 대조 후 `migration repair`와 `db push` 각각에 추가 승인을 요구하는 운영 변경 경계
- GitHub production environment에 프로젝트 전용 DB URL을 값 비노출로 연동하고 `main` migration 변경을 직렬 배포하는 Stage 3.1 보정
