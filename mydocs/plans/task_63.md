# Task #63 수행계획서 — 운영 Supabase migration 체계 도입 및 배포 스키마 불일치 해결

GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)

## 목적

현재 로컬 Docker Compose에서만 전체 `supabase/schema.sql`을 재실행하고 호스팅 Supabase에는 수동 SQL 실행을 요구하는 구조를, 적용 이력과 순서를 추적할 수 있는 증분 migration 체계로 전환한다. 신규 DB는 저장소의 migration 이력만으로 재현하고, 이미 데이터가 있는 운영 DB는 실제 스키마를 먼저 대조한 뒤 이미 적용된 변경과 미적용 변경을 구분해 데이터 손실 없이 최신 계약에 맞춘다.

애플리케이션 배포와 DB migration의 호환 순서, 실패 중단 조건과 롤백 한계를 명문화하여 이후 스키마 변경이 앱 코드만 배포되거나 운영 SQL Editor에 누락되는 문제를 방지한다.

일회성 운영 baseline을 승인된 절차로 정합화한 뒤에는 GitHub Actions가 `main`의 migration 변경을 감지하여 production environment에서 순차 적용하도록 자동화한다. PR 검증과 운영 DB 쓰기를 분리하고 CI가 대상·이력·dry-run·pending 0건을 검증하여 작업자 PC에 의존하지 않게 한다.

## 배경

현재 저장소에는 `supabase/migrations/`과 Supabase CLI 프로젝트 설정이 없다. `docker-compose.yml`의 `migrate` 서비스는 로컬 기동 때 단일 `supabase/schema.sql`을 실행하지만, [README](../../README.md)의 호스팅 절차는 같은 파일을 SQL Editor에서 수동 실행하도록 안내한다. 따라서 Task #36의 접근 코드 테이블·RPC와 Task #42의 원자적 Realtime Broadcast RPC·정책처럼 병합 뒤 추가된 스키마 변경이 운영 프로젝트에 적용됐는지 저장소만으로 확인할 수 없다.

운영 DB에는 사용자 경기방 데이터가 존재할 수 있으므로 전체 스키마를 무조건 재실행하거나 migration 이력을 사실과 다르게 표시하지 않는다. Git 이력과 현재 스키마 계약을 바탕으로 과거 변경 단위를 복원하고, 운영 스키마의 실제 후조건을 읽기 전용으로 확인한 뒤 일치하는 항목만 적용 완료로 기록하며 나머지만 증분 적용한다.

## 범위

### 포함

- Supabase 공식 CLI와 migration 이력 디렉터리 도입 및 버전 고정
- Git 이력을 근거로 초기 스키마와 후속 Task #36·#42 변경을 순서 있는 migration으로 복원
- `supabase/schema.sql`, 로컬 Compose와 migration 파일의 진실 원천 및 동기화 책임 정리
- 빈 DB 전체 적용과 기존 구버전 DB의 순차 업그레이드 자동 검증
- 운영 Supabase의 테이블, 함수 시그니처, RLS, 권한, Realtime 정책과 migration 이력 읽기 전용 대조
- 이미 수동 적용된 migration의 baseline/repair 조건과 미적용 migration 배포 절차
- 애플리케이션·DB 배포 순서, 백업, 실패 중단, 롤백 및 검증 절차 문서화
- GitHub Actions의 PR migration 검증과 `main` production migration 배포 workflow
- GitHub production environment, 단일 동시 실행, 프로젝트 전용 DB URL secret 연동
- 운영 DB 변경 직전 별도 승인과 적용 후 핵심 RPC·RLS·Realtime 확인

### 제외

- 운영 데이터 삭제, DB reset 또는 Supabase 프로젝트 교체
- JSONB 경기방 문서의 일괄 데이터 migration
- 애플리케이션 데이터 모델과 사용자 기능 재설계
- Studio, Storage, Functions, Analytics 등 현재 사용하지 않는 Supabase 서비스 도입
- Vercel production 배포를 GitHub Actions로 이전하는 전면적 앱 배포 파이프라인 변경
- 작업지시자 승인 없는 운영 DB 쓰기와 migration 이력 변경

## 설계 방향

- `supabase/migrations/`를 운영 DB 변경 이력의 진실 원천으로 삼고 파일명 순서, 적용 상태와 변경 이유를 Git에서 추적한다.
- 과거 단일 스키마를 그대로 한 번에 baseline 처리하지 않고, Git 이력에서 실제 도입 순서를 복원해 초기 DB와 기존 운영 DB 모두 같은 단계 계약을 검증할 수 있게 한다.
- 운영 baseline은 migration 파일 존재만으로 판단하지 않는다. 각 migration이 기대하는 테이블, 함수 인자, 정책과 권한의 실제 후조건이 일치할 때만 적용 완료로 기록한다.
- 미적용 변경은 데이터 보존형 DDL과 호환 가능한 RPC 교체를 우선하며, 앱과 DB 중 어느 쪽을 먼저 배포해도 되는지 migration별로 명시한다. 파괴적 변경은 이번 task에 포함하지 않는다.
- 로컬 검증은 빈 DB 전체 적용과 대표 구버전 상태 업그레이드를 분리한다. 동일 migration을 다시 배포했을 때 미적용 항목이 없고 스키마 계약이 유지되는지도 확인한다.
- `supabase/schema.sql`의 유지 여부와 생성 방식을 구현계획서에서 확정한다. 유지한다면 사람이 별도로 편집하는 두 번째 진실 원천이 되지 않도록 migration과의 동기화 검증을 둔다.
- 운영 자격 증명과 Secret Key는 저장소나 로그에 남기지 않는다. 운영 스키마 진단은 읽기 전용으로 시작하고, 백업·diff·적용 명령을 보고한 뒤 별도 승인을 받아 쓰기를 수행한다.
- PR workflow는 production secret을 받지 않고 migration 구조·동등성만 검증한다. `main` workflow만 GitHub `production` environment의 프로젝트 전용 `SUPABASE_DB_URL` secret을 사용하며 단일 concurrency로 직렬화한다.
- 최초 baseline repair는 실제 운영 schema 판단이 필요하므로 자동화하지 않는다. Stage 4에서 baseline을 정합화한 뒤 production workflow를 검증하고, 이후 pending migration만 CI가 적용한다.
- production workflow는 `migration list`, `db push --dry-run`, `db push`, 최종 `migration list`를 순서대로 실행하고 `--include-all`, `db reset`, 자동 `migration repair`를 사용하지 않는다.
- repository variable `SUPABASE_MIGRATIONS_ENABLED`의 기본값은 `false`로 두고 Stage 4 baseline 완료 뒤에만 `true`로 전환한다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/deployment.md` | 공식 운영·배포 문서 | 유지보수자·기여자 | `docs/` | `mydocs/manual/` | TTScore 운영 DB migration과 앱 배포 순서는 제품 저장소의 장기 공식 계약이며 에이전트 운영 규칙이 아니다. 기존 공식 문서 루트 `docs/`를 사용한다. |
| `README.md` | 공식 시작 안내 | 사용자·기여자 | 저장소 루트 | `docs/deployment.md`만 사용 | 기존 호스팅 Supabase 수동 설정 안내를 짧은 진입점으로 유지하고 상세 절차는 공식 배포 문서로 연결한다. |
| `mydocs/tech/task_63_supabase_migration.md` | 기술 조사 | 내부 작업자 | `mydocs/tech/` | `docs/deployment.md` | 운영 스키마 대조 결과, 과거 migration 복원 근거와 후보 비교는 장기 사용자 문서가 아닌 task별 판단 근거다. 민감값은 기록하지 않는다. |

## 예상 변경 파일

신규:

- `supabase/config.toml`
- `supabase/migrations/{timestamp}_{description}.sql`
- `docs/deployment.md`
- `mydocs/tech/task_63_supabase_migration.md`
- migration 적용·스키마 동등성 검증에 필요한 최소 테스트 또는 스크립트
- `.github/workflows/deploy-supabase.yml`
- production migration workflow 회귀 테스트

수정:

- `package.json`
- `pnpm-lock.yaml`
- `docker-compose.yml`
- `supabase/schema.sql`
- `README.md`
- `tests/supabase-schema.test.ts`
- 필요 시 기존 로컬 Supabase 검증 스크립트

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_63.md`
- `mydocs/plans/task_63_impl.md`
- `mydocs/working/task_63_stage{N}.md`
- `mydocs/report/task_63_report.md`

## 잠정 단계

- **Stage 1 — 현재 계약과 과거 migration 이력 복원**
  - Supabase 공식 migration 동작, 현재 스키마와 Git 변경 이력을 조사하고 초기·후속 migration 경계를 확정한다.
  - 운영 DB는 쓰지 않고 진단에 필요한 후조건 체크와 baseline 판단 기준을 만든다.
- **Stage 2 — 저장소 migration 체계와 로컬 적용 경로 구현**
  - CLI 설정, 순서 있는 migration 파일과 로컬 적용 경로를 도입하고 단일 스키마 파일의 책임을 정리한다.
  - 빈 DB와 기존 단계별 DB가 같은 최종 스키마에 도달하도록 자동 검증을 추가한다.
- **Stage 3 — 배포 안전성 및 통합 검증**
  - 반복 적용, RPC·RLS·Realtime, 애플리케이션 전체 검증을 수행한다.
  - 배포 순서, 백업, baseline/repair, 중단·롤백 조건을 공식 문서와 README에 반영한다.
- **Stage 3.1 — GitHub Actions production migration 자동화**
  - PR 검증과 production 적용을 분리하고 `main` migration 변경만 직렬 배포하는 workflow를 추가한다.
  - 인증된 Supabase CLI와 `gh`로 GitHub production environment·프로젝트 전용 DB URL secret을 연동하고 비밀값 비노출을 검증한다.
- **Stage 4 — 운영 DB 대조와 승인된 migration 적용**
  - 운영 migration 이력과 실제 스키마를 읽기 전용으로 대조하고 데이터 보존 계획과 적용 diff를 보고한다.
  - 별도 승인을 받은 경우에만 baseline 기록과 미적용 migration을 반영하고 주요 사용자 흐름을 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - Git 이력의 스키마 변경과 작성한 migration 경계 교차 검토
  - 현재 스키마의 테이블·함수·정책·권한 후조건 목록 검증
  - 운영 진단 명령이 쓰기 없이 동작하는지 확인
- Stage 2
  - 빈 로컬 DB에 전체 migration 순차 적용
  - Task #32, #36, #42 대표 상태에서 최신 상태까지 업그레이드
  - migration 적용 뒤 `tests/supabase-schema.test.ts` 및 스키마 동등성 검증
- Stage 3
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `pnpm supabase:up`
  - `pnpm supabase:verify`
  - 동일 migration 배포 재실행 시 미적용 변경 없음 확인
  - 검증 후 `pnpm supabase:down`과 로컬 서비스 종료 확인
- Stage 3.1
  - PR event에서 production job이 실행되지 않고 migration 테스트만 수행되는지 확인
  - `main`·migration path·production environment·단일 concurrency·최소 권한 검증
  - workflow가 고정 CLI로 list → dry-run → push → list 순서를 지키고 금지 옵션을 포함하지 않는지 확인
  - GitHub environment의 secret 이름, repository 활성화 variable과 workflow의 `main` ref guard를 값 비노출 상태로 확인
- Stage 4
  - 운영 DB schema diff와 migration 목록을 민감값 없이 검토
  - 백업 또는 복구 가능 상태 확인
  - 승인된 미적용 migration만 반영하고 적용 이력 재조회
  - 방 생성·조회·수정, revision CAS, 요청 제한, RLS와 private Realtime 확인

### 통합 검증

- 빈 DB와 기존 구버전 DB가 migration 이력만으로 동일한 최신 스키마 계약에 도달한다.
- 운영 DB의 기존 경기방 데이터 행 수와 핵심 JSONB가 migration 전후 보존된다.
- 반복 배포가 이미 적용된 migration을 다시 실행하지 않는다.
- 앱과 DB의 배포 순서 및 지원 가능한 롤백 버전이 공식 문서와 일치한다.
- `pnpm verify`가 통과한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **운영 스키마 드리프트**: SQL Editor에서 일부 변경만 적용됐을 수 있다. migration 이력만 믿지 않고 객체별 후조건을 대조하며 불일치는 자동 repair하지 않는다.
- **잘못된 baseline 표시**: 미적용 DDL을 적용 완료로 기록하면 이후에도 누락이 숨는다. 실제 스키마가 정확히 일치하는 migration만 baseline 처리한다.
- **기존 데이터 손상**: 운영 DB reset, 테이블 재생성, 일괄 JSONB 변환을 금지하고 적용 전 백업·행 수·대표 데이터 검증을 둔다.
- **앱·DB 비호환 배포**: additive/호환 migration을 먼저 적용한 뒤 앱을 배포하고, 구버전 앱이 읽지 못하는 변경은 별도 승인과 롤백 조건을 요구한다.
- **Realtime 관리 스키마 의존**: `realtime.messages` 정책과 함수가 Supabase 호스팅 버전에 의존한다. 공식 문서와 운영 객체를 확인하고 로컬 이미지 계약만으로 가정하지 않는다.
- **운영 접근 권한 부재**: 자격 증명이 없으면 Stage 4의 실제 대조·적용은 완료할 수 없다. 이 경우 저장소 체계와 재현 검증을 완료하고 필요한 최소 접근 방식과 승인 지점을 명확히 보고한다.

## 승인 요청 사항

- `supabase/migrations/`를 운영 스키마 변경의 진실 원천으로 도입하고 과거 Task #32·#36·#42 변경 순서를 복원하는 방향
- 공식 운영 문서를 `docs/deployment.md`에 두고 README의 수동 SQL 절차를 migration 진입 안내로 교체하는 문서 위치
- 운영 DB는 읽기 전용 대조부터 수행하며, baseline 기록이나 migration 적용은 diff·백업 계획 보고 뒤 별도 승인을 받는 안전 경계
- 운영 데이터 삭제, DB reset, 프로젝트 교체와 JSONB 일괄 변환을 제외하는 범위

승인되면 `task_63_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
