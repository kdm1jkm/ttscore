# TTScore 아키텍처

TTScore는 Next.js App Router의 공존 배치와 실용적인 계층 분리를 함께 사용한다. 라우트 전용 화면 코드는 사용하는 라우트 가까이에 두고, 클라이언트와 서버가 공유하는 순수 규칙 및 서버 전용 데이터 접근은 명시적인 경계로 분리한다.

## 선택한 구조

이 구조는 Colocated와 Layered Architecture의 필요한 부분만 적용한다.

- Next.js 라우트와 화면 전용 코드는 `src/app`에 공존 배치한다.
- React나 런타임 환경과 무관한 경기 규칙은 `src/domain`에 둔다.
- 서버 애플리케이션 처리와 포트는 `src/server`에 둔다.
- Supabase 저장, Realtime과 요청 제한 구현은 `src/server/data`에 둔다.
- 기존 `RoomDocumentStore` 포트는 유지하지만 추가 repository, factory 또는 event bus는 만들지 않는다.

Next.js는 특정 폴더 구조를 강제하지 않는다. 이 문서의 경계는 프레임워크 요구가 아니라 TTScore가 일관된 파일 배치와 의존 방향을 유지하기 위해 선택한 프로젝트 규칙이다.

## 디렉터리 책임

| 위치 | 책임 | 대표 예시 |
|---|---|---|
| `src/app/**` | App Router 예약 파일, Server Action, 라우트 전용 화면·상태·어댑터 | `src/app/r/[roomCode]/room-page.tsx`, `src/app/actions/rooms.ts` |
| `src/components/**` | 여러 라우트가 공유하는 UI 구성 요소 | `src/components/ui/button.tsx` |
| `src/domain/**` | React, Next.js, Supabase와 Node 서버 API에 의존하지 않는 순수 경기 규칙과 공유 계약 | `src/domain/tournament.ts`, `src/domain/room-scoring.ts`, `src/domain/room-events.ts` |
| `src/lib/**` | 특정 도메인에 한정되지 않는 클라이언트 안전 공용 유틸리티 | `src/lib/json.ts`, `src/lib/numbers.ts` |
| `src/server/**` | 서버 애플리케이션 서비스, 포트, 조합과 요청 전용 처리 | `src/server/room-application-service.ts`, `src/server/room-document-store.ts`, `src/server/rooms.ts` |
| `src/server/data/**` | Supabase 저장, Realtime과 요청 제한 데이터 접근 구현 | `src/server/data/supabase.ts`, `src/server/data/realtime.ts` |

## 의존 방향

### 기본 규칙

- `src/domain`은 `src/domain`, `src/lib`만 참조한다.
- `src/lib`은 다른 `src/lib`만 참조한다.
- `src/components`는 `src/components`, `src/domain`, `src/lib`만 참조한다.
- `src/server`는 `src/server`, `src/domain`, `src/lib`만 참조한다.
- `src/server`는 `src/app`, `src/components`를 참조하지 않는다.
- 로컬 import와 export는 type-only를 포함해 순환하지 않는다.

### 서버 조합과 데이터 포트

`src/server/rooms.ts`는 애플리케이션 서비스와 실제 데이터 구현을 연결하는 조합 지점이다. `RoomApplicationService`는 `RoomDocumentStore` 포트에 의존하고, `src/server/data/supabase.ts`가 이 포트를 구현한다.

```text
Server Action / Server Component
  -> src/server/rooms.ts
     -> RoomApplicationService
        -> RoomDocumentStore 포트
     -> src/server/data/supabase.ts 구현
```

애플리케이션 서비스 안에서 Supabase 클라이언트를 직접 만들지 않는다. 데이터 구현을 바꿀 필요가 생기면 기존 포트를 구현하고 조합 지점에서 연결한다.

## Next.js 런타임 경계

### App Router 공존 배치

`app` 하위 폴더는 URL 세그먼트를 표현하지만 `page`, `route` 같은 예약 파일이 아니면 공개 라우트가 되지 않는다. 한 라우트에서만 사용하는 컴포넌트, hook, 표시 모델과 브라우저 어댑터는 해당 라우트 폴더에 둔다.

여러 라우트가 실제로 공유하기 전에는 파일을 `src/components`나 별도 추상화로 올리지 않는다.

### Client Component

`use client`는 해당 파일만이 아니라 값으로 import하는 전체 모듈 그래프를 클라이언트 번들에 포함한다.

- Client Component는 `src/domain`, `src/lib`, `src/components`를 값으로 import할 수 있다.
- Client Component는 `src/server`를 값으로 import하지 않는다.
- `use server` 파일의 Server Action 참조는 Next.js가 제공하는 서버 경계이므로 Client Component에서 import할 수 있다.
- 서버 전용 타입이 클라이언트에도 필요하면 타입 소유권을 `src/domain`의 공유 계약으로 옮긴다. Realtime 이벤트는 `src/domain/room-events.ts`가 이 역할을 한다.

### Server Component와 Server Action

- `page.tsx`, `layout.tsx`는 기본적으로 Server Component로 유지한다.
- 브라우저 상태나 이벤트 처리가 필요한 가장 작은 하위 컴포넌트에만 `use client`를 둔다.
- Server Action은 외부 POST 진입점으로 보고 입력을 검증한 뒤 `src/server`의 애플리케이션 처리를 호출한다.
- Server Action에서 Supabase 구현 세부를 직접 다루지 않는다.

### 서버 전용 데이터 접근

`src/server/data`의 런타임 데이터 접근 모듈은 `import "server-only"`로 클라이언트 import를 차단한다. 현재 `rate-limit-key.ts`는 서버 API를 사용하지 않는 순수 보조 함수이므로 예외다.

환경 변수, Supabase Secret Key와 관리자 클라이언트는 `src/server/data` 밖으로 노출하지 않는다.

## 새 파일 배치 순서

새 파일을 만들기 전에 다음 순서로 판단한다.

1. Next.js 예약 파일이거나 라우팅을 정의하는가?
   - `src/app`의 해당 라우트 세그먼트에 둔다.
2. 한 라우트에서만 사용하는 화면, hook, 표시 모델 또는 브라우저 어댑터인가?
   - 사용하는 `src/app` 라우트 폴더에 공존 배치한다.
3. 여러 라우트가 공유하는 UI인가?
   - `src/components`에 둔다.
4. React와 서버 I/O 없이 실행되는 경기방·대회 규칙 또는 공유 계약인가?
   - `src/domain`에 둔다.
5. 도메인과 무관한 범용 클라이언트 안전 유틸리티인가?
   - `src/lib`에 둔다.
6. 저장소 포트, 애플리케이션 흐름 조정 또는 서버 요청 전용 처리인가?
   - `src/server`에 둔다.
7. Supabase, Realtime, 요청 제한 저장 또는 서버 환경 변수에 접근하는가?
   - `src/server/data`에 두고 `server-only`를 적용한다.

하나의 파일이 둘 이상의 책임을 가지면 가장 바깥 I/O를 기준으로 두지 말고, 순수 규칙과 I/O를 분리한다. 새 인터페이스는 대체 구현이나 테스트 포트처럼 실제 경계가 있을 때만 추가한다.

## 실제 배치 예시

- 세트 승리와 순위 계산: `src/domain/tournament.ts`
- 핸디캡 계산: `src/domain/room-handicap.ts`
- Realtime 이벤트 계약: `src/domain/room-events.ts`
- 방 변경 유스케이스: `src/server/room-application-service.ts`
- 방 저장 포트: `src/server/room-document-store.ts`
- Supabase 저장 구현: `src/server/data/supabase.ts`
- 폼 입력 해석과 Server Action: `src/app/actions/rooms.ts`, `src/app/actions/room-form.ts`
- 방 화면 전용 Realtime 브라우저 어댑터: `src/app/r/[roomCode]/supabase-room-realtime.ts`
- 공유 버튼: `src/components/ui/button.tsx`

## 구조 변경 검증

구조나 import를 바꾼 뒤 최소한 다음 명령을 실행한다.

```bash
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts
pnpm lint
pnpm test
```

`tests/architecture-boundaries.test.ts`는 다음을 검사한다.

- 계층별 허용 의존 방향
- type-only를 포함한 로컬 import/export 순환
- `use server` 경계를 제외한 클라이언트 값 그래프의 서버 코드 진입
- `src/server/data` 런타임 모듈의 `server-only` 표시

PR 준비 전에는 `pnpm verify`와 `git diff --check`까지 통과해야 한다.

Supabase 저장, Auth 또는 Realtime 경계를 바꿨다면 Docker Desktop에서 다음 로컬
통합 검증도 실행한다. `.env.local`의 값은 Git에 포함하지 않는다.

```bash
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
```

## 의도적으로 도입하지 않은 구조

- 단일 핵심 도메인을 `features/**`나 `modules/**`로 다시 감싸지 않는다.
- 구현이 하나뿐인 repository interface, factory 또는 event bus를 추가하지 않는다.
- 정리만을 위한 barrel export를 만들지 않는다.
- 라우트 전용 파일을 재사용 가능성만 예상해 `src/components`로 올리지 않는다.
- URL이나 layout 요구가 없으면 route group을 구조 분류 용도로 추가하지 않는다.

## 참고

- [Next.js Project Structure](https://nextjs.org/docs/app/getting-started/project-structure)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Data Security](https://nextjs.org/docs/app/guides/data-security)
- [Task #32 구조 조사](../mydocs/tech/task_32_architecture.md)
