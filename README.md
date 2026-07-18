# TTScore

탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면, 현황표와 순위를
실시간으로 공유하는 Next.js 앱입니다.

## Stack

- Next.js 16 App Router
- React 19
- Zustand 5 room snapshot/live draft store
- Supabase Database + private Realtime
- 계정 없는 링크 기반 경기 운영

## 로컬 실행

Docker Desktop이 실행 중인 상태에서 로컬 전용 환경값과 Supabase 스택을 준비합니다.
실제 비밀값은 Git에서 제외되는 `.env.local`에만 생성됩니다.

```bash
pnpm env:local
pnpm supabase:up -- -p ttscore-supabase-1
pnpm supabase:verify
pnpm dev
```

로컬 Supabase를 내릴 때도 기동할 때와 같은 프로젝트명을 사용합니다.

```bash
pnpm supabase:down -- -p ttscore-supabase-1
```

프로젝트명은 `ttscore-supabase-{N}` 형식이어야 하며 `{N}`에는 0보다 큰 정수를
사용합니다. 위의 `1`처럼 worktree마다 서로 다른 번호를 선택하고 `up`과 `down`에
항상 같은 값을 전달합니다. 각 worktree는 자체 `.env.local`을 생성해야 합니다.
API와 DB는 각각 기본 후보 `8000`, `54322`부터 Windows 예약 범위와 이미 사용 중인
포트를 건너뛰어 선택되며 `127.0.0.1`에만 노출됩니다. 선택 결과는 생성 로그와
`.env.local`의 `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_API_PORT`,
`SUPABASE_DB_PORT`에서 확인할 수 있습니다. 고유 프로젝트명과 서로 다른 포트를
사용하면 여러 worktree의 로컬 Supabase를 동시에 실행할 수 있습니다.

DB 데이터 경로는 Docker `tmpfs`를 사용합니다. `pnpm supabase:down`으로 컨테이너를
제거하면 로컬 경기 데이터도 함께 폐기되며, 다음 `up`은 역할, Realtime,
애플리케이션 스키마를 빈 DB에 다시 초기화합니다. named 또는 anonymous DB volume은
생성하지 않습니다.

기존 `.env.local`이 있으면 `pnpm env:local`은 덮어쓰지 않고 종료합니다.
`pnpm env:local -- --force`는 포트뿐 아니라 로컬 비밀번호와 키도 모두 새로
생성합니다. 실행 중인 프로젝트를 기존 환경값으로 먼저 내린 뒤 환경파일을
재생성하고 같은 프로젝트명으로 다시 기동합니다.

```bash
pnpm supabase:down -- -p ttscore-supabase-1
pnpm env:local -- --force
pnpm supabase:up -- -p ttscore-supabase-1
```

DB는 매번 새로 초기화되므로 환경값을 바꿀 때 별도의 volume 삭제 명령은 필요하지
않습니다. 로컬 경기 데이터를 보존해야 한다면 컨테이너를 내리기 전에 별도로
기록해야 합니다.

### 빌드 기반 로컬 최종 확인 (수동 실행)

개발 서버가 아닌 운영 빌드와 `start` 서버를 로컬 Supabase와 함께 직접 확인하려면
타스크 번호를 명시하거나 현재 branch에서 자동으로 가져옵니다. 이 flow는 필요할
때 실행하는 수동 최종 확인용이며, 하이퍼-워터폴의 각 Stage나 일반 검증 절차에서
필수로 실행하지 않습니다.

```bash
pnpm local:final
pnpm local:final -- {task번호}
```

타스크 번호는 명시한 CLI 인자를 먼저 사용하고, 인자가 없으면 `local/task{번호}`,
`publish/task{번호}` branch 순서로 자동 추론합니다. 둘 다 아니면 오류로 종료하며,
branch나 다른 GitHub 정보를 임의로 추정하지 않습니다.

이 명령은 `pnpm build` 후 `pnpm env:local -- --force`로 `.env.local`을 새로
생성하고, `docker compose up -d`로 Supabase를 먼저 실행한 뒤 host의 production
`pnpm start`를 실행합니다. 앱 port는 `10000 + N`, Compose project는
`ttscore-local-final-{task번호}`로 자동 결정됩니다. Docker에는 앱을 넣지 않고
Supabase service만 올리며, 앱은 계산된 host port로 실행합니다. 따라서 Dockerfile이나
앱 image build는 필요하지 않습니다.

Compose는 `-d`로 background 실행되고 host `pnpm start`만 foreground로 유지됩니다.
`start`가 정상 종료되거나 검증 중 `Ctrl-C`·실패로 종료되면 해당 Compose project에
`down --remove-orphans`를 실행해 컨테이너와 네트워크를 정리합니다. 이 flow에서는
기존 `.env.local`의 local 비밀번호·키·port도 새로 생성되므로, 보존해야 하는
환경파일은 실행 전에 별도로 복사합니다. 일반 `pnpm env:local` 명령은 기존 파일
보호 정책을 그대로 유지합니다.

## 호스팅 Supabase 설정

1. [배포와 Supabase migration](docs/deployment.md)에 따라 신규 또는 기존 프로젝트의
   migration 상태를 확인하고 `supabase/migrations/`을 적용합니다.
2. Supabase Auth에서 Anonymous Sign-ins를 활성화하고 Realtime public channel 접근을
   비활성화합니다.
3. `.env.example`의 변수 이름을 기준으로 배포 환경에 프로젝트 URL과 키를 설정합니다.

운영 schema는 SQL Editor나 Table Editor에서 직접 변경하지 않습니다. 기존 배포
프로젝트는 실제 schema 후조건과 백업을 대조한 뒤, 이미 수동 적용된 migration의
이력 정합화와 미적용 migration 배포를 각각 승인받아 진행합니다.
최초 baseline 이후에는 `main`의 migration 변경을 GitHub Actions production
workflow가 dry-run 후 순차 적용합니다.

`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`에는 Publishable Key,
`SUPABASE_SECRET_KEY`에는 서버 전용 Secret Key를 넣습니다. Secret Key에는
`NEXT_PUBLIC_` 접두사를 붙이면 안 됩니다. 테이블은 RLS로 보호되고, 브라우저는
private Realtime 이벤트를 수신할 권한만 가집니다. 룸 문서 저장과 요청 제한은
모두 Supabase RPC로 처리합니다.

## 실행

```bash
pnpm install
pnpm dev
```

운영 빌드와 실행은 각각 `pnpm build`, `pnpm start`를 사용합니다. 로컬 비밀값은
Git에 포함되지 않는 `.env.local`에 두고, 배포 환경에서는 플랫폼의 환경변수 또는
secret 기능에 직접 등록합니다.

타스크의 Next.js 서버를 검증할 때는 GitHub Issue 번호를 `N`이라고 하여 포트를
`10000 + N`으로 계산합니다. 계산한 같은 포트를 개발 서버와 운영 서버에 명시적으로
전달합니다.

```bash
pnpm dev -p {포트}
pnpm start -p {포트}
```

검증 기록에는 타스크 번호, 계산한 포트, `dev` 또는 `start` 실행 여부를 남기고, 검증이
끝나면 해당 서버를 종료합니다. 계산한 포트가 이미 사용 중이면 임의의 다른 포트로
바꾸지 말고 점유 프로세스를 확인해 충돌을 해결합니다. 이 규칙은 Next.js HTTP 서버에만
적용하며 Supabase API·DB 포트 자동 선택 규칙과는 별개입니다.

## 검증

```bash
pnpm lint
pnpm test
pnpm build
pnpm verify
pnpm supabase:verify
pnpm audit --prod
```

## 데이터와 실시간 처리

방 하나는 Supabase `rooms` 테이블의 JSONB 문서 한 행으로 저장됩니다. 모든 변경은
revision 기반 CAS 저장이 성공한 뒤에만 Supabase Realtime으로 발행됩니다. 재접속과
새로고침 시에는 Supabase에서 최신 문서를 다시 읽으므로 실시간 이벤트가 영구 상태의
원본이 되지 않습니다. 요청 제한 상태도 Supabase에 저장되어 여러 앱 인스턴스에서
동일하게 적용됩니다.

## 사용 흐름

1. `/`에서 경기방을 만들고 공유 링크(`/r/{roomCode}`)를 나눕니다.
2. 같은 링크에 접속한 사람은 모두 같은 화면과 같은 기능을 사용합니다.
3. 대진 생성 전에는 참가자를 추가·삭제·정렬합니다.
4. 경기 시작으로 풀리그 대진을 만들고, 필요하면 경기 종료로 입력을 잠급니다.
5. 누구나 경기 화면에서 점수를 입력할 수 있고, 유효한 세트 결과는 즉시 확정됩니다.
