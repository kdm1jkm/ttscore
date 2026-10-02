# TTScore

TTScore는 탁구 경기방을 만들고, 참가자들과 경기 결과를 실시간으로 공유하는 앱입니다.
별도 계정 없이 링크로 방에 들어와 참가자를 등록하고, 대진과 점수를 함께 관리할 수
있습니다.

## 이렇게 사용합니다

1. 홈에서 경기방을 만들고 공유 링크를 보냅니다.
2. 참가자를 등록하고 대진을 생성합니다.
3. 경기 중 점수를 입력합니다.
4. 참가자들은 같은 화면에서 현황과 순위를 확인합니다.

## 간단한 실행 방법

Docker Desktop이 실행 중인 상태에서 아래 명령 하나로 로컬 개발 또는 운영 확인을
시작합니다. 두 명령 모두 사용자가 타스크 번호나 실행 식별자를 입력하지 않습니다.

### 사용자 실행 (권장)

처음 한 번은 의존성을 설치합니다.

```bash
pnpm install
```

개발 서버와 로컬 Supabase를 함께 실행하려면 다음을 사용합니다.

```bash
pnpm devup
```

운영 build/start와 로컬 Supabase를 함께 확인하려면 다음을 사용합니다.

```bash
pnpm produp
```

각 실행은 내부에서 새로운 랜덤 식별자를 생성해 `ttscore-dev-{식별자}` 또는
`ttscore-prod-{식별자}` Compose project를 만듭니다. 실행별 app/API/DB port는 무작위
후보에서 선택하며 Windows 예약 범위, 이미 사용 중인 port, 같은 실행 안의 중복을
피하므로 두 실행을 동시에 시작할 수 있습니다. 사용자는 port 번호를 입력하지
않습니다.

실행 전용 환경값은 OS 임시 디렉터리에 생성되며 기존 `.env.local`을 덮어쓰지
않습니다. `devup`은 host `pnpm dev`, `produp`은 `pnpm build` 후 host `pnpm start`를
foreground로 실행합니다. `Ctrl-C`나 오류로 종료하면 해당 실행의 Compose
container/network와 임시 환경값을 정리합니다. 두 흐름 모두 저장소의
`docker-compose.yml` 하나만 사용합니다.

DB 데이터 경로는 Docker `tmpfs`를 사용합니다. 실행을 종료하면 로컬 경기 데이터도
함께 폐기되며, 다음 실행은 역할, Realtime, 애플리케이션 스키마를 빈 DB에 다시
초기화합니다. named 또는 anonymous DB volume은 생성하지 않습니다.

### standalone Supabase 수동 실행

Supabase만 별도로 실행하거나 기존 `.env.local`을 직접 관리해야 하는 경우에는 아래
고급 계약을 사용합니다. 이 경로는 `devup`·`produp`과 달리 사용자가 Compose project
suffix를 직접 정하며, `up`과 `down`에 같은 값을 전달해야 합니다.

```bash
pnpm env:local
pnpm supabase:up -- -p ttscore-supabase-1
pnpm supabase:verify
pnpm supabase:down -- -p ttscore-supabase-1
```

프로젝트명은 `ttscore-supabase-{N}` 형식이며 `{N}`은 0보다 큰 정수입니다. API와 DB는
기본 후보 `8000`, `54322`부터 Windows 예약 범위와 사용 중인 포트를 건너뛰고
`127.0.0.1`에만 노출됩니다. 기존 `.env.local`이 있으면 `pnpm env:local`은 덮어쓰지
않습니다. 새 비밀값과 port가 필요할 때만 실행 중인 project를 먼저 내리고
`pnpm env:local -- --force`를 사용합니다.
이 고정 시작 후보 정책은 standalone Supabase 경로에만 적용되며, 위 사용자용
`devup`·`produp`은 실행별 무작위 후보를 사용합니다.

### 에이전트·타스크별 최종 확인

개발 서버가 아닌 운영 build/start를 타스크 포트로 직접 확인할 때는 다음을 사용합니다.

```bash
pnpm local:final
pnpm local:final -- {task번호}
```

타스크 번호는 명시한 CLI 인자를 먼저 사용하고, 인자가 없으면 `local/task{번호}`,
`publish/task{번호}` branch 순서로 자동 추론합니다. 둘 다 아니면 오류로 종료하며,
branch나 다른 GitHub 정보를 임의로 추정하지 않습니다.

이 명령은 `pnpm build` 후 `pnpm env:local -- --force`로 `.env.local`을 새로
생성하고, 단일 `docker compose` project로 Supabase를 먼저 실행한 뒤 host의 production
`pnpm start`를 실행합니다. 앱 port는 `10000 + N`, Compose project는
`ttscore-local-final-{task번호}`로 자동 결정됩니다. Docker에는 앱을 넣지 않고
Supabase service만 올리며, 앱은 계산된 host port로 실행합니다. 따라서 Dockerfile이나
앱 image build는 필요하지 않습니다.

Compose는 `-d`로 background 실행되고 host `pnpm start`만 foreground로 유지됩니다.
`start`가 정상 종료되거나 검증 중 `Ctrl-C`·실패로 종료되면 해당 Compose project에
`down --remove-orphans`를 실행해 컨테이너와 네트워크를 정리합니다. 이 flow에서는
기존 `.env.local`의 local 비밀번호·키·port도 새로 생성되므로, 보존해야 하는
환경파일은 실행 전에 별도로 복사합니다.

타스크의 일반 Next.js 서버를 직접 검증할 때는 Issue 번호를 `N`으로 하여 HTTP port를
`10000 + N`으로 계산하고, 개발·운영 명령에 같은 port를 명시합니다. 이 에이전트
정책은 사용자용 `devup`·`produp`의 동적 port 선택과 별개입니다.

```bash
pnpm dev -p {10000 + N}
pnpm start -p {10000 + N}
```

### 별도 영속 Supabase 운영

`devup`·`produp`·standalone·`local:final`은 일회성 검증 경로입니다. 경기 데이터를
보존하려면 별도 named volume 경로를 사용합니다. Docker Desktop과 Node 24,
pnpm 11.7.0 및 `!override`를 지원하는 Compose가 필요합니다.

```bash
pnpm install --frozen-lockfile
pnpm supabase:selfhost:init
pnpm supabase:selfhost:up
```

기본 환경파일은 `.env.selfhost`, project는 `ttscore-selfhost`입니다. init은 최초 한 번만
실행하며, up은 같은 환경파일로 canonical migration을 적용합니다. 앱도 이 환경을
사용해야 합니다. Node 24/Next worker와 호환되는 개발 실행 명령은 다음과 같습니다.

```bash
node --env-file=.env.selfhost -e "process.exitCode = require('node:child_process').spawnSync(process.execPath, ['node_modules/next/dist/bin/next', ...process.argv.slice(1)], {stdio:'inherit'}).status ?? 1" -- dev -p 3000
```

앱을 종료해도 Supabase는 계속 실행됩니다. 명시적으로 중지하려면 다음을 사용합니다.

```bash
pnpm supabase:selfhost:down
```

down은 DB volume과 환경파일을 보존합니다. 둘을 한 쌍으로 백업하고 비밀값을
재생성하지 마세요. 기존 volume에 대응하는 환경파일을 잃었다면 init이 아니라
원본 환경파일을 복구해야 합니다. `supabase:verify`는 DB 제약을 변경하므로 이 영속
환경에서 사용하지 않습니다. 기존 Cloud 데이터는 이관하지 않습니다.

운영 build/start, project 분리, 수동 migration과 백업·복구 절차는
[배포와 Supabase migration](docs/deployment.md)을 따릅니다. 운영 schema의 진실 원천은
`supabase/migrations/`이며 GitHub Actions에서 Supabase를 자동 배포하지 않습니다.

## 기술 스택

- Next.js 16 App Router
- React 19
- Zustand 5
- Supabase Database와 private Realtime
- 계정 없는 링크 기반 경기 운영

## 더 읽기

- [TTScore 아키텍처](docs/architecture.md)
- [배포와 Supabase migration](docs/deployment.md)
