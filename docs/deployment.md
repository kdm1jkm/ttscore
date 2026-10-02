# TTScore 배포와 Supabase migration

이 문서는 host에서 실행하는 TTScore 앱과 Docker Compose 영속 Supabase의 운영 절차다. 기존 Cloud 데이터는 이관하지 않고 빈 DB로 시작한다. 운영 schema 변경의 진실 원천은 [`supabase/migrations/`](../supabase/migrations/)이며 schema를 직접 수정하지 않는다.

## 기본 원칙

- migration 파일과 Supabase의 `supabase_migrations.schema_migrations` 적용 이력을 함께 관리한다.
- 한 번에 한 작업자만 하나의 운영 프로젝트에 migration을 적용한다.
- 대상 프로젝트, Git commit, CLI 버전, 백업·복구 가능 상태, migration 목록과 dry-run을 확인한 뒤 적용한다.
- 이력 불일치를 자동 `migration repair`로 숨기지 않는다. 실제 schema와 이력을 대조하고 원인을 해결한다.
- 운영 DB에서 `db reset`을 실행하거나 기존 테이블·데이터를 초기화하지 않는다.
- migration 실패나 예상하지 못한 drift가 발견되면 추가 SQL을 임의 실행하지 않고 중단한다.
- DB migration을 자동 역실행하지 않는다. 롤백은 최신 DB 계약과 호환되는 이전 앱 버전으로만 수행한다.

## 로컬 개발과 최종 확인

README에는 실행 경로의 요약만 두고 환경값·포트·데이터 수명은 이 문서를 따른다.
이 절의 개발/최종 확인 경로는 일회성 DB다. 비밀값은 Git에서 제외되는 `.env.local`에
두며, 아래 영속 운영 환경의 `.env.selfhost`와 혼용하지 않는다.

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

## 별도 영속 Supabase 운영

### 사전 조건

- Node 24, pnpm 11.7.0, 실행 중인 Docker Desktop/daemon, Compose 2.24.4 이상 (`!override` 지원)이 필요하다.
- `pnpm install --frozen-lockfile`, `pnpm exec supabase --version`, `docker compose version`을 확인한다. CLI는 package.json의 고정 버전을 사용한다.
- 같은 project에는 한 작업자만 up/migration을 실행한다. 대상 Git commit, migration 목록과 백업·복구 가능 상태를 먼저 확인한다.
- Supabase API/DB는 `127.0.0.1`에만 노출된다. 앱은 같은 host에서 실행한다. 원격 앱이나 공개 인터넷용 TLS/DNS는 이 실행 계약에 포함되지 않는다.

### 최초 환경 생성과 기동

```bash
pnpm supabase:selfhost:init
pnpm supabase:selfhost:up
```

기본값은 환경파일 `.env.selfhost`, Compose project `ttscore-selfhost`다. init은 기존
파일을 덮어쓰지 않는다. 파일이 없어도 `${project}_db-data` volume이 이미 있거나
Docker 조회가 실패하면 생성하지 않는다. init은 새 DB에서만 최초 한 번 수행한다.
API/DB port는 기존 생성기의 예약 범위·점유 검사로 선택되고 이후 env에서 재사용된다.

별도 project가 필요하면 모든 명령에 같은 옵션 쌍을 전달한다.

```bash
pnpm supabase:selfhost:init -- --env-file .env.selfhost-club --project-name ttscore-selfhost-club
pnpm supabase:selfhost:up -- --env-file .env.selfhost-club --project-name ttscore-selfhost-club
pnpm supabase:selfhost:down -- --env-file .env.selfhost-club --project-name ttscore-selfhost-club
```

project는 `ttscore-selfhost` 또는 소문자 영숫자·하이픈 suffix 형식이다. 옵션은 한 번만
허용하며 force/reset 명령은 없다. 저장소 root에서 실행한다. 직접 Node로 CLI를
호출할 때는 `node -- scripts/selfhost-supabase.mjs up --env-file PATH --project-name NAME`처럼
Node 옵션 해석을 종료해야 한다.

### volume과 migration 계약

CLI는 항상 `docker-compose.yml` 뒤에 `docker-compose.selfhost.yml`을 명시적으로 병합한다.
자동 로딩 override는 없다. DB는 `${project}_db-data` named volume을 사용하고
역할/JWT/Realtime 초기화 SQL read-only bind는 유지한다. 이미지와 loopback 바인딩,
Auth 및 Realtime 설정은 기존 스택을 상속한다.

up의 순서:

1. 환경파일 필수값/서로 다른 유효한 API·DB port, Compose configuration, 설치된 CLI 확인
2. 기존 Kong 중지, db/auth/rest/realtime 기동 및 healthy 대기
3. 파일의 비밀번호/DB port로 loopback DB URL을 메모리에서 생성
4. CLI migration list → db push dry-run → db push 적용
5. DB `supabase_migrations.schema_migrations` version 집합과 실제 migration 파일 timestamp 집합 정확히 대조
6. 모두 성공했을 때만 Kong 시작

Realtime 초기화는 첫 애플리케이션 migration이 참조하는 `realtime.messages`보다 먼저
완료되어야 한다. 기본 self-host에서는 snapshot migrate service를 실행하지 않는다.
`supabase/schema.sql`을 매번 영속 DB에 적용하거나 기존 `supabase:verify`를 실행하지 않는다.
후자는 trigger와 NOT NULL 제약을 바꾸는 일회성 검증기다.

같은 env/project로 up을 다시 실행하면 이미 적용된 migration은 건너뛴다. GitHub Actions는
Supabase migration이나 keep-alive를 실행하지 않는다. 일반 verify CI는 유지된다.
새 commit의 migration을 운영자가 백업/호환성 검토 후 같은 selfhost up으로 수동 적용한다.

### 같은 환경으로 앱 실행

Supabase URL·Publishable Key·서버 전용 Secret Key는 같은 `.env.selfhost`에서 가져온다.
환경파일보다 이미 존재하는 셸 환경이 우선할 수 있으므로 다른 Supabase 설정을 제거한
깨끗한 셸에서 실행한다. Secret Key에 `NEXT_PUBLIC_` 접두사를 붙이지 않는다.

Node 24의 `--run`은 이 환경 주입에 사용하지 않는다. Next worker에 `--env-file` 실행
옵션을 넘기지 않도록 부모 Node가 파일을 읽고 옵션 없는 자식 Node로 Next를 실행한다.
build와 start에 동일한 환경을 사용한다. 공개 browser 환경값은 build 시점에 고정된다.

```bash
node --env-file=.env.selfhost -e "process.exitCode = require('node:child_process').spawnSync(process.execPath, ['node_modules/next/dist/bin/next', ...process.argv.slice(1)], {stdio:'inherit'}).status ?? 1" -- build
node --env-file=.env.selfhost -e "process.exitCode = require('node:child_process').spawnSync(process.execPath, ['node_modules/next/dist/bin/next', ...process.argv.slice(1)], {stdio:'inherit'}).status ?? 1" -- start -p 3000
```

개발은 같은 wrapper에서 `dev -p 3000`을 사용한다. 앱은 foreground이며 앱 종료가
Supabase를 자동 중지하지 않는다. 다른 앱 port는 selfhost up 전에 `APP_PORT`도 같은
값으로 지정한다. 예를 들어 PowerShell은 `$env:APP_PORT = "10210"`이다. task 검증은
Issue 번호 N의 `10000 + N`을 사용하며 점유된 port를 임의로 바꾸지 않는다.

### 중지와 데이터 수명

```bash
pnpm supabase:selfhost:down
```

down은 `down --remove-orphans`만 호출한다. 컨테이너/네트워크는 제거하지만 volume과
환경파일은 보존한다. 다음 up은 같은 project/env를 사용한다. `down -v`, volume rm,
환경파일 강제 재생성은 운영 데이터/접근을 잃게 할 수 있으므로 수행하지 않는다.
기존 일회성 devup·produp·standalone·local:final 명령으로 이 project를 관리하지 않는다.

## 백업과 복구 가능 상태

named volume은 백업이 아니다. host/Docker 저장소 손상·삭제에도 복구할 수 있게 DB
데이터와 **정확히 대응하는 환경파일**을 저장소 밖의 보호된 위치에 한 쌍으로 백업한다.
환경파일에는 DB/역할 비밀번호, JWT/Auth/Realtime key와 앱 key가 있으므로 접근을 제한한다.
파일만 복사하거나 실행 중인 PGDATA를 단순 복사하는 것을 일관된 DB 백업으로 간주하지 않는다.

- migration 전에 Postgres logical backup 또는 DB가 정상 중지된 상태의 volume 백업 등 선택한 방식의 복구 가능 시점과 보존 기간을 확인한다.
- 복구 담당자·권한·절차를 정하고 운영 DB가 아닌 별도 project에서 복원 및 앱/Auth/Realtime을 확인한다.
- backup, 사용자 데이터, 비밀번호, 전체 DB URL, access code, JWT를 Git/문서/이슈/로그에 남기지 않는다. `--debug`도 사용하지 않는다.
- 원본 env를 잃었다면 새 env를 만들지 말고 matching backup을 복구한다. 기존 volume의 역할 비밀번호는 env 변경으로 회전되지 않는다.
- 복구 가능 상태를 확인하지 못하면 migration을 중단한다. 기존 Cloud 자원이나 secret은 이 작업에서 변경하지 않는다.

## 배포 후 검증

- up이 canonical migration 집합 일치를 확인하고 재실행이 pending 없이 성공해야 한다.
- 합성 방 생성, 참가자/대진/점수 저장, 편집·조회 링크 분리, 두 화면의 새로고침 없는 수렴을 확인한다.
- Auth anonymous sign-in 및 authenticated private `room:{realtimeKey}` 구독, provisional/authoritative Broadcast 수신을 확인한다. 앱은 public channel을 사용하지 않는다.
- 애플리케이션 테이블 RLS와 anon/authenticated 직접 읽기/쓰기 금지, service_role RPC 실행, receive-only private Broadcast 정책을 확인한다.
- 같은 project/env로 down/up 후 방의 data/typed metadata/revision과 Auth 사용자 ID가 유지되는지 확인하고 점수를 다시 바꿔 Realtime을 확인한다. volume 존재나 행 수만으로 영속성 완료라고 판정하지 않는다.
- UUID/access code/사용자 데이터는 프로세스 메모리에서만 비교하고 보고에는 성공 여부만 기록한다.
- 검증 후 앱과 브라우저를 종료하고 Supabase를 down한다. 검증 env와 volume은 보존한다.

저장은 보이지만 열린 화면이 갱신되지 않으면 Auth anonymous sign-in, private 구독,
server-only Broadcast, 앱의 동일 환경 적용 여부를 순서대로 분리 확인한다.

## 실패와 복구

환경 누락·invalid port·Compose 미지원·CLI 미설치는 DB 변경 전 실패다. gateway 중지
이후 실패하면 이후 단계를 실행하지 않고 gateway를 재시작하지 않는다. DB/env/volume은
보존한다. 비밀값이 가려진 단계명과 exit code를 확인하고 원인을 수정한 후 같은 env로 up한다.

자동 reset, repair, `--include-all`, snapshot 재실행으로 실패를 숨기지 않는다. 이력이
예상과 다르면 실제 schema를 대조하고 필요 시 별도 reviewed forward migration을 만든다.
앱 롤백은 현재 DB와 호환되는 commit만 사용하며 DB SQL을 자동 역실행하지 않는다.

## 이후 migration 작성 규칙

1. `pnpm exec supabase migration new <description>`으로 로컬 파일을 만든다.
2. 이전·신규 앱과 함께 동작하는 expand-contract 순서, 데이터 보존·잠금·롤백 제약을 리뷰한다.
3. 일회성 빈 DB와 필요한 구버전 상태에서 검증한다.
4. `supabase/schema.sql` 최신 snapshot과 schema 계약 테스트를 함께 갱신한다.
5. migration 파일/테스트/문서를 같은 PR에 포함하고 승인된 commit을 운영자가 selfhost up으로 적용한다.
6. 운영 schema를 직접 수정하지 않는다.

## 공식 참고 자료

- [Docker Compose merge 규칙](https://docs.docker.com/reference/compose-file/merge/)
- [Supabase Database Migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli)
- [PostgreSQL 백업과 복구](https://www.postgresql.org/docs/current/backup.html)
