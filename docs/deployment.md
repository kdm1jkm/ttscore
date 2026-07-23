# TTScore 배포와 Supabase migration

이 문서는 TTScore 애플리케이션과 호스팅 Supabase Database를 배포하는 운영 절차다. 운영 schema 변경의 진실 원천은 [`supabase/migrations/`](../supabase/migrations/)이며, 원격 SQL Editor나 Table Editor에서 schema를 직접 변경하지 않는다.

## 기본 원칙

- migration 파일과 Supabase의 `supabase_migrations.schema_migrations` 적용 이력을 함께 관리한다.
- 한 번에 한 작업자만 하나의 운영 프로젝트에 migration을 적용한다.
- 대상 프로젝트, Git commit, CLI 버전, 백업·복구 가능 상태, migration 목록과 dry-run을 확인한 뒤 적용한다.
- `migration repair`는 이력만 변경한다. SQL을 실행하거나 되돌리지 않으므로 실제 schema가 해당 migration의 전체 결과와 일치할 때만 사용한다.
- 운영 DB에서 `db reset`을 실행하거나 기존 테이블·데이터를 초기화하지 않는다.
- migration 실패나 예상하지 못한 drift가 발견되면 추가 SQL을 임의 실행하지 않고 중단한다.
- DB migration을 자동 역실행하지 않는다. 롤백은 최신 DB 계약과 호환되는 이전 앱 버전으로만 수행한다.

## 로컬 개발과 최종 확인

README에는 아래 실행 경로의 요약만 두고, 로컬 Supabase의 환경값·포트·데이터 수명과
빌드 기반 최종 확인의 종료 경계는 이 문서를 따른다. 로컬에서 생성되는 비밀값은
Git에서 제외되는 `.env.local`에만 둔다.

### 개발 서버와 로컬 Supabase

Docker Desktop을 실행한 뒤 worktree별로 로컬 환경값과 Supabase 스택을 준비한다.

```bash
pnpm env:local
pnpm supabase:up -- -p ttscore-supabase-1
pnpm supabase:verify
pnpm dev
```

로컬 Supabase를 내릴 때는 기동할 때와 같은 Compose project명을 사용한다.

```bash
pnpm supabase:down -- -p ttscore-supabase-1
```

project명은 `ttscore-supabase-{N}` 형식이며 `{N}`은 0보다 큰 정수다. worktree마다
서로 다른 번호를 선택하고 `up`과 `down`에 항상 같은 값을 전달한다. 각 worktree는
자체 `.env.local`을 생성한다. Supabase API와 DB port는 기본 후보 `8000`, `54322`부터
Windows 예약 범위와 이미 사용 중인 port를 건너뛰어 선택되며 `127.0.0.1`에만
노출된다. 선택 결과는 생성 로그와 `.env.local`의
`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_API_PORT`, `SUPABASE_DB_PORT`에서 확인한다.

로컬 DB는 Docker `tmpfs`를 사용한다. `pnpm supabase:down`으로 컨테이너를 제거하면
로컬 경기 데이터도 폐기되며, 다음 `up`은 역할, Realtime과 애플리케이션 schema를
빈 DB에 다시 초기화한다. named 또는 anonymous DB volume은 생성하지 않는다.

기존 `.env.local`이 있으면 `pnpm env:local`은 덮어쓰지 않고 종료한다.
`pnpm env:local -- --force`는 기존 local 비밀번호·key·port를 새로 생성하므로, 실행
중인 project를 먼저 같은 project명으로 내린 뒤 사용한다.

### 빌드 기반 로컬 최종 확인

개발 서버가 아닌 production build와 `start` 서버를 로컬 Supabase와 함께 확인할 때는
다음 명령을 사용한다.

```bash
pnpm local:final
pnpm local:final -- {task번호}
```

명시한 task 번호를 먼저 사용하고, 인자가 없으면 `local/task{번호}` 다음
`publish/task{번호}` branch 순서로 번호를 추론한다. 둘 다 아니면 오류로 종료한다.
이 명령은 `pnpm build`, `.env.local` 강제 재생성, Supabase `docker compose up -d`,
host의 production `pnpm start` 순서로 실행한다. 앱 port는 `10000 + N`, Compose
project는 `ttscore-local-final-{task번호}`로 결정한다. Docker에는 앱을 넣지 않고
Supabase service만 실행하며 앱은 host에서 실행한다.

host `start`가 정상 종료되거나 `Ctrl-C`·실패로 종료되면 같은 Compose project에
`down --remove-orphans`를 실행해 컨테이너와 네트워크를 정리한다. 이 flow에서는
`.env.local`의 local 비밀번호·key·port도 새로 생성되므로 보존해야 하는 환경파일은
실행 전에 별도로 복사한다.

### 타스크별 Next.js 검증 port

타스크의 Next.js 개발·운영 서버를 검증할 때는 GitHub Issue 번호를 `N`이라 하고
HTTP port를 `10000 + N`으로 계산한다.

```bash
pnpm dev -p {포트}
pnpm start -p {포트}
```

계산한 port가 이미 사용 중이면 임의의 다른 port로 바꾸지 않는다. 점유 프로세스를
확인해 충돌을 해결하거나 검증을 중단하고, 기록에는 task 번호·계산 port·서버 종류와
종료 결과를 남긴다. 이 규칙은 Next.js HTTP 서버에만 적용하며 Supabase API·DB port
자동 선택과는 별개다.

## 자격 증명과 로컬 상태

Supabase Access Token, DB 비밀번호, Secret Key와 전체 연결 문자열은 Git, 문서, 이슈, PR과 명령 출력에 남기지 않는다.

- 최초 baseline을 수행하는 로컬 작업자는 `pnpm exec supabase login`으로 인증한다.
- GitHub Actions에는 계정 범위 Supabase Access Token을 저장하지 않는다. `ttscore` 프로젝트에만 유효한 percent-encoded PostgreSQL 연결 URL을 `production` environment의 `SUPABASE_DB_URL` secret으로 사용한다.
- CI 활성화 여부는 비민감 repository variable `SUPABASE_MIGRATIONS_ENABLED`로 관리한다.
- `supabase link`가 만드는 `supabase/.temp/`는 Git에서 제외된다.
- project ref는 대상 확인에 사용하지만 소스나 배포 보고서에 하드코딩하지 않는다.
- schema dump가 필요하면 저장소 밖의 임시 경로에 만들고 대조 후 삭제한다. dump 원문은 커밋하지 않는다.
- `--debug`는 자격 증명이나 연결 정보가 출력될 수 있으므로 운영 절차에서 사용하지 않는다.

## 공통 사전 확인

저장소 의존성과 고정 CLI를 준비하고 작업 대상을 확인한다.

```bash
pnpm install --frozen-lockfile
pnpm exec supabase --version
git status --short
git rev-parse HEAD
```

통과 조건:

- CLI 버전이 `package.json`과 같은 `2.109.1`이다.
- 작업 트리가 깨끗하다.
- 확인한 commit이 배포할 commit과 같다.
- 같은 운영 프로젝트에 migration을 적용 중인 다른 작업자가 없다.
- 현재 배포 앱과 적용 예정 DB schema의 호환 순서를 설명할 수 있다.

대상 프로젝트를 연결한 뒤 Dashboard의 프로젝트 이름·조직·환경과 CLI가 가리키는 프로젝트가 같은지 독립적으로 확인한다.

```bash
pnpm exec supabase link --project-ref <target-project-ref>
pnpm exec supabase migration list --linked
```

`<target-project-ref>`는 실제 값으로 바꿔 실행하되 명령이나 보고서에 복사하지 않는다.

## 백업과 복구 가능 상태

migration 전에 Dashboard의 **Database > Backups**에서 대상 프로젝트의 실제 복구 가능 시점과 보존 기간을 확인한다. 자동 백업이나 PITR 사용 여부를 플랜 이름만 보고 추정하지 않는다.

- 자동 백업 또는 PITR이 있으면 migration 직전 상태를 복구할 수 있는지와 예상 중단 시간을 확인한다.
- 자동 복구 지점이 없으면 Supabase CLI `db dump`로 별도 logical backup을 만들고 저장소 밖의 보호된 위치에 보관한다.
- backup 파일, 사용자 데이터와 role 비밀번호를 Git에 넣지 않는다.
- 복구 절차를 실행할 권한과 담당자가 없거나 실제 복구 가능 상태를 확인하지 못하면 migration을 중단한다.

Supabase의 물리 백업은 custom role 비밀번호를 포함하지 않을 수 있고 Database 백업은 Storage API 객체 자체를 복원하지 않는다. TTScore는 현재 Storage를 사용하지 않지만, 이후 Storage를 도입하면 별도 백업 범위를 추가해야 한다.

## 신규 Supabase 프로젝트

애플리케이션을 처음 배포하기 전에 빈 프로젝트에 migration 전체를 적용한다.

1. 프로젝트를 link하고 local/remote migration 목록을 확인한다.
2. dry-run에 저장소의 9개 canonical migration만 시간순으로 나타나는지 확인한다.

```bash
pnpm exec supabase migration list --linked
pnpm exec supabase db push --linked --dry-run
```

예상 version:

1. `20260714102125_create_room_storage.sql`
2. `20260717120233_add_room_access_codes.sql`
3. `20260717144142_add_atomic_room_broadcast.sql`
4. `20260718094426_add_room_typed_metadata.sql`
5. `20260719153000_decouple_room_broadcast.sql`
6. `20260720090000_add_event_competition_storage.sql`
7. `20260720093000_add_room_tournament_ownership.sql`
8. `20260720100000_add_competition_runtime.sql`
9. `20260720110000_add_event_competition_summary.sql`

3. 대상·백업·dry-run 검토 승인을 받은 뒤 migration을 적용한다.

```bash
pnpm exec supabase db push --linked
```

4. 적용 후 `migration list`에서 local/remote 9개 version이 모두 일치하고 pending이 없는지 확인한다.
5. Supabase Auth에서 Anonymous Sign-ins를 활성화한다. TTScore의 링크 사용자는 계정을 만들지 않지만 private Realtime 구독에는 authenticated JWT가 필요하므로, 이 설정이 꺼져 있으면 저장은 성공해도 열린 화면이 Broadcast를 받지 못할 수 있다. 저장소의 `supabase/config.toml`에는 hosted project config push용 `auth.enable_anonymous_sign_ins = true`가 포함돼 있으며, 운영 적용 시에는 기존 원격 Auth 값을 보존하는지 diff를 확인한 뒤 `supabase config push --project-ref <project-ref>`를 실행한다.
6. Realtime Settings에서 public channel 접근을 비활성화하고 private channel만 사용하도록 확인한다.
7. `authenticated` 역할이 private `room:%` Broadcast를 receive-only로 구독할 수 있고 client insert 권한은 열려 있지 않은지 확인한다.
8. 배포 플랫폼에 `.env.example`과 같은 이름의 프로젝트 URL·Publishable Key·서버 전용 Secret Key를 secret으로 등록한다. `SUPABASE_SECRET_KEY`에는 `NEXT_PUBLIC_` 접두사를 붙이지 않고, 브라우저 bundle이나 로그에 노출하지 않는다.
9. DB 검증 뒤 애플리케이션을 배포하고 아래 배포 후 검증을 수행한다.

## 기존 배포 프로젝트의 최초 baseline

이 저장소의 migration 도입 전에 SQL Editor에서 `supabase/schema.sql` 일부 또는 전체를 수동 적용한 프로젝트만 이 절차를 사용한다. 먼저 현재 앱 commit과 DB schema를 읽기 전용으로 대조한다.

```bash
pnpm exec supabase migration list --linked
pnpm exec supabase db dump --linked --schema public,realtime --file <outside-repository-path>
```

dump 원문에는 운영 객체와 정의가 포함되므로 저장소 밖에서만 검토하고, 보고서에는 객체별 일치 여부만 남긴다. 다음 누적 상태 중 정확히 하나와 일치해야 한다.

| 실제 누적 상태 | applied로 기록 가능한 version | 이후 적용 |
|---|---|---|
| TTScore 애플리케이션 객체 없음 | 없음 | 9개 migration 전체 |
| 초기 room 저장 계약 전체 일치 | `20260714102125` | 뒤의 8개 migration |
| 접근 코드 계약까지 전체 일치 | `20260714102125`, `20260717120233` | 뒤의 7개 migration |
| 원자적 Broadcast 계약까지 전체 일치 | `20260714102125`, `20260717120233`, `20260717144142` | 뒤의 6개 migration |
| typed metadata 계약까지 전체 일치 | 앞의 4개 version | 뒤의 5개 migration |
| decoupled room write 계약까지 전체 일치 | 앞의 5개 version | 뒤의 4개 migration |
| Event·Competition storage 계약까지 전체 일치 | 앞의 6개 version | 뒤의 3개 migration |
| room tournament ownership 계약까지 전체 일치 | 앞의 7개 version | 뒤의 2개 migration |
| competition runtime 계약까지 전체 일치 | 앞의 8개 version | 마지막 migration |
| 최신 event summary 계약까지 전체 일치 | 9개 version 전체 | SQL 적용 없음 |

전체 일치에는 테이블 존재뿐 아니라 열·제약, RLS, anon/authenticated 권한, 함수 인자와 본문, `security definer`·`search_path`, service_role 실행 권한과 Realtime 정책이 모두 포함된다.

### baseline 중단 조건

다음 상태에서는 `migration repair`를 실행하지 않는다.

- 한 migration 안의 객체가 일부만 존재하거나 정의·권한이 다르다.
- migration 이력은 applied인데 실제 schema 결과가 다르다.
- 저장소에 없는 table, function, policy 또는 권한 drift가 있다.
- 현재 운영 앱이 최신 14인자 `replace_room_document` RPC와 호환되는지 확인하지 못했다.
- 기존 `rooms` 행 수와 `data.schemaVersion` 집계를 안전하게 기록할 수 없다.

부분 drift는 repair로 숨기지 않는다. schema-only diff를 바탕으로 별도의 forward reconciliation migration을 만들고 로컬 데이터 보존 검증과 승인을 다시 거친다.

### 검증된 항목만 이력 정합화

실제 schema가 해당 누적 상태와 정확히 일치하고 별도 승인을 받은 경우에만 이미 수동 적용된 version을 이력에 기록한다. 아래 명령은 예시이며 실제 일치한 version만 지정한다.

```bash
pnpm exec supabase migration repair --linked --status applied 20260714102125
```

또는 접근 코드 상태까지 정확히 일치한 경우:

```bash
pnpm exec supabase migration repair --linked --status applied 20260714102125 20260717120233
```

최신 상태 전체가 일치한 경우에도 9개 version의 후조건을 각각 확인하고 승인받은 뒤 기록한다. repair 직후 `migration list`를 다시 조회한다.

### 미적용 migration 배포

이력 정합화 뒤 dry-run으로 남은 migration만 나타나는지 확인한다.

```bash
pnpm exec supabase db push --linked --dry-run
```

기존 room 저장 상태에서는 실제로 applied로 확인된 version 뒤의 canonical migration만 보여야 한다. 최신 상태에서는 pending migration이 없어야 하며, 예상하지 못한 파일이나 `--include-all` 요구가 나타나면 중단한다.

대상 migration, 기존 데이터 집계, 백업·복구 상태와 dry-run을 보고하고 실제 적용 승인을 받은 뒤 실행한다.

```bash
pnpm exec supabase db push --linked
```

현재 migration은 `rooms.data`를 일괄 변환하지 않고 기존 room·접근 코드 행을 보존한다. 이 사실이 backup 확인이나 적용 후 데이터 검증을 생략하는 근거는 아니다.

## GitHub Actions 자동 적용

최초 운영 baseline을 완료한 이후 migration 배포는 [Deploy Supabase migrations](../.github/workflows/deploy-supabase.yml) workflow가 담당한다.

### GitHub 설정

- environment: `production`
- environment secret: `SUPABASE_DB_URL`
- repository variable: `SUPABASE_MIGRATIONS_ENABLED`
- workflow 대상 ref: `refs/heads/main`
- concurrency group: `supabase-production-migrations`

`SUPABASE_DB_URL`에는 운영 `ttscore` 프로젝트의 PostgreSQL 연결 URL을 등록한다. 비밀번호의 예약 문자는 percent-encode해야 하며 값을 로그, 문서, 이슈 또는 repository variable에 넣지 않는다. 마이그레이션에는 Direct connection을 우선 사용한다. GitHub-hosted runner처럼 IPv4만 가능한 환경에서 Direct connection을 사용할 수 없다면 port 5432의 Session pooler를 사용하며, 트랜잭션용 port 6543은 사용하지 않는다. 개인 Supabase Access Token은 여러 프로젝트의 관리 권한을 가질 수 있으므로 CI secret으로 사용하지 않는다.

현재 private 저장소 요금제에서는 GitHub environment reviewer와 deployment branch policy를 사용할 수 없다. 따라서 workflow가 `main` ref를 직접 검사하고 repository 활성화 variable을 추가 gate로 사용한다. 요금제를 변경해 보호 규칙을 사용할 수 있게 되면 production reviewer와 `main` branch policy를 추가한다.

### 최초 활성화

1. `SUPABASE_MIGRATIONS_ENABLED=false`를 유지한다.
2. 이 문서의 기존 배포 프로젝트 절차로 운영 schema와 migration 이력을 대조한다.
3. 승인된 baseline repair와 미적용 migration 적용을 완료한다.
4. local/remote migration version과 데이터·권한 검증이 통과한 뒤 variable을 `true`로 바꾼다.
5. `main`의 workflow를 수동 dispatch하여 pending 0건과 CI 연결을 확인한다.

secret이 없거나 활성화 variable이 `false`이면 production migration job은 실행되지 않는다. workflow는 자동 `migration repair`를 수행하지 않는다.

### Task #149 production 재실행 기준

PR #147 이후 production remote history에 `20260719153000_decouple_room_broadcast.sql`이 이미 applied인 상태에서 Task #28 migration이 더 이른 timestamp로 들어오면 Supabase CLI가 out-of-order migration으로 `db push --dry-run`을 중단한다. 이 상태에서는 `--include-all`, SQL Editor 직접 실행, 자동 `migration repair`를 사용하지 않고 저장소 canonical history를 `20260719153000` 이후 pending migration만 남는 구조로 고친 뒤 workflow를 다시 실행한다.

Task #149 이후 production dry-run의 pending 목록은 다음 version부터 시간순으로 시작해야 한다.

1. `20260720090000_add_event_competition_storage.sql`
2. `20260720093000_add_room_tournament_ownership.sql`
3. `20260720100000_add_competition_runtime.sql`
4. `20260720110000_add_event_competition_summary.sql`

`20260719090000`, `20260719120000` 또는 `--include-all` 요구가 다시 나타나면 적용을 중단하고 migration history와 실제 schema를 다시 대조한다.

### 이후 자동 배포

`main`에 `supabase/migrations/**` 또는 migration 도구 관련 파일이 병합되면 workflow가 다음 순서로 실행된다.

1. frozen lockfile 설치와 migration 계약 테스트
2. production migration 목록 조회
3. `db push --dry-run`
4. pending migration 적용
5. local/production version 일치 검증

job은 GitHub contents read 권한만 가지며 같은 production DB에 대한 실행을 직렬화한다. `--include-all`, `db reset`, 자동 repair와 SQL Editor 직접 변경은 허용하지 않는다.

Vercel Git 배포와 migration workflow는 서로 다른 시스템에서 시작될 수 있다. 따라서 모든 신규 migration은 이전·신규 앱이 함께 동작하는 expand-contract 방식이어야 한다. Vercel production 배포를 같은 GitHub Actions dependency graph로 이전하는 작업은 별도 task에서 결정한다.

## 애플리케이션과 DB 배포 순서

신규 프로젝트는 DB migration 전체를 적용하고 검증한 뒤 앱을 처음 배포한다.

기존 프로젝트의 최초 baseline은 현재 배포 앱의 RPC 계약을 먼저 확인한다. 현재 `main` 앱은 최신 14인자 `replace_room_document(uuid,text,bigint,smallint,text,text,text,boolean,text,text,uuid,text,text,jsonb)`를 기대한다. DB가 구형 3인자 또는 Broadcast 결합 RPC에 머물러 있다면 앱이 이미 실패할 수 있으므로, 승인된 DB 정합화를 먼저 완료하고 현재 앱을 검증한다.

향후 schema 변경은 expand-contract 순서를 사용한다.

1. 구버전과 신버전 앱이 함께 사용할 수 있는 additive migration 배포
2. DB 후조건 검증
3. 신버전 앱 배포와 사용자 흐름 검증
4. 구버전 앱 사용이 끝난 뒤 별도 task에서 obsolete 계약 제거

Task #42 migration은 구형 3인자 RPC를 제거했고 Task #128은 room Broadcast 발행을 DB RPC에서 분리했으므로, 이전 앱으로 직접 롤백할 수 없다. 앱 롤백 후보가 최신 14인자 decoupled RPC와 JSONB v4 read를 지원하는지 먼저 확인한다. DB migration SQL을 역순으로 실행해 롤백하지 않는다.

## 배포 후 검증

### migration과 데이터

```bash
pnpm exec supabase migration list --linked
pnpm exec supabase db push --linked --dry-run
```

- local/remote version이 모두 일치한다.
- dry-run의 pending migration이 0건이다.
- migration 전후 `rooms`, `room_access_codes`, `rate_limit_buckets` 행 수가 의도한 범위에서 보존된다.
- 실제 room UUID, access code, 사용자 이름과 전체 JSONB를 로그에 출력하지 않는다.
- `rooms.data.schemaVersion`별 집계와 대표 행의 구조 검증은 식별값 없이 수행한다.

### schema와 권한

- 세 애플리케이션 테이블의 RLS가 활성화돼 있다.
- anon/authenticated는 애플리케이션 테이블을 직접 읽거나 쓸 수 없다.
- `replace_room_document(uuid,bigint,jsonb)`는 존재하지 않는다.
- 최신 14인자 RPC는 `security definer`, `search_path = pg_catalog, pg_temp`이며 `realtime.messages`에 직접 insert하지 않는다.
- compound write RPC는 public/anon/authenticated 실행 불가, service_role 실행 가능이다.
- Realtime 정책은 authenticated의 private `room:%` Broadcast `SELECT`만 허용하고 client insert를 허용하지 않는다.

### Supabase Auth와 Realtime

- Anonymous Sign-ins가 활성화돼 있어 무계정 편집·조회 링크 사용자가 authenticated private channel을 구독할 수 있다.
- public Realtime channel 접근은 비활성화돼 있고 TTScore는 private `room:{realtimeKey}` channel만 사용한다.
- `authenticated`는 `room:%` Broadcast를 receive-only로 구독할 수 있으며 client가 authoritative room mutation을 직접 insert할 수 없다.
- 배포 런타임에는 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`가 같은 운영 프로젝트를 가리키는 환경에 적용돼 있다.
- `SUPABASE_SECRET_KEY`, 사용자 JWT, access code, room UUID, 전체 URL query와 response body 원문은 검증 로그와 문서에 남기지 않는다.

### 사용자 흐름

검증용 합성 방만 사용하고 완료 뒤 제거한다.

1. 방 생성과 편집·조회 링크 분리
2. 방 조회와 참가자·대진 변경
3. revision CAS 저장과 충돌 재시도
4. 편집 링크와 조회 링크를 각각 연 두 브라우저에서 private `room:{realtimeKey}` channel 구독
5. 상세 점수 입력 시 `room:provisional`과 `room:authoritative` Broadcast 수신, 열린 입력 화면과 조회 화면의 새로고침 없는 수렴
6. `세트 점수만` 승자 선택 시 같은 두 화면의 새로고침 없는 수렴
7. 실패 주입 또는 검증 가능한 오류 경로에서 `room:rejected` 수신과 DB 저장 보존 여부 분리 확인
8. 읽기 전용 링크의 직접 변경 거부
9. 요청 제한 RPC 동작

Realtime smoke에서 저장 직후 열린 화면이 갱신되지 않지만 새로고침 뒤 영속 결과가 보이면, DB 저장 실패가 아니라 Anonymous Sign-ins, private channel 구독, server-only Broadcast 발행 또는 배포 secret 적용 상태를 순서대로 분리 확인한다.

## 실패와 복구

- `migration repair` 실패: 추가 repair를 반복하지 않고 migration 목록과 실제 이력을 다시 읽는다.
- `db push` 실패: transaction 결과와 migration 목록을 확인하고, SQL Editor에서 나머지 SQL을 수동 실행하지 않는다.
- 적용 뒤 앱 실패: 데이터 쓰기를 줄이고 최신 DB와 호환되는 승인된 앱 commit으로 배포한다. DB migration을 자동 역실행하지 않는다.
- schema drift 발견: 운영 직접 수정 대신 forward reconciliation migration을 별도 PR로 만든다.
- 복구 필요: 확인한 Dashboard backup 또는 PITR 절차를 사용하며, 복구 중 서비스 중단과 Realtime 상태를 고려한다.

오류 로그에는 token, 비밀번호, 연결 문자열, project ref, access code와 사용자 데이터를 남기지 않는다.

## 이후 migration 작성 규칙

1. `pnpm exec supabase migration new <description>`으로 로컬 파일을 만든다.
2. SQL과 데이터 호환성·잠금·롤백 제약을 리뷰한다.
3. 로컬 빈 DB와 필요한 구버전 상태에서 migration을 검증한다.
4. `supabase/schema.sql` 최신 snapshot과 schema 계약 테스트를 함께 갱신한다.
5. migration 파일, 테스트와 문서를 같은 PR에 포함한다.
6. 최초 baseline 뒤 원격 프로젝트에는 merge된 migration만 GitHub Actions production workflow가 적용한다.
7. SQL Editor와 Table Editor에서 원격 schema를 직접 변경하지 않는다.

## 공식 참고 자료

- [Supabase Database Migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli)
- [Supabase Database Backups](https://supabase.com/docs/guides/platform/backups)
