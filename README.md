# TTScore

탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면, 순위와 다음 경기,
테이블 배정을 실시간으로 공유하는 Next.js MVP입니다.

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
```

`TTSCORE_EXTERNAL_URL`은 방 공유 주소처럼 앱 내부에서 외부 접속용 URL을
만들 때 쓰는 prefix입니다. 배포 환경에서는 실제 공개 도메인으로 지정하세요.
값이 없으면 공유 주소는 `/r/{roomCode}` 상대경로로 표시됩니다.

## Scripts

```bash
pnpm lint
pnpm test
pnpm build
```

## Data

SQLite 파일은 기본적으로 `.data/ttscore.sqlite`에 생성됩니다. 다른 위치를
쓰려면 `TTSCORE_DB_PATH` 환경 변수를 지정합니다.

## MVP Flow

1. `/signup`에서 관리자 계정을 만듭니다.
2. `/rooms/new`에서 경기방 설정을 입력합니다.
3. 생성된 `/r/{roomCode}` 링크를 참가자에게 공유합니다.
4. 참가자는 이름과 선택 비밀번호로 방에 참가합니다.
5. 관리자는 대진 생성 후 가능한 경기들을 테이블에 배정합니다.
6. 참가자 또는 관리자가 세트 점수를 입력하고, 방 설정에 따라 결과가 확정됩니다.
