# TTScore

탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면, 현황표와 순위를
실시간으로 공유하는 Next.js 앱입니다.

## Stack

- Next.js 16 App Router
- React 19
- SQLite via Drizzle ORM and Node `node:sqlite`
- Socket.IO custom server
- 계정 없는 링크 기반 경기 운영

## Run

```bash
pnpm install
pnpm dev
```

기본 주소는 <http://localhost:3000> 입니다. `pnpm dev`와 `pnpm start`는
`server.ts` custom server를 실행하므로 Socket.IO가 같은 포트에서 동작합니다.

## Environment

```bash
TTSCORE_DB_PATH=.data/ttscore.sqlite
TTSCORE_TRUST_PROXY=false
```

`TTSCORE_TRUST_PROXY=true`는 신뢰하는 reverse proxy 뒤에서만 켜세요.
`TTSCORE_DB_PATH`의 상대경로는 앱 실행 working directory의 `.data` 기준입니다.
스키마 변경은 `pnpm db:generate`로 Drizzle 마이그레이션을 생성할 수 있습니다.

## Scripts

```bash
pnpm lint
pnpm test
pnpm build
pnpm verify
pnpm audit --prod
```

## Data

SQLite 파일은 기본적으로 `.data/ttscore.sqlite`에 생성됩니다. 다른 위치를
쓰려면 `TTSCORE_DB_PATH` 환경 변수를 지정합니다.

## Railway Deploy

1. Railway에서 이 저장소를 새 서비스로 배포합니다.
2. 서비스에 Volume을 추가하고 mount path를 `/data`로 설정합니다.
3. 환경 변수를 설정합니다.

```bash
TTSCORE_DB_PATH=/data/ttscore.sqlite
TTSCORE_TRUST_PROXY=true
```

Railpack은 `package.json`에서 build와 `pnpm start` 실행을 자동 감지합니다.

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
