# TTScore 아키텍처

TTScore는 Next.js App Router의 공존 배치와 실용적인 계층 분리를 함께 사용한다. 라우트 전용 화면 코드는 사용하는 라우트 가까이에 두고, 클라이언트와 서버가 공유하는 순수 규칙 및 서버 전용 데이터 접근은 명시적인 경계로 분리한다.

## 선택한 구조

이 구조는 Colocated와 Layered Architecture의 필요한 부분만 적용한다.

- Next.js 라우트와 화면 전용 코드는 `src/app`에 공존 배치한다.
- React나 런타임 환경과 무관한 경기 규칙은 `src/domain` 아래 `room`, `match`, `competition`, `event` 리소스별 디렉터리에 둔다.
- 서버 애플리케이션 처리와 포트는 `src/server` 아래 같은 리소스별 디렉터리에 둔다.
- Supabase 저장, Realtime과 요청 제한 구현은 `src/server/data`에 둔다.
- Tailwind CSS는 UI가 있는 파일에 함께 둔다. 둘 이상의 화면에서 실제로 재사용되는 범용 primitive만 `src/components/ui`로 올린다.
- 기존 `RoomDocumentStore` 포트는 유지하지만 추가 repository, factory 또는 event bus는 만들지 않는다.

Next.js는 특정 폴더 구조를 강제하지 않는다. 이 문서의 경계는 프레임워크 요구가 아니라 TTScore가 일관된 파일 배치와 의존 방향을 유지하기 위해 선택한 프로젝트 규칙이다.

## 디렉터리 책임

| 위치 | 책임 | 대표 예시 |
|---|---|---|
| `src/app/**` | App Router 예약 파일, private Server Action, 라우트 전용 화면·상태·스타일 | `src/app/r/[roomCode]/page.tsx`, `src/app/_actions/room/actions.ts` |
| `src/components/ui/**` | 둘 이상의 제품 UI에서 재사용하는 범용 UI primitive | `src/components/ui/button.tsx` |
| `src/components/ttscore/**` | 여러 라우트가 공유하는 제품 의미 UI와 경기 설정 control | `src/components/ttscore/app-chrome.tsx`, `src/components/ttscore/room-setup/**` |
| `src/domain/{room,match,competition,event}/**` | React, Next.js, Supabase와 Node 서버 API에 의존하지 않는 순수 규칙과 공유 계약 | `src/domain/match/scoring.ts`, `src/domain/room/events.ts` |
| `src/lib/**` | 특정 도메인에 한정되지 않는 클라이언트 안전 공용 유틸리티 | `src/lib/json.ts`, `src/lib/numbers.ts` |
| `src/server/{room,competition,event}/**` | 서버 애플리케이션 서비스, 포트와 조합 | `src/server/room/application-service.ts`, `src/server/room/composition.ts` |
| `src/server/data/**` | Supabase 저장, Realtime과 요청 제한 데이터 접근 구현 | `src/server/data/supabase/room-store.ts`, `src/server/data/realtime/room-publisher.ts` |

## 의존 방향

### 기본 규칙

- `src/domain`은 `src/domain`, `src/lib`만 참조한다.
- `src/lib`은 다른 `src/lib`만 참조한다.
- `src/components`는 `src/components`, `src/domain`, `src/lib`만 참조한다.
- `src/components/ui`는 다른 UI primitive와 `src/lib`만 참조한다. 제품 의미 UI와 라우트 코드를 참조하지 않는다.
- `src/components/ttscore`는 `src/components/ui`, 같은 제품 UI, `src/domain`, `src/lib`만 참조한다.
- `src/server`는 `src/server`, `src/domain`, `src/lib`만 참조한다.
- `src/server`는 `src/app`, `src/components`를 참조하지 않는다.
- 로컬 import와 export는 type-only를 포함해 순환하지 않는다.

### 서버 조합과 데이터 포트

`src/server/room/composition.ts`는 애플리케이션 서비스와 실제 데이터 구현을 연결하는 조합 지점이다. `RoomApplicationService`는 `RoomDocumentStore` 포트에 의존하고, `src/server/data/supabase/room-store.ts`가 이 포트를 구현한다.

```text
Server Action / Server Component
  -> src/server/room/composition.ts
     -> RoomApplicationService
        -> RoomDocumentStore 포트
     -> src/server/data/supabase/room-store.ts 구현
```

애플리케이션 서비스 안에서 Supabase 클라이언트를 직접 만들지 않는다. 데이터 구현을 바꿀 필요가 생기면 기존 포트를 구현하고 조합 지점에서 연결한다.

## 경기방 JSONB 문서 계약

`public.rooms`의 한 행은 typed metadata와 `data` JSONB를 합쳐 경기방 aggregate 전체를 나타낸다. 최신 저장 형식은 v5다. 자주 필터링하거나 상태를 정확히 판별해야 하는 안정 metadata와 대회 소유 관계만 실제 column이며, 나머지 설정·참가자·대진·점수 연산은 JSONB에 둔다.

### `public.rooms` metadata column

| column | 의미 |
|---|---|
| `schema_version` | 저장 형식 버전 |
| `name` | 경기방 표시 이름 |
| `phase` | 방 수명주기 |
| `score_mode` | 결과 기록 방식 |
| `handicap_enabled` | handicap 사용 여부 |
| `schedule_kind` | round-robin 또는 single-elimination |
| `ownership_mode` | standalone 또는 competition-owned |
| `owner_competition_id` | 소속 대회의 내부 식별자(competition-owned만) |
| `owner_competition_view_code` | 상위 대회 공개 링크 snapshot |
| `owner_competition_name_snapshot` | 상위 대회 이름 snapshot |

`room_id`, `revision`, `created_at`, `updated_at`은 기존 운영 column이다. `matchFormat`, `targetPoints`, `winBy`, `handicap.formula`, `handicap.maxHandicap`은 다른 설정에서 안전하게 파생되거나 enabled variant에만 의미가 있으므로 별도 column으로 승격하지 않는다.

v4부터 이 metadata를 JSONB에 중복하지 않고 column을 유일한 SOT로 사용한다. 기존 metadata migration은 대응하는 값을 backfill하며, 안전하게 변환할 수 없는 데이터가 있으면 임의 기본값을 넣지 않고 중단한다.

### v5 JSONB aggregate

`data`는 `settings`, `members`, `matches`, `scoreState`를 중심으로 구성한다. 경기 형식과 점수 규칙처럼 독립적으로 유지해야 하는 설정은 JSONB에 두며, 전역 방 lifecycle 상태인 `archived`도 `settings.archived`에 포함한다. 조건부 설정은 활성화된 경우에만 세부값을 저장한다. 다른 설정에서 결정되는 값은 저장하지 않고 읽는 시점에 파생한다.

`members[]`의 `id`는 UUIDv7 안정 식별자이고 `displayName`과 선택적 `affiliation`은 화면용 의미 필드다. `affiliation`이 비어 있으면 저장하지 않으며, 이름과 소속은 참가자를 식별하는 키로 사용하지 않는다.

writer는 알려진 필드만 canonical 값으로 갱신하고 아직 알지 못하는 확장 필드는 가능한 한 보존한다. 다만 설정 variant가 바뀌면 이전 variant에서만 유효한 필드는 제거한다.

### 안정 식별과 의미 필드

- 참가자와 대진 UUID는 여러 처리 경로에서 같은 논리 개체를 연결하므로 유지한다.
- 참가자 이름은 식별 키가 아니라 `displayName` 값이다. 이름이나 배열 위치로 참가자·대진을 식별하지 않는다.
- `members[]`의 `affiliation`은 선택적 소속 metadata이며 식별자나 중복 판정 기준이 아니다. 같은 이름의 참가자도 서로 다른 UUID로 함께 존재할 수 있다.
- 상태와 진행·결과 데이터는 도메인 의미를 직접 표현하는 범위에서 유지한다.
- 상세 점수 결과와 승자 전용 결과는 서로 다른 shape로 저장하고 혼합하지 않는다.

### 제한적 비정규화

대진에는 참가자 식별자와 대진 시점에 필요한 표시·계산 값을 함께 저장한다. 이는 대진을 독립적으로 표시하고 계산하기 위한 제한적 중복이다.

대진 생성 뒤 참가자 목록·이름·부수 편집이 잠기므로 정상 mutation에서 루트 `members`와 player snapshot이 달라지지 않는다. 저장 경계의 strict 검증도 두 위치의 ID·이름·부수가 정확히 일치하는지 확인한다. 이 잠금 정책을 완화하려면 스냅샷 갱신 또는 과거값 보존 정책을 먼저 별도 결정해야 한다.

### 상태별 대진 구조

대진 UUID, 라운드, 순서, 참가자 스냅샷과 `status`는 모든 상태에서 유지한다. 값이 없는 placeholder만 생략한다.

| 상태 | 추가 저장 필드 | 저장하지 않는 필드 |
|---|---|---|
| `scheduled` | 없음 | `sets`, `draft` |
| `in_progress` | `draft` | `sets` |
| `completed`, `corrected` | `sets` | `draft` |

승자 전용 결과에는 승자 정보만 저장하고 점수 placeholder를 만들지 않는다. 기존 형식의 불필요한 점수 필드는 읽기 과정에서 정규화하며, 점수를 전제로 하는 계산은 상세 점수 결과에만 적용한다.

### create·replace transaction 경계

생성 시에는 경기방 row와 접근 정보를 하나의 transaction으로 저장한다. 수정 시에는 metadata, JSONB와 revision을 하나의 CAS transaction으로 처리한다. 저장 성공 뒤 서버 전용 direct Broadcast가 authoritative snapshot을 전달한다. Broadcast 실패는 DB 저장 실패와 별개의 결과이며, 이미 저장된 DB SOT를 임의로 rollback하지 않는다.

동시 수정이 충돌하면 최신 row를 다시 읽고 변경을 재적용해 이미 저장된 metadata와 확장 필드를 덮어쓰지 않는다.

snapshot과 Realtime payload에는 raw row를 노출하지 않는다. snapshot은 canonical `phase`, `archived`, `scoreMode`, handicap union을 사용하고, 화면용 `scoringRule`만 `matchFormat + pointRule`에서 파생한다. Realtime 설정 변경은 `pointRule`, `scoreMode`, handicap union 전체를 원자적으로 전달하고, `archived`는 authoritative 전체 snapshot에서 동기화한다.

### 버전 호환과 롤백

저장 경계는 버전 1~4를 읽되 버전 5만 쓴다. 버전 5는 경기 상태와 별도로 `scoreState.matches`에 기준값·generation을, `scoreState.operations`에 승인된 불변 연산을 저장한다. 구버전의 진행·완료 점수에서 결정적으로 기준값을 만들며, 미입력과 숫자 0·핸디캡·서브·확장 필드는 유지한다.

점수 migration은 버전 제약과 버전 5의 `scoreState` 제약만 변경한다. 기존 방을 일괄 재작성하지 않으며 단순 조회도 revision이나 JSONB를 변경하지 않는다. 최초 실제 수정에서 metadata·점수 상태·승인 연산·새 revision을 하나의 CAS로 버전 5에 저장한다. Competition 소유권과 schedule kind도 함께 보존한다.

버전 5 쓰기가 시작된 뒤에는 버전 1~4만 아는 앱으로 단독 rollback할 수 없다. 되돌릴 앱도 버전 5와 승인 연산을 읽고 같은 중복 제거 계약으로 써야 한다. 구버전 전체 점수 덮어쓰기 요청은 지원하지 않으며, column이나 승인 ID를 제거해 rollback을 우회하지 않는다.

후보 비교, 저장 크기와 키별 판단의 상세 근거는 [Task #41 JSONB 구조 조사](../mydocs/tech/task_41_jsonb_structure.md)에 남긴다.

## 행사·대회·경기방의 두 트리

TTScore에는 서로 다른 목적의 트리가 있다.

1. 메타 트리는 행사 → 대회 → 경기방의 최대 깊이 3이다. 행사에 등록된 대회와 대회가 생성한 경기방은 생성 시 소유 관계가 고정되며, 하위 화면은 상위의 원본 문서를 읽지 않고 공개 링크와 이름 snapshot만 가진다. 독립 리소스는 나중에 상위에 붙일 수 없다.
2. Competition DSL 실행 트리는 하나의 대회 안에서 경기방 node의 child → parent 결과 흐름을 표현한다. 조별리그, 반복 node, 본선과 결승은 이 내부 트리에서만 연결된다. DSL의 node는 모두 같은 대회의 소유 경기방으로 생성된다.

행사 화면은 대회 공개 snapshot을 모아 현황을 보여 주고, 대회 화면은 자기 DSL·runtime과 자기 소유 경기방을 보여 준다. 경기방 화면은 상위 대회의 이름과 공개 링크 snapshot만 표시한다. 이 단방향 접근 규칙으로 관련 없는 상위부·하위부·단체전을 같은 행사에서 함께 보되 내부 참가자·결과 데이터가 섞이지 않도록 한다.

`/e/[eventCode]`와 `/c/[competitionCode]`는 Server Component에서 access code를 해석하고 초기 snapshot을 만든다. 브라우저는 DSL textarea, 템플릿, 프롬프트 복사와 결과 표시만 담당한다. Server Action은 편집 코드·revision·입력 제한·schema·compiler를 매번 다시 확인한다.

## Next.js 런타임 경계

### App Router 공존 배치

`app` 하위 폴더는 URL 세그먼트를 표현하지만 `page`, `route` 같은 예약 파일이 아니면 공개 라우트가 되지 않는다. 한 라우트에서만 사용하는 컴포넌트, hook, 표시 모델과 브라우저 어댑터는 해당 라우트 폴더에 둔다.

라우팅에 참여하지 않는 구현 폴더는 `_controls`, `_live`처럼 underscore private folder로 표시한다. Next.js에서 private folder는 하위 전체를 라우팅 대상에서 제외하므로, route group을 구조 분류 목적으로 추가하지 않는다.

여러 라우트가 실제로 공유하기 전에는 파일을 `src/components`나 별도 추상화로 올리지 않는다. 공유된 뒤에도 시각 표현은 `src/components/ui`, TTScore 제품 의미는 `src/components/ttscore`, 특정 화면의 기능과 상태는 route-local 코드가 소유한다.

정적·동적이라는 이름의 폴더는 만들지 않는다. 다음 파일명으로 실제 책임과 런타임 경계를 나타낸다.

- `page.tsx`, `layout.tsx`: Server Component 기반 route 조합
- `*-client.tsx`: 브라우저 상태와 이벤트를 시작하는 Client Component 경계
- `*-view.tsx`: props 기반 의미 표현
- `use-*.ts`: React hook
- `*-model.ts`: React와 I/O에 의존하지 않는 화면 모델

### Client Component

`use client`는 해당 파일만이 아니라 값으로 import하는 전체 모듈 그래프를 클라이언트 번들에 포함한다.

- Client Component는 `src/domain`, `src/lib`, `src/components`를 값으로 import할 수 있다.
- Client Component는 `src/server`를 값으로 import하지 않는다.
- `use server` 파일의 Server Action 참조는 Next.js가 제공하는 서버 경계이므로 Client Component에서 import할 수 있다.
- 서버 전용 타입이 클라이언트에도 필요하면 타입 소유권을 `src/domain`의 공유 계약으로 옮긴다. Realtime 이벤트는 `src/domain/room/events.ts`가 이 역할을 한다.

### Server Component와 Server Action

- `page.tsx`, `layout.tsx`는 기본적으로 Server Component로 유지한다.
- 브라우저 상태나 이벤트 처리가 필요한 가장 작은 하위 컴포넌트에만 `use client`를 둔다.
- `/r/[roomCode]/layout.tsx`는 방 진입 시 DB의 초기 `RoomSnapshot`을 한 번 읽고, 모든 하위 route를 `RoomRealtimeProvider`로 감싼다. layout 내부의 탭·경기 route는 DB를 다시 읽지 않고 provider가 소유한 Zustand room snapshot을 사용한다.
- `RoomRealtimeProvider`는 roomCode별 Zustand store와 Realtime 구독 하나를 소유한다. `/r/[roomCode]` 밖으로 나가거나 다른 roomCode로 이동하면 provider가 교체·unmount되어 구독 cleanup이 실행된다.
- Server Action은 외부 POST 진입점으로 보고 입력을 검증한 뒤 `src/server`의 애플리케이션 처리를 호출한다.
- Server Action에서 Supabase 구현 세부를 직접 다루지 않는다.

### 서버 전용 데이터 접근

`src/server/data`의 런타임 데이터 접근 모듈은 `import "server-only"`로 클라이언트 import를 차단한다. 순수 key 계산처럼 서버 API를 사용하지 않는 보조 함수만 명시적인 예외로 둔다.

환경 변수, Supabase Secret Key와 관리자 클라이언트는 `src/server/data` 밖으로 노출하지 않는다.

## 경기방 Realtime 일관성

경기방 상태의 유일한 SOT는 `public.rooms`의 metadata 5개 column, `data`, `revision`을 합친 row다. Realtime은 DB 상태를 대체하는 저장소가 아니라 연결된 화면에 저지연 변경을 전달하는 전송 경로다. DB 저장 RPC는 `realtime.messages`에 mutation event를 insert하지 않으며, 서버 전용 HTTP Broadcast가 Supabase Realtime 채널로 직접 전송한다.

### 상세 점수 연산

상세 점수는 `(matchId, generation, setIndex, player)`별 고정 기준값과 고유 ID를 가진 불변 증감 연산의 합집합으로 계산한다. 동일 ID·동일 내용은 한 번만 반영하고, 같은 ID의 다른 내용은 거부한다. batch의 대상 순서를 정규화하며 같은 셀의 중복 대상은 허용하지 않는다. 방 설정·참가자·대진·서브·winner-only는 이 점수 CRDT에 포함하지 않는다.

- 증감 버튼은 정수 증감을 그대로 고정한다. 직접 정정은 `목표값 - 입력 당시 로컬 표시값`, 초기화는 `0 - 입력 당시 로컬 표시값`이다. 로컬 표시값에는 자신의 아직 승인되지 않은 입력도 포함한다. 서버 CAS 재시도와 병합은 증감을 다시 계산하지 않는다.
- 기준 5에서 독립 `+1/+1`은 7, 10으로의 정정 `+5`와 독립 `+1`은 11, 초기화 `-5`와 독립 `+1`은 1이다. 로컬 `+1`을 먼저 표시한 뒤 10으로 정정하면 `+4`를 생성하여 합계 10이 된다.
- 원래 합계는 `bigint`로 정확하게 계산하고 표시·경기 판정에 전달하는 값만 0~99로 제한한다. JSON에는 안전한 정수 기준값·증감만 저장한다. 0에서 `-1/+1`, 99에서 `+1/-1`은 도착 순서에 무관하게 상쇄된다.
- 동시에 두 기기가 각각 5를 초기화하면 두 `-5`가 합산되어 원래 합계는 -5, 표시는 0이다. 이후 `+1`도 원래 합계 -4, 표시 0이다. 표시 범위 밖의 잔여값을 지우거나 연산마다 자르면 수렴 계약을 깨므로 유지한다.
- 기준값의 미입력 셀과 명시적 0은 구분한다. 기존에 입력된 셀 또는 연산이 대상으로 삼은 셀만 투영하며, 초기화는 필드 삭제가 아닌 숫자 0을 목표로 한다. 서브는 점수 연산과 독립적으로 유지한다.

### 전달·저장 흐름

```text
Client 1
  -> 세부 점수 입력은 UUIDv7 ID·matchId·generation·고정 changes를 만들고
     local optimistic pending을 먼저 적용한다. 이 pending은 revision을 올리지 않는다.
  -> Server Action: origin·rate limit·입력 계약 검증
     -> RoomApplicationService: 편집 권한 확인, durable 승인 ID와 내용 비교
        -> 이미 승인된 동일 연산이면 현재 canonical snapshot 반환
           추가 RPC·점수 증가·revision 증가 없이 종료
        -> 새 연산은 generation·대상 검증 후 typed provisional delta 생성
     -> 서버 전용 direct Broadcast: room:provisional
        -> logical mutation과 모든 CAS retry가 500ms publication budget 하나를 공유한다.
        -> transport 요청 자체의 5초 safety deadline보다 logical budget을 우선한다.
        -> private room:{realtimeKey}의 Client 1·Client 2에 즉시 전달
        -> Client 1은 같은 mutationId의 server echo를 dedupe한다.
     -> RoomApplicationService: 승인 연산 합집합과 기존 경기 판정 투영
     -> replace_room_document RPC
        -> expected revision으로 metadata·점수·승인 ID를 원자적 CAS update
        -> 저장된 canonical row와 새 revision 반환
     -> authoritative mutable snapshot 투영
     -> 서버 전용 direct Broadcast: room:authoritative
        -> private room:{realtimeKey}의 연결된 client에 전달
        -> 승인 ID로 증명된 점수 pending만 제거하고
           나머지 독립 연산은 새 baseline 위에 다시 적용한다.

DB 저장 실패·CAS 충돌
  -> direct Broadcast: room:rejected
     -> provisional pending 변경을 제거하거나 rollback
```

- 모든 공유 mutation은 `src/domain/room/events.ts`의 10개 typed change kind 중 하나를 사용한다. 범용 JSON Patch와 전체 경기방 JSON을 provisional delta로 전송하지 않는다.
- 새 점수 연산의 provisional은 권한·durable ID·generation·대상 검증 뒤 DB commit을 기다리지 않고 전송한다. CAS 충돌 때도 같은 ID·증감을 유지하고 최신 승인 맵과 다시 병합한다. 저장 성공 후에는 RPC가 반환한 row에서 metadata·members·matches·standings·scoreState를 투영한 authoritative 전체 snapshot을 전송한다. 저장 뒤 별도 DB 재조회는 하지 않는다.
- 동일 승인 ID·동일 내용의 재전송은 저장 없이 현재 canonical 상태를 반환하며, 그 뒤의 다른 입력이나 경기 완료를 과거 상태로 되돌리지 않는다. 동일 ID·다른 내용은 provisional과 저장 전에 거부한다. 승인 snapshot은 `archived`도 포함하며, 기존 저장 문서에 해당 값이 없으면 codec이 `false`로 보정한다.
- `room:rejected`는 `conflict`, `storage-failed`, `broadcast-failed`를 구분한다. provisional·rejected·authoritative direct Broadcast와 모든 CAS retry는 logical mutation별 500ms budget을 공유한다. budget 소진 뒤 남은 전송은 즉시 delivery failure로 수렴하지만 DB CAS는 계속하며, 이미 저장된 SOT를 rollback하지 않는다.
- 편집·읽기 전용 URL의 access code는 서로 다르지만 같은 DB room UUID를 `realtimeKey`로 사용한다. 따라서 두 링크는 `room:{realtimeKey}` private 채널 하나를 구독하며 `room:provisional`, `room:authoritative`, `room:rejected` 세 event를 받는다.
- authoritative snapshot에는 접속자별 `access`, `shareUrl`, `shareUrls`와 secret을 넣지 않는다. 클라이언트는 자신의 접속 정보를 보존하고 공통 mutable 상태만 교체한다.
- 브라우저는 anonymous authenticated JWT로 private 채널을 구독하고 receive-only 권한을 가진다. client가 권위 있는 room mutation을 Broadcast로 직접 insert하는 정책은 두지 않는다.
- 점수 연산 ID는 local echo correlation과 DB의 영속 중복 제거에 사용한다. ID만으로 저장 권한이나 승인을 인정하지 않으며, 편집 권한과 서버 canonical snapshot의 승인 맵을 따로 확인한다.
- 운영 Supabase Realtime은 public channel 허용을 비활성화한다.

클라이언트는 승인된 `scoreState`, 자신의 local pending, 타 기기의 remote tentative와 authoritative revision을 분리해 관리한다.

- provisional delta는 mutationId로 중복을 제거하고 화면에 즉시 적용하지만 authoritative revision은 올리지 않는다.
- 점수 pending은 snapshot의 승인 ID·내용으로 정리한다. 같은 경기의 더 높은 revision만으로 독립 local pending을 삭제하지 않으며, generation 변경이나 대상 경기 삭제 때만 오래된 입력을 폐기한다. 과거 revision의 snapshot·canonical 응답은 현재 상태를 후퇴시키지 않는다.
- DB refresh는 아직 승인되지 않은 자신의 연산을 보존하고 승인 증거가 없는 remote tentative를 제거한다. 같은 revision의 DB snapshot도 놓친 rejection을 복구하는 근거다. 따라서 polling은 in-flight local 입력을 지우지 않는다.
- rejected event는 해당 provisional 변경을 제거하고 authoritative baseline 위에서 남은 pending 변경만 다시 적용한다. `conflict`는 같은 logical mutation ID의 retry event를 받을 수 있는 non-terminal 상태다.
- authoritative 적용 시 현재 client의 `access`, `shareUrl`, `shareUrls`는 보존한다. 점수 연산은 승인 ID 규칙으로 rebase하며, 점수가 아닌 `match.updated`의 오래된 full-state pending만 최신 snapshot에 포함된 같은 경기에서 제거한다.
- `broadcast.replay` 설정과 Replay recovery는 사용하지 않는다. 최초 연결과 재연결의 모든 current-generation `SUBSCRIBED`는 coalesced `router.refresh()`를 요청해 load-to-subscribe와 disconnect gap을 DB snapshot으로 닫는다.
- Realtime 상태와 독립된 10초 ±20% foreground polling과 visibility refresh도 DB SOT를 확인한다. polling, visibility, `SUBSCRIBED` refresh는 새 snapshot 또는 bounded release까지 하나의 pending boundary에서 중복 요청을 합친다.
- private channel 연결 attempt는 10초 deadline을 가진다. session, anonymous auth, `setAuth` 또는 subscribe status가 응답하지 않으면 bounded retry lifecycle로 이동하며 late completion은 generation guard가 폐기한다.
- malformed Broadcast payload는 적용하지 않고 raw payload, room UUID와 token 없이 고정 `payload` diagnostic만 보고한다. 뒤따르는 정상 message는 계속 적용한다.
- `/r/[roomCode]` 아래의 setup·현황·경기 입력 화면은 같은 room snapshot을 Zustand에서 읽는다. 경기 입력 화면은 별도 Realtime 채널을 만들지 않는다. 단일 점수 입력은 store의 최신 로컬 투영에서 ID·증감을 고정하고, 세트 편집은 편집을 시작한 원본에서 바뀐 셀만 batch 증감으로 만든다. 전체 상세 점수 덮어쓰기는 사용하지 않는다. Server Action의 canonical snapshot을 공통 store에 먼저 적용하고 initiating UI도 남은 독립 pending을 포함한 투영을 사용한다. 저장 성공과 Broadcast delivery warning은 구분한다.
- 경기 입력 surface는 자신이 적용한 가장 높은 canonical revision을 별도로 기억한다. shared Room revision이 아직 뒤에 있어도 이미 적용한 `R+2`보다 늦게 도착한 `R+1` 응답은 UI에 적용하지 않는다.
- 경기 완료 뒤의 늦은 자동 서브 초기화는 결과·점수·revision을 다시 쓰지 않는다. 명시적 점수 정정은 승인 연산을 추가해 `corrected` 결과와 순위를 함께 다시 판정한다. winner-only와 명시적 서브 변경은 점수 CRDT와 별개의 기존 계약을 유지한다.
- competition-owned Room의 canonical metadata phase가 `setup`, `league`, `completed` 사이에서 실제로 바뀌면 DB commit 뒤 같은 500ms signal로 Competition ownership을 조회하고 `competition.room-updated` invalidation을 Competition topic과 owner Event topic에 전송한다. 점수·멤버·설정처럼 phase가 바뀌지 않는 commit은 parent invalidation을 만들지 않으며, lookup·Broadcast 실패는 Room 저장을 rollback하지 않는다.

### 연산 이력과 전송 크기

승인 ID는 방 수명 동안 보존하며 TTL이나 임의 삭제로 줄이지 않는다. 따라서 반복 입력에 따라 저장 JSONB와 authoritative payload의 크기·처리 비용이 증가한다. 로컬 실제 private 채널에서 2명·1경기·100회 승인 입력을 실행했을 때 JSONB는 1,066→24,850바이트, authoritative event는 1,578→25,439바이트였다. 모든 승인 ID와 각 입력을 유지한 상태에서 수신 및 DB 복구를 확인한 측정값이며, 큰 방의 비용이나 운영 환경의 전송 제한을 대신하지 않는다.

## Event·Competition Realtime 일관성

Event와 Competition의 최종 상태도 각각 `public.events`, `public.competitions`의 JSONB document와 `revision`이다. Realtime payload 자체를 화면 데이터로 사용하지 않고, `{resource, revision, mutation}` strict invalidation event를 받은 브라우저가 `router.refresh()`로 Server Component snapshot을 다시 읽는다.

- Event·Competition DB RPC는 persistence와 CAS만 수행하고 `realtime.messages`를 insert하지 않는다. 저장 성공 뒤 Server Action 경계의 direct HTTP Broadcast publisher가 `event-competition:changed`를 발행한다. Competition payload의 `resource`는 계속 Competition으로 유지하고, event-owned Competition이면 routing option으로 own Competition topic과 owner Event topic에 strict 동일 payload를 병렬 전송한다. transport topic과 owner Event ID는 payload에 넣지 않는다.
- publisher는 모든 topic 요청을 한 AbortController와 1초 deadline으로 묶고 `Promise.allSettled` 뒤 실패를 보고한다. 한 route의 즉시 실패가 다른 route 전송을 취소하지 않으며, caller signal이 이미 abort됐으면 timer나 HTTP 요청을 시작하지 않는다.
- Broadcast 실패는 저장 성공을 rollback하지 않는다. 현재 화면은 다음 Realtime 재구독, foreground polling 또는 visibility refresh에서 Postgres SOT로 수렴한다.
- channel lifecycle은 subscription resource별 generation을 소유한다. session lookup·anonymous sign-in·`setAuth`·subscribe status는 generation별 10초 attempt deadline 하나를 공유한다. 같은 browser client의 concurrent subscription은 anonymous Auth와 `setAuth` in-flight promise를 공유하며 settle 뒤 cache를 비운다. auth·channel 실패 또는 `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`가 발생하면 stale callback을 무효화하고 1초부터 30초까지 exponential backoff로 재구독하며, 한 retry window는 120초로 제한한다.
- retry window exhaustion은 영구 terminal 상태가 아니다. visibility foreground와 browser `online` event가 callable subscription handle의 `resume()`을 호출해 새 generation 하나를 시작하며 dispose 뒤에는 재시작하지 않는다.
- 첫 연결과 재연결의 모든 `SUBSCRIBED`는 DB-backed `router.refresh()`를 요청한다. 이 refresh는 초기 Server Component 조회와 client subscription 사이 및 연결 단절 중 누락된 변경을 닫는다.
- Event 페이지는 `event:{eventId}` topic 하나만 구독하고 Event와 linked Competition revision을 observed resource로 관리한다. Competition 페이지는 `competition:{competitionId}` topic 하나를 구독한다. strict payload parse 뒤 observed resource predicate가 linked Competition만 허용하므로 transport topic과 payload resource가 달라도 unlinked payload는 refresh하지 않는다.
- subscription effect는 revision이 아니라 정렬된 subscription `kind:resourceId` membership에 의존한다. snapshot revision이나 Event roomCounts·Competition node roomPhase aggregate key 변화는 channel을 다시 만들지 않고 refresh completion만 알린다.
- normal mutation은 observed resource의 `event.revision > current.revision`일 때만 refresh한다. `competition.room-updated`는 Room phase edge event라 Competition revision을 증가시키지 않으므로 같은 Competition이면 revision보다 낮거나 같아도 refresh한다.
- `router.refresh()`는 completion promise를 제공하지 않으므로 snapshot revision·aggregate key 변화를 completion signal 하나로 사용한다. pending 중 event는 dirty 하나로 합치고 completion 또는 250ms hard fallback에서 trailing refresh를 정확히 한 번 시작한다. jittered foreground polling은 최종 recovery로 유지한다. 별도 event replay, client delta store 또는 outbox는 사용하지 않는다.
- browser client는 anonymous authenticated JWT로 private channel에 receive-only 접근한다. 현재 RLS는 `room:`, `event:`, `competition:` prefix를 허용하며 topic UUID를 아는 session이 수신할 수 있는 bearer-capability 모델이다. 애플리케이션 table과 client Broadcast insert 권한은 계속 차단한다.
- access code 보유자에게만 topic을 제한하려면 access code 검증 뒤 `auth.uid()`와 resource entitlement를 연결하는 별도 발급·만료 설계가 필요하다. UUID secrecy를 policy authorization으로 오인하지 않는다.
- Next.js 인스턴스는 subscriber 목록, retry queue, 사용자 snapshot을 보관하지 않는다. 브라우저가 Supabase Realtime에 직접 연결하고 모든 durable 상태와 revision은 Postgres에 있으므로 Load Balancer 뒤에서도 sticky session이 필요하지 않다.

## 새 파일 배치 순서

새 파일을 만들기 전에 다음 순서로 판단한다.

1. Next.js 예약 파일이거나 라우팅을 정의하는가?
   - `src/app`의 해당 라우트 세그먼트에 둔다.
2. 한 라우트에서만 사용하는 화면, hook, 표시 모델 또는 브라우저 어댑터인가?
   - 사용하는 `src/app` 라우트의 private folder에 공존 배치한다.
3. 한 라우트에서만 쓰는 Tailwind CSS 화면 배치나 상태별 표현인가?
   - 사용하는 `src/app` 라우트의 private folder에 공존 배치한다.
4. 둘 이상의 제품 UI가 공유하는 focus/disabled/반응형 표현 또는 디자인 primitive인가?
   - `src/components/ui`에 실제 사용처가 요구하는 primitive로 둔다.
5. 여러 라우트가 공유하는 TTScore 의미 UI인가?
   - 자유 형식 Tailwind props 없이 `src/components/ttscore`에서 UI primitive를 조합한다.
6. React와 서버 I/O 없이 실행되는 경기방·경기·대회·행사 규칙 또는 공유 계약인가?
   - `src/domain/{room,match,competition,event}` 중 소유 리소스에 둔다.
7. 도메인과 무관한 범용 클라이언트 안전 유틸리티인가?
   - `src/lib`에 둔다.
8. 저장소 포트, 애플리케이션 흐름 조정 또는 서버 요청 전용 처리인가?
   - `src/server/{room,competition,event}` 중 소유 리소스에 둔다.
9. Supabase, Realtime, 요청 제한 저장 또는 서버 환경 변수에 접근하는가?
   - `src/server/data`에 두고 `server-only`를 적용한다.

하나의 파일이 둘 이상의 책임을 가지면 가장 바깥 I/O를 기준으로 두지 말고, 순수 규칙과 I/O를 분리한다. 새 인터페이스는 대체 구현이나 테스트 포트처럼 실제 경계가 있을 때만 추가한다.

## 실제 배치 예시

- 세트 승리 계산: `src/domain/match/scoring.ts`
- 경기방 순위 계산: `src/domain/room/standings.ts`
- 핸디캡 계산: `src/domain/room/handicap.ts`
- Realtime 이벤트 계약: `src/domain/room/events.ts`
- 방 변경 유스케이스: `src/server/room/application-service.ts`
- 방 저장 포트: `src/server/room/document-store.ts`
- Supabase 저장 구현: `src/server/data/supabase/room-store.ts`
- 폼 입력 해석과 Server Action: `src/app/_actions/room/actions.ts`, `src/app/_actions/room/form.ts`
- 방 route 경계·공유 live 상태: `src/app/r/[roomCode]/layout.tsx`, `src/app/r/[roomCode]/_live/room-live-provider.tsx`, `src/app/r/[roomCode]/_live/room-live-store.ts`
- 방 화면 전용 Realtime 브라우저 어댑터: `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- 공유 버튼: `src/components/ui/button.tsx`
- 공유 제품 shell: `src/components/ttscore/app-chrome.tsx`

## 구조 변경 검증

구조나 import를 바꾼 뒤 최소한 다음 명령을 실행한다.

```bash
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts
pnpm lint
pnpm test
```

`tests/architecture/architecture-boundaries.test.ts`는 다음을 검사한다.

- 계층별 허용 의존 방향
- type-only를 포함한 로컬 import/export 순환
- `use server` 경계를 제외한 클라이언트 값 그래프의 서버 코드 진입
- `src/server/data` 런타임 모듈의 `server-only` 표시
- `src/components/ui`가 제품 의미 UI나 route 코드를 참조하지 않는지
- route 전용 UI는 Tailwind를 같은 파일에 둘 수 있고, 반복되는 표현만 공유 primitive로 올린다.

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
- `static/**`, `dynamic/**`처럼 실제 런타임 경계를 설명하지 못하는 UI 분류 폴더를 만들지 않는다.
- UI primitive 밖으로 자유 형식 `className` 또는 `style` props를 공개하지 않는다.

## 참고

- [Next.js Project Structure](https://nextjs.org/docs/app/getting-started/project-structure)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Data Security](https://nextjs.org/docs/app/guides/data-security)
- [Task #32 구조 조사](../mydocs/tech/task_32_architecture.md)
