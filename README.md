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
pnpm supabase:up
pnpm supabase:verify
pnpm dev
```

`pnpm supabase:down`은 컨테이너만 내리고 로컬 데이터는 보존합니다. API와 DB는
각각 기본 후보 `8000`, `54322`부터 Windows 예약 범위와 이미 사용 중인 포트를
건너뛰어 선택되며, `127.0.0.1`에만 노출됩니다. 선택 결과는 생성 로그와
`.env.local`의 `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_API_PORT`,
`SUPABASE_DB_PORT`에서 확인할 수 있습니다.

기존 `.env.local`이 있으면 `pnpm env:local`은 덮어쓰지 않고 종료합니다.
`pnpm env:local -- --force`는 포트뿐 아니라 로컬 비밀번호와 키도 모두 새로
생성하며 Docker 볼륨은 자동으로 삭제하지 않습니다. 기존 로컬 데이터를 버리고
완전히 초기화할 때만 다음 명령을 사용합니다.

```bash
docker compose --env-file .env.local down --volumes
pnpm env:local -- --force
pnpm supabase:up
```

위 초기화는 로컬 경기 데이터를 삭제합니다. 데이터를 보존하려면 `--force`나
`--volumes`를 사용하지 말고 `pnpm supabase:down`만 실행합니다.
여러 Git worktree는 같은 `ttscore-supabase` 프로젝트와 DB 볼륨을 공유하므로,
서로 다른 `.env.local`로 번갈아 스택을 기동하지 않습니다.

## 호스팅 Supabase 설정

1. Supabase 프로젝트를 만들고 SQL Editor에서 `supabase/schema.sql`을 실행합니다.
2. Supabase Auth에서 Anonymous Sign-ins를 활성화합니다.
3. `.env.example`의 변수 이름을 기준으로 배포 환경에 프로젝트 URL과 키를 설정합니다.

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
