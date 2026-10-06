# Design

## Context

도입 배경과 사용자 승인 범위는 `proposal.md`, 동작 계약은 `specs/room-score-sync/spec.md`를 따른다.

현재 구현에서 확인한 경계는 다음과 같다.

- `scoring.ts`의 `nextDraftScore`는 `step`을 서버 현재값에 더하지만 `set`은 절대값 대입, `clear`는 필드 제거로 처리한다. 이후 `sanitizeDraftSets`가 점수를 0~99로 제한한다.
- `match-display-side.ts`는 정정에 대해 이미 `targetScore - observedScore`를 계산하지만 서버는 `intent: set`에서 그 증감을 사용하지 않는다. 초기화는 `score: null`이고 증감이 없다.
- `use-match-score-sync.ts`는 클릭마다 UUIDv7을 생성하고 local optimistic 입력과 Server Action에 같은 ID를 사용한다. ID는 현재 서버 영속 중복 제거 계약이 아니다.
- `RoomApplicationService.mutateRoom`은 문서를 조회·복제하고 mutation을 다시 실행하는 CAS loop다. `mutateMatch`는 그 전에 방의 쓰기 가능 상태를 확인한다. 중복 승인 요청의 반환은 새 mutation 실행보다 먼저 처리해야 한다.
- `room-live-model.ts`는 같은 경기의 새 authoritative 전체 snapshot을 받으면 더 오래된 `match.updated` pending을 제거한다. DB snapshot 교체도 pending을 모두 제거한다. 이 정책을 점수 연산에 그대로 적용하면 미승인 독립 입력을 잃는다.
- `saveMatchDraft` 및 `_matches/use-match-set-editor.ts`는 상세 세트 전체를 저장한다. 단일 점수 클릭만 전환하면 우회 덮어쓰기 경로가 남는다.
- 저장 문서의 최신 버전은 4이며 DB 제약은 1~4를 허용한다. room 저장, record 변환, Competition 연동과 phase invalidation에 버전 4를 직접 비교하는 분기가 있다.
- 경기 형식·핸디캡·점수 방식 변경은 이미 경기가 존재하면 적용하지 않는다. 대진도 중복 생성이 금지된다. 이 제한을 완화하는 것은 이번 변경의 범위가 아니다.

## Goals / Non-Goals

**Goals:**

- 승인된 점수 상태의 병합에 교환법칙·결합법칙·멱등성을 제공한다.
- 정정·초기화도 사용자 기기의 로컬 표시값 기준 증감으로 고정한다.
- 서버의 durable 승인 상태와 브라우저의 tentative 상태를 분리하고 같은 순수 점수 투영을 사용한다.
- 기존 CAS·private Broadcast·서버 판정을 이용하고 추가 운영 서비스를 만들지 않는다.

**Non-Goals:**

- 방 문서 전체의 CRDT화, peer-to-peer 승인, 클라이언트의 직접 DB 쓰기.
- 오프라인 입력의 영속 큐·자동 재전송, 새로운 재시도 정책, 접속 권한 체계 변경.
- 절대값 reset, reset-wins·add-wins 우선순위, 사용자 시계 기반 마지막 쓰기 승리.
- 대진 재생성이나 경기 존재 후 설정 변경 기능 추가.

## Decisions

### 1. 고유 연산 집합으로 표현하는 가산 점수 CRDT

별도 actor별 누적 카운터 대신 기존 UUIDv7 연산 ID를 키로 하는 불변 연산 집합을 사용한다. actor identity·sequence 유지가 없고 브라우저 재시작 후에도 동일 요청의 중복 제거가 명확하다. 순수 모듈은 `src/domain/room/score-crdt.ts`에 두고 프레임워크나 I/O를 import하지 않는다.

점수 대상은 `(matchId, generation, setIndex, player)`다. 각 경기 세대의 기준 점수 `B`는 고정하고, 승인 연산 맵 `O`는 ID별로 증가만 한다.

```text
operation = { id, matchId, generation, changes: [{ setIndex, player, delta }] }
merge(O1, O2) = union-by-id(O1, O2)
raw(cell) = baseline(cell) + sum(delta of unique operations for cell)
display(cell) = min(99, max(0, raw(cell)))
```

한 점수 클릭도 길이 1인 `changes`로 표현한다. 세트 편집은 고유 ID 하나에 대상별 증감 배열을 묶어 원자적으로 승인한다. 동일 대상이 배열에 중복 등장하지 않게 검증하고 대상 순서를 정규화하여 배열 순서가 달라도 동일 내용임을 비교할 수 있게 한다.

같은 ID에 다른 내용이 있는 입력은 유효한 병합 상태가 아니다. 서버는 이를 거부하고 기존 연산을 유지한다. 서버가 검증·승인한 유효 상태끼리의 합집합은 교환·결합·멱등적이다. revision과 timestamp는 전달·경기 판정용이며 증감의 우선순위를 결정하지 않는다.

기준 점수가 없던 셀은 값 0과 미입력 여부를 구분한다. 기존에 입력된 셀 또는 신규 연산이 대상으로 삼은 셀만 점수 필드로 투영한다. 0으로의 명시적 입력·초기화는 숫자 0을 남기고 경기 기록 삭제로 해석하지 않는다. 초기 서버 선택은 기존 서버 권위 로직으로 유지하며 점수 CRDT의 일부가 아니다.

새 scheduled 경기의 첫 세트는 기존 시작 점수(0:0 또는 핸디캡)를 고정 기준값으로 둔다. 이후 세트의 기존 0:0 초기화는 generation별 선택적 `startingScores` 기준값으로 보존하며, 연산 대상이나 서브 입력이 해당 세트를 실제로 만들 때만 투영한다. 이미 존재하는 구버전 partial 세트의 없는 셀에는 이 기본값을 채우지 않는다. 아직 사용하지 않은 미래 세트를 미리 투영하지 않아 완료 결과의 세트 수를 유지하고, 서브 변경으로 승인 기준값을 수정하지 않는다.

### 2. 정정·초기화를 연산 생성 시점에만 변환

브라우저가 요청을 만드는 순간 pending을 포함한 현재 로컬 표시값 `L`을 읽는다.

- 증감 버튼: 요청한 정수 `delta` 그대로 사용한다.
- 직접 정정: `delta = target - L`.
- 초기화·점수 지우기 입력: `delta = 0 - L`.

이후 optimistic 적용, Action 요청, 서버 CAS 재실행, pending rebase는 같은 고정 증감을 사용한다. 최신 snapshot에 맞춰 증감을 다시 계산하지 않는다. 연속 클릭은 오래된 React render closure의 점수가 아니라 live store의 현재 투영에서 `L`을 읽는다.

새 서버 계약은 연산 ID·generation·대상별 증감을 필수로 받는다. 절대값 `score`, `intent`, `observedScore`를 서버 저장의 별도 연산으로 유지하지 않는다. 기존 단일 점수 타입과 Action·port 호출자를 이행하고 obsolete setter·clear 분기는 제거한다. UUIDv7은 중복 식별자일 뿐 권한이나 시간순 판정 근거가 아니다.

세트 편집에서는 편집 대상으로 캡처한 로컬 점수 원본을 수정값과 별도로 보존한다. 저장 버튼을 눌렀을 때 대상별 `target - capturedLocal`을 계산하고 하나의 연산을 만든다. 원본을 서버 최신값으로 교체하거나 편집 폼 전체를 덮어쓰지 않는다. 편집하지 않은 점수는 연산 대상에 넣지 않으며 서브 편집과 winner-only 입력은 기존 별도 계약을 유지한다.

### 3. 합산 전에 clamp하지 않는다

개별 증감 적용마다 clamp하면 기준 0에서 `-1, +1`과 `+1, -1`의 결과가 달라진다. 따라서 원래 합계와 연산은 보존하고 표시·기존 경기 규칙에 전달하는 투영만 0~99로 제한한다. 기존 sanitizer를 연산 상태 자체에 적용하지 않는다.

기준값과 증감은 유효한 정수로 검증하고 합계는 정확한 정수 연산으로 계산한다. 정밀도 손실이 가능한 부동소수점 합산을 사용하지 않는다. 내부 합계는 필요하면 `bigint`로 계산하고, JSON에는 기존 숫자 범위의 기준값·증감만 저장하며 clamp 후 숫자로 투영한다.

이 정책에는 숨겨진 범위 밖 합계가 있다. 예를 들어 두 기기가 각각 로컬 5를 초기화하면 두 `-5`가 합산되어 원래 합계는 -5이고 표시값은 0이다. 이후 `+1`은 원래 합계 -4이므로 여전히 0을 표시한다. 이는 독립 증감을 모두 보존하는 결과이며 연산을 삭제하거나 기기별로 값을 잘라 해결하지 않는다.

### 4. 버전 5 문서에서 승인 상태를 한 번에 저장

최신 도메인·저장 문서 버전을 5로 올리고 최상위에 점수 CRDT 상태를 추가한다. 버전 4의 경기 형식·schedule·ownership 정보를 그대로 유지한다. 상태에는 경기별 generation·기준 셀과 방 전체 승인 연산 맵을 둔다. 경기 `draft`나 최종 `sets`와 별도로 두어 `scheduled`, `in_progress`, `completed`, `corrected` 상태 교체가 연산 이력을 삭제하지 못하게 한다.

기존 `draft`·`sets`는 서버 판정과 기존 화면 계약을 위한 파생 투영으로 유지한다. 저장 전 투영을 다시 계산하고 두 표현의 일치와 유효한 대상 참조를 검증한다. CRDT 상태를 unknown extension으로만 보존하는 것은 검증과 mutation 중에 사라질 위험이 있어 사용하지 않는다.

- 신규 상세 경기의 generation은 고유 경기 ID를 초기 세대 식별자로 사용하고 기준값을 확정한다. 핸디캡 초기값은 기준값에 한 번만 넣는다.
- 버전 1~4는 기존 codec으로 읽은 최종 점수·draft·상태에서 같은 generation과 기준값을 결정적으로 구성한다. 읽을 때마다 새로운 난수 generation을 만들지 않는다.
- 기존 room row를 읽는 것만으로 DB를 쓰지 않는다. 최초 새 계약 저장 시 기준값·연산·파생 점수를 같은 CAS로 버전 5에 기록한다.
- 폐기된 경기의 미승인 입력은 거부한다. 기존 제한 때문에 현재 설정 변경은 경기 없는 상태에서만 가능하다. 일반 점수 정정·초기화·자동 완료는 세대를 바꾸지 않는다.
- 승인 ID·내용은 방이 존재하는 동안 유지한다. 단순 초기화, 경기 완료, 클라이언트 dedupe cache 만료로 삭제하지 않는다. 연산 압축·TTL은 도입하지 않는다.

`records.ts`, `room-store.ts`, `competition-store.ts`, room phase invalidation 등 버전 4의 최신 metadata 분기를 버전 5까지 포함하도록 함께 이행한다. 기존 버전 decode는 데이터 읽기·전환에만 사용하고 구버전 상세 쓰기의 호환 shim은 남기지 않는다.

### 5. 권한 검증 후 durable 승인 조회, 미승인 연산만 CAS 합집합

처리 순서는 다음과 같다.

```text
Action validation + existing origin/rate-limit checks
  --> requireRoomWriteTarget
  --> load/decode current document
  --> lookup durable operation id
      same payload: return current canonical result without write
      different payload: reject without broadcast
      absent: validate current room/match/generation and score mode
  --> union fixed operation into score state
  --> project scores and run existing match decision
  --> provisional operation broadcast
  --> CAS store operation + score projection + resulting room changes
      conflict: reload and repeat with the same operation
      success: canonical response + authoritative broadcast
```

기존 승인 중복 반환은 편집 권한 검증 후에 수행하고, 경기 자동 완료 또는 방 완료를 새 입력 허용으로 오인하지 않는다. 중복 요청은 상태를 변경하지 않고 현재 canonical 결과를 반환한다. 미승인 요청은 기존 방 쓰기 가능 조건과 점수 대상 유효성 검사를 그대로 받는다.

순수 점수 생성 후 기존 `persistMatchDraftDecision`에 투영을 전달하여 경기 완료·정정·순위·토너먼트 진출 규칙을 유지한다. CRDT 병합은 이 파생 처리를 브라우저에 승인시키지 않는다. 서브·winner-only 변경은 기존 mutation 경로를 유지하되 승인 점수 상태를 유실하지 않는다.

모든 CAS 시도와 provisional·authoritative·rejected 전달은 기존 publication budget을 유지한다. Broadcast 실패는 저장 성공을 취소하지 않는다. 서버 프로세스 메모리 cache나 클라이언트의 seen ID를 영속 중복 제거 근거로 삼지 않는다.

### 6. 연산 단위 provisional과 승인 집합을 포함한 canonical 상태

상세 점수 provisional에 전체 `match.updated`를 사용하는 대신 typed 점수 연산 change를 추가한다. `events.ts`의 strict 계약, snapshot projector, room snapshot과 `MatchDraftSaveResult`에 점수 세대·기준값·승인 연산 정보를 함께 투영한다. 최종 상태로 인한 bracket·room metadata 변경은 기존 authoritative 전체 snapshot으로 전달한다.

클라이언트는 다음을 분리한다.

- DB 또는 canonical 서버 응답으로 승인된 기준값·연산 집합.
- 자신의 in-flight 요청에 해당하는 local pending 연산.
- 다른 기기의 provisional 연산으로만 관측한 remote tentative 상태.

화면은 승인 집합과 유효 pending 연산의 합집합을 투영한다. 동일 ID의 서버 echo는 추가 득점이 아니다. canonical snapshot에 포함된 ID만 승인·정리하고, 동일 경기의 더 높은 revision이라는 이유로 아직 포함되지 않은 local pending을 버리지 않는다. 해당 경기 generation이 바뀌거나 대상이 폐기되면 이전 pending을 제거한다.

DB refresh는 검증된 승인 상태를 교체하고 승인 ID를 정리한다. 아직 진행 중인 local 요청은 유지·rebase하며, canonical 증거가 없는 remote tentative 상태는 authoritative DB 교체 때 제거하여 놓친 rejection을 복구한다. CAS conflict rejection은 기존 non-terminal 의미를 유지하고 최종 저장 실패는 해당 pending만 제거한다. 연결·polling·visibility refresh lifecycle 자체는 바꾸지 않는다.

`use-match-score-sync.ts`와 세트 편집기는 canonical 결과를 live store에도 적용하여 initiating UI와 공통 화면의 승인 상태를 일치시킨다. 기존 highest-applied revision guard를 유지하고 더 오래된 응답으로 점수나 세대를 후퇴시키지 않는다. snapshot과 연산에 access code·JWT·share URL을 넣지 않고 접속자별 정보는 기존처럼 보존한다.

### 7. 범용 협업 라이브러리 대신 작은 도메인 모듈

이번 상태는 숫자 증감의 불변 합집합이다. 범용 문서 CRDT·별도 provider·WebSocket 서비스는 현재 저장 및 권한 경계를 바꾸고 본질적인 영속 승인·재전송 문제를 대신 해결하지 못하므로 추가하지 않는다. 새 repository, factory, event bus도 만들지 않는다. 필요 데이터만 순수 도메인 계약과 기존 room store에 추가한다.

## Risks / Trade-offs

- 연산 이력과 authoritative payload가 입력 횟수에 비례해 증가한다 → actor metadata 없이 ID·대상·증감만 저장하고 기존 요청 제한을 유지한다. 대표 규모의 실제 방에서 DB 문서·Broadcast 크기를 측정한다. 방이 살아 있는 동안 dedupe 이력을 삭제하는 압축은 하지 않는다.
- 두 번의 초기화·범위 초과 입력은 눈에 보이지 않는 음수·초과 합계를 남길 수 있다 → 표시값과 원래 합계를 구분하고 경계 회귀 검증을 유지한다. 이 부작용을 숨기기 위해 순서 의존 clamp나 별도 reset 규칙을 넣지 않는다.
- 초기화가 점수 필드를 없애지 않으므로 기존 clear 기반 경기 상태 전환이 달라진다 → 숫자 0 입력으로 처리하고 방·경기 기록 삭제의 의미를 혼합하지 않는다. obsolete 상세 clear 계약과 해당 기대값 테스트를 제거한다.
- 기존 전체 snapshot 정리가 미승인 입력을 잃거나 두 번 적용할 수 있다 → 승인 ID 증거와 local/remote pending 구분으로 정리하고 동일 경기의 독립 연산·DB refresh·역순 응답을 검증한다.
- 자동 경기 완료가 다른 입력보다 먼저 발생할 수 있다 → CRDT 보장은 동일하게 승인된 연산 집합의 점수 수렴에 적용한다. 기존 서버 권위의 방 종료·대진 진출 제약을 자동 완화하지 않고 완료·정정과 동시 입력 경로를 실제로 검증한다.
- 버전 4를 직접 비교하는 metadata 분기가 소유권 정보를 놓칠 수 있다 → room·Competition record 변환·phase invalidation을 함께 전환하고 소유 경기방 회귀를 확인한다.
- 구버전 클라이언트·서버가 버전 5 상태를 덮어쓸 수 있다 → 새 상세 쓰기 계약을 필수화하고 구버전 상세 요청을 재조회 안내와 함께 거부한다. 버전 5 쓰기 허용 전 모든 서비스 인스턴스를 교체한다.

## Migration Plan

1. 구현 단계에서 관련 Next.js 로컬 가이드와 exported 계약의 references를 확인한 뒤 순수 CRDT·새 쓰기 계약·문서 버전 5 지원을 추가한다. 기존 데이터 decode와 상세 점수 호출자는 같은 변경에서 모두 이행한다.
2. 신규 SQL migration과 `supabase/schema.sql`에서 버전 5 및 기존 typed metadata 제약·생성/저장 RPC를 일치시킨다. 새 앱이 구버전 문서를 읽어 결정적으로 seed할 수 있게 하며 일괄 점수 재작성은 하지 않는다.
3. 실제 DB에 적용하기 전 복구 가능한 백업을 확보한다. 배포 시 쓰기를 중지하고 DB migration과 전체 앱 인스턴스 교체를 완료한 뒤 재개한다. 오래된 열린 화면의 상세 쓰기는 거부하여 재조회하게 한다.
4. 기존 로컬 Supabase 환경에서 구버전 데이터 전환, 단일·batch 연산, 두 편집 화면·읽기 화면, 응답 유실 후 동일 요청 재전송, CAS 충돌, 재연결·DB refresh, 경기 완료·순위를 확인한다. 검증 서버와 브라우저는 종료한다.
5. 버전 5 쓰기 전에는 앱과 제약을 되돌릴 수 있다. 쓰기 후 구버전 앱만 배포하면 연산 이력이 유실될 수 있으므로 단독 rollback은 금지한다. 쓰기를 멈추고 수정 배포하거나 앱·DB를 함께 사전 백업으로 복원한다. 운영 데이터의 파괴적 다운그레이드를 자동 실행하지 않는다.
