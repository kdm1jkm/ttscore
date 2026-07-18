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

### 1. 개발 실행

로컬에서 앱과 Supabase를 함께 실행합니다. 처음 한 번은 Docker Desktop이 필요합니다.

```bash
pnpm install
pnpm env:local
pnpm supabase:up -- -p ttscore-supabase-1
pnpm supabase:verify
pnpm dev
```

개발이 끝나면 같은 project명을 사용해 로컬 Supabase를 내립니다.

```bash
pnpm supabase:down -- -p ttscore-supabase-1
```

로컬 환경값, worktree별 project명, 포트와 데이터 수명은
[배포와 Supabase migration](docs/deployment.md)을 참고하세요.

### 2. 로컬 최종 확인

production build와 `start` 서버를 로컬 Supabase와 함께 확인할 때 사용합니다.

```bash
pnpm local:final -- {task번호}
```

이 명령은 build, Supabase 실행, 앱 실행과 종료 후 정리를 한 번에 처리합니다. 현재
`local/task{번호}` 또는 `publish/task{번호}` branch에 있다면 task 번호를 생략할 수도
있습니다.

### 3. 실제 Supabase를 사용하는 운영 실행

배포 환경에 `.env.example`의 Supabase URL·Publishable Key·서버 전용 Secret Key를
등록한 뒤 실행합니다. Secret Key에는 `NEXT_PUBLIC_` 접두사를 붙이지 않습니다.

```bash
pnpm build
pnpm start
```

운영 migration, Auth·Realtime 설정, 백업과 배포 순서는
[배포와 Supabase migration](docs/deployment.md)을 따릅니다.
운영 schema 변경은 저장소의 `supabase/migrations/`를 통해 적용하며, 운영 schema는 SQL Editor나 Table Editor에서 직접 변경하지 않습니다.

## 기술 스택

- Next.js 16 App Router
- React 19
- Zustand 5
- Supabase Database와 private Realtime
- 계정 없는 링크 기반 경기 운영

## 더 읽기

- [TTScore 아키텍처](docs/architecture.md)
- [배포와 Supabase migration](docs/deployment.md)
