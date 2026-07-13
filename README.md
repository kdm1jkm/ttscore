# TTScore

탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면, 현황표와 순위를
실시간으로 공유하는 Next.js 앱입니다.

## Stack

- Next.js 16 App Router
- React 19
- Zustand 5 room snapshot/live draft store
- Supabase PostgreSQL JSONB via Drizzle ORM
- Socket.IO custom server + Redis Pub/Sub adapter
- 계정 없는 링크 기반 경기 운영

## Run

```bash
pnpm install
copy .env.example .env
pnpm local:up
pnpm db:migrate:local
pnpm dev
```

기본 주소는 <http://localhost:3000> 입니다. 로컬에서는 Podman Compose가
`postgres:15-alpine`과 `redis:7-alpine`을 실행하고, `pnpm dev`가 `.env`를 읽어
`server.ts` custom server를 시작합니다. Socket.IO도 같은 포트에서 동작합니다.

```bash
pnpm local:logs
pnpm local:down
```

PostgreSQL과 Redis 포트는 호스트의 `127.0.0.1`에만 열립니다. 데이터는 named
volume에 유지되므로 `pnpm local:down`만으로 삭제되지 않습니다.

## Environment

`.env.example`은 로컬 Compose에 바로 연결되는 개발 기본값입니다. 이를 복사해 만든
`.env`는 `.gitignore`에 의해 추적되지 않습니다. 예제 비밀번호는 로컬 개발 전용이며
외부 환경에서 재사용하면 안 됩니다.

배포 환경에서는 다음 값을 Infisical에 저장합니다.

```text
SUPABASE_DB_URL
SUPABASE_DB_ID
SUPABASE_DB_PASS
REDIS_URL
REDIS_ID
REDIS_PASS
TTSCORE_TRUST_PROXY
NEXT_SERVER_ACTIONS_ENCRYPTION_KEY
```

배포 플랫폼에는 `INFISICAL_TOKEN`만 직접 설정합니다. 토큰은 별도의 프로젝트 ID나
환경 지정 없이 사용할 수 있도록 대상 프로젝트·환경·경로에 미리 제한된 service
token이어야 합니다.

`TTSCORE_TRUST_PROXY=true`는 신뢰하는 reverse proxy 뒤에서만 사용하세요. DB URL에는
사용자명과 비밀번호를 포함하지 않습니다. Supabase는 transaction pooler 주소를,
Redis는 TLS를 제공하는 경우 `rediss://` 주소를 사용합니다. Infisical token과 주입된
비밀값은 서버 전용이며 로그나 클라이언트 번들에 노출하지 않습니다.

`pnpm start`, `pnpm build`, `pnpm db:migrate`는 공식 Infisical CLI로 비밀값을
주입합니다. 로컬 개발 명령은 `.env`를 사용합니다. 스키마 변경은 로컬에서
`pnpm db:generate`로 생성하고, 각각 다음 명령으로 적용합니다.

```bash
pnpm db:migrate:local
pnpm db:migrate
```

Infisical 환경으로 개발하거나 Drizzle 명령을 실행해야 할 때는
`pnpm dev:infisical`, `pnpm db:generate:infisical`,
`pnpm db:studio:infisical`을 사용합니다.

앱은 시작 시 스키마를 자동 생성하지 않습니다. PostgreSQL과 Redis 연결을 확인한
후에만 HTTP 서버가 열립니다.

`pnpm verify`는 외부 비밀값 없이 lint, 테스트, 컴파일 검증용 `build:check`를
실행합니다. 실제 배포 빌드는 반드시 Infisical을 통과하는 `pnpm build`를 사용합니다.

## Scripts

```bash
pnpm lint
pnpm test
pnpm build
pnpm verify
pnpm audit --prod
```

## Data and realtime

방 하나는 PostgreSQL `rooms` 테이블의 JSONB 문서 한 행으로 저장됩니다. 방 ID
기본키 외 별도 인덱스는 없으며, standings와 매트릭스 같은 값은 저장된 문서에서
계산합니다. 모든 변경은 PostgreSQL CAS 저장이 성공한 뒤에만 Socket.IO로
발행됩니다. Redis Pub/Sub는 알림 전송만 담당하므로 재접속 시 PostgreSQL에서
최신 snapshot을 다시 읽습니다.

## Deploy

1. Supabase와 관리형 Redis 연결 정보를 Infisical secret으로 등록합니다.
2. 해당 프로젝트·환경·경로만 읽을 수 있는 Infisical service token을 발급합니다.
3. 배포 플랫폼에는 `INFISICAL_TOKEN` 하나만 설정합니다.
4. `pnpm db:migrate`를 한 번 실행한 뒤 애플리케이션을 배포합니다.

향후 컨테이너를 여러 개 실행할 때는 모든 인스턴스에 같은
`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`를 설정하세요. WebSocket 전용 Socket.IO와
Redis adapter는 인스턴스 간 이벤트를 전달하지만, 현재 메모리 rate limit은
인스턴스별로 동작하므로 실제 수평 확장 전에 Redis 기반으로 옮겨야 합니다.

## v1.0 Flow

1. `/`에서 경기방을 만들고 공유 링크(`/r/{roomCode}`)를 나눕니다.
2. 같은 링크에 접속한 사람은 모두 같은 화면과 같은 기능을 사용합니다.
3. 대진 생성 전에는 하단 참가자 영역에서 이름을 입력해 참가자를 추가하거나 삭제합니다.
4. 참가자가 정해지면 경기 시작으로 풀리그 대진을 만들고, 필요하면 경기 종료로 입력을 잠급니다.
5. 누구나 경기 화면에서 실시간 점수를 입력할 수 있고, 유효한 세트 결과는 즉시 확정됩니다.

## v1.0 Features

- 방별 점수 규칙: 단판, 3판 2선승, 5판 3선승, 7판 4선승
- 대회 구조: 전체 풀리그
- 운영 UX: 참가자 관리, 결과 정정, 종료 후 보존
- 실시간 공유: 같은 방 화면이 Socket.IO 업데이트를 받습니다.
