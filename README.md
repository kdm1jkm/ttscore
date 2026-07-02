# TTScore

탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면, 조별 리그, 본선,
순위, 다음 경기, 테이블 배정을 실시간으로 공유하는 Next.js v1.0 앱입니다.

## Stack

- Next.js 16 App Router
- React 19
- SQLite via Node `node:sqlite`
- Socket.IO custom server
- 직접 구현한 이메일/비밀번호 세션 인증

## Run

```bash
pnpm install
pnpm dev
```

기본 주소는 <http://localhost:3000> 입니다. `pnpm dev`와 `pnpm start`는
`server.ts` custom server를 실행하므로 Socket.IO가 같은 포트에서 동작합니다.

## Environment

```bash
TTSCORE_EXTERNAL_URL=https://ttscore.example.com
TTSCORE_DB_PATH=.data/ttscore.sqlite
TTSCORE_TRUST_PROXY=false
```

`TTSCORE_EXTERNAL_URL`은 방 공유 주소처럼 앱 내부에서 외부 접속용 URL을
만들 때 쓰는 prefix입니다. 배포 환경에서는 실제 공개 도메인으로 지정하세요.
값이 없으면 공유 주소는 `/r/{roomCode}` 상대경로로 표시됩니다.
`TTSCORE_TRUST_PROXY=true`는 신뢰하는 reverse proxy 뒤에서만 켜세요.
`TTSCORE_DB_PATH`의 상대경로는 앱 실행 working directory의 `.data` 기준입니다.
`dev/start`는 Node 내장 SQLite의 experimental warning만 숨깁니다.

## Scripts

```bash
pnpm lint
pnpm test
pnpm build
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
TTSCORE_EXTERNAL_URL=https://your-service.up.railway.app
TTSCORE_TRUST_PROXY=true
```

`railway.json`은 Nixpacks build와 `pnpm start` 실행을 지정합니다.

## v1.0 Flow

1. `/signup`에서 관리자 계정을 만듭니다.
2. `/rooms`에서 경기방을 관리하고 `/rooms/new`에서 새 방을 만듭니다.
3. 경기방은 전체 풀리그 또는 조별 리그 + 본선 모드로 운영합니다.
4. 참가자는 `/r/{roomCode}` 링크로 들어와 이름과 선택 비밀번호로 참가합니다.
5. 관리자는 참가자 승인, 이름 수정, 조 배정, 대진 생성, 본선 생성, 테이블 배정, 결과 정정, 대회 종료를 처리합니다.
6. 참가자 또는 관리자가 세트 점수를 입력하고, 방별 점수 규칙과 결과 확정 정책에 따라 결과가 확정됩니다.
7. `/r/{roomCode}/public` 링크로 읽기 전용 공개 결과판을 공유합니다.

## v1.0 Features

- 방별 점수 규칙: 목표 점수, 승리 점수 차, 최대 세트 수
- 대회 구조: 전체 풀리그, 조별 리그 + 싱글 엘리미네이션 본선
- 운영 UX: 방 목록, 참가자 관리, 조 배정, 본선 시드, 결과 정정, 종료 후 보존
- 실시간 공유: 운영 화면과 공개 결과판이 Socket.IO 업데이트를 받습니다.
