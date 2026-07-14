# TTScore

탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면, 현황표와 순위를
실시간으로 공유하는 Next.js 앱입니다.

## Stack

- Next.js 16 App Router
- React 19
- Zustand 5 room snapshot/live draft store
- Supabase Database + private Realtime
- 계정 없는 링크 기반 경기 운영

## Supabase 설정

1. Supabase 프로젝트를 만들고 SQL Editor에서 `supabase/schema.sql`을 실행합니다.
2. Supabase Auth에서 Anonymous Sign-ins를 활성화합니다.
3. `.env.example`을 `.env.local`로 복사하고 프로젝트 값을 설정합니다.

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-key
SUPABASE_SECRET_KEY=sb_secret_your-key
TTSCORE_TRUST_PROXY=false
NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=your-stable-encryption-key
```

Secret Key는 서버 전용이며 `NEXT_PUBLIC_` 접두사를 붙이면 안 됩니다.
테이블은 RLS로 보호되고, 브라우저는 private Realtime 이벤트를 수신할 권한만
가집니다. 룸 문서 저장과 요청 제한은 모두 Supabase RPC로 처리합니다.

배포 환경에서 Infisical을 사용하는 경우 위 값을 secret으로 등록하고 배포
플랫폼에는 범위가 제한된 `INFISICAL_TOKEN`만 설정합니다.

## 실행

```bash
pnpm install
pnpm dev
```

Infisical 환경으로 개발하려면 `pnpm dev:infisical`을 사용합니다. 운영 빌드와
실행은 각각 `pnpm build`, `pnpm start`이며 Infisical을 통해 환경값을 주입합니다.
외부 secret 주입 없이 컴파일만 확인하려면 `pnpm build:check`를 사용합니다.

## 검증

```bash
pnpm lint
pnpm test
pnpm build:check
pnpm verify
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
