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

## 경기방 JSONB 문서 계약

`rooms`의 한 행과 `data` JSONB는 경기방 aggregate 전체를 나타낸다. 최신 저장 형식은 `schemaVersion: 2`이며 방 설정, 참가자, 대진, 확정 점수와 진행 초안을 한 문서 안에 중첩한다. Supabase 테이블은 JSONB 내부를 관계형 열로 분해하지 않고 `revision` CAS와 RLS 경계만 담당한다.

### 안정 식별과 의미 필드

- 참가자와 대진 UUID는 Server Action, CAS 재시도, Realtime 및 클라이언트 초안을 같은 논리 개체에 연결하므로 유지한다.
- 참가자 이름은 식별 키가 아니라 `displayName` 값이다. 이름이나 배열 위치로 참가자·대진을 식별하지 않는다.
- `matchFormat`, `phase`, `roundIndex`, `sequenceIndex`, `status`, 점수 객체와 `draft.updatedAt`은 도메인 의미를 직접 표현하므로 유지한다.
- `SetScore`는 `playerAScore`, `playerBScore`, 선택적 `winner` 필드를 가진 객체로 저장한다.

### 제한적 비정규화

대진의 `playerA`와 `playerB`에는 `memberId`, `displayName`, `skillLevel`을 함께 저장한다. 이 참가자 스냅샷은 안정 ID를 제거하는 축약이 아니라 대진 표시와 핸디 계산에 필요한 값을 같은 문서 위치에서 읽기 위한 의도적 중복이다.

대진 생성 뒤 참가자 목록·이름·부수 편집이 잠기므로 정상 mutation에서 루트 `members`와 player snapshot이 달라지지 않는다. 저장 경계의 strict 검증도 두 위치의 ID·이름·부수가 정확히 일치하는지 확인한다. 이 잠금 정책을 완화하려면 스냅샷 갱신 또는 과거값 보존 정책을 먼저 별도 결정해야 한다.

### 상태별 대진 구조

대진 UUID, 라운드, 순서, 참가자 스냅샷과 `status`는 모든 상태에서 유지한다. 값이 없는 placeholder만 생략한다.

| 상태 | 추가 저장 필드 | 저장하지 않는 필드 |
|---|---|---|
| `scheduled` | 없음 | `sets`, `draft` |
| `in_progress` | `draft` | `sets` |
| `completed`, `corrected` | `sets` | `draft` |

```json
{
  "id": "018f0000-0000-7000-8000-000000000011",
  "roundIndex": 1,
  "sequenceIndex": 1,
  "playerA": {
    "memberId": "018f0000-0000-7000-8000-000000000001",
    "displayName": "민수",
    "skillLevel": 7
  },
  "playerB": {
    "memberId": "018f0000-0000-7000-8000-000000000002",
    "displayName": "영희",
    "skillLevel": 9
  },
  "status": "in_progress",
  "draft": {
    "activeSetIndex": 0,
    "sets": [{ "playerAScore": 3, "playerBScore": 4 }],
    "updatedAt": "2026-07-17T00:00:00.000Z"
  }
}
```

### 버전 호환과 롤백

저장 경계는 dual-read/single-write 정책을 사용한다. v1과 v2 문서를 모두 엄격히 읽지만 신규 방과 mutation 결과는 v2만 저장한다. v1 방의 단순 조회는 운영 데이터를 쓰지 않으며 최초 실제 mutation이 CAS에 성공할 때 문서 전체를 v2로 바꾼다. 운영 데이터 일괄 migration은 수행하지 않는다.

v2가 한 번 저장된 방은 v1 전용 애플리케이션에서 읽을 수 없다. 따라서 롤백 대상 버전도 v2 read를 지원해야 하며, v1 전용 버전으로 직접 롤백해서는 안 된다.

후보 비교, 저장 크기와 키별 판단의 상세 근거는 [Task #41 JSONB 구조 조사](../mydocs/tech/task_41_jsonb_structure.md)에 남긴다.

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

## 경기방 Realtime 일관성

경기방 상태의 유일한 SOT는 `public.rooms.data`와 `public.rooms.revision`이다. Realtime 메시지는 DB 상태를 대체하는 저장소가 아니라, 커밋된 변경분을 연결된 화면에 전달하고 짧은 구독 공백을 보완하는 전송 기록이다.

```text
Server Action
  -> RoomApplicationService가 저장 후 authoritative typed change 생성
  -> replace_room_document RPC
     -> expected revision으로 public.rooms CAS update
     -> 새 revision과 typed change를 realtime.messages에 strict insert
     -> 한 transaction으로 commit
  -> private room:{realtimeKey} 구독자가 room:changed 수신
  -> 클라이언트 snapshot에 변경분만 적용
```

- 모든 공유 mutation은 `src/domain/room-events.ts`의 10개 change kind 중 하나를 사용한다. 범용 JSON Patch와 전체 경기방 JSON은 전송하지 않는다.
- RPC는 CAS update와 Broadcast message insert를 같은 transaction에서 수행한다. update가 없거나 message insert가 실패하면 둘 다 커밋하지 않는다.
- 편집·읽기 전용 URL의 access code는 서로 다르지만 같은 DB room UUID를 `realtimeKey`로 사용한다. 따라서 두 링크는 `room:{realtimeKey}` private 채널 하나를 구독한다. event 이름은 `room:changed`이며 기존 envelope의 `roomCode` 필드에는 이 공통 key가 담긴다.
- 브라우저는 anonymous authenticated JWT로 private 채널을 구독하며 `realtime.messages`의 Broadcast select 권한만 가진다. client insert 정책은 두지 않는다.
- 운영 Supabase Realtime은 public channel 허용을 비활성화한다.

클라이언트는 방 단위 revision 하나로 모든 설정·대진·점수·완료 event를 정렬한다.

- `event.revision <= appliedRevision`은 replay·중복·과거 event로 무시한다.
- 바로 다음 revision만 적용하고, 미래 revision은 최대 64개 pending map에 보관한 뒤 DB recovery를 즉시 요청한다.
- recovery snapshot으로 상태를 교체한 다음 snapshot보다 큰 연속 event만 이어 적용한다.
- 첫 Server Component snapshot과 구독 사이의 공백은 최근 5분·최대 25개 private Broadcast replay로 보완한다. replay로 공백을 메우지 못하면 DB recovery가 최종 일관성을 보장한다.

정상 연결 경로에서는 event를 클라이언트 상태에 바로 적용하며 추가 fetch, `revalidatePath`, `router.refresh()`를 호출하지 않는다. DB 전체 snapshot 재조회는 초기 진입, revision 공백, 실제 재연결, 저장 실패 recovery에만 사용한다.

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
