# Task #28 구현계획서 — 행사·대회·경기방 불변 계층과 진행 트리

수행계획서: [`task_28.md`](task_28.md)
GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)

## 확정 용어와 불변조건

- 내부 모델과 우선 사용자 용어는 `행사(Event) -> 대회(Competition) -> 경기방(Room)`을 사용한다.
- 행사, 대회와 경기방은 각각 상위 없이 독립 생성할 수 있다.
- 대회는 `standalone | event_owned`, 경기방은 `standalone | competition_owned` 중 하나로 생성되며 생성 기원과 상위 ID는 영구 불변이다.
- 기존 독립 개체를 상위에 연결하는 attach, 소속 개체를 독립으로 분리하는 detach, 다른 상위로 옮기는 reparent 기능은 API·UI·저장 함수 모두에 만들지 않는다.
- 상위가 소속 하위를 만들 때만 관계가 생긴다. 행사 서비스는 새 대회를, 대회 서비스는 새 경기방을 생성할 수 있다.
- 하위는 상위 ID, 읽기 전용 링크와 이름 스냅샷만 안다. 상위 편집 코드, 문서, 참가자, 설정, 결과, revision과 Realtime 채널에는 접근하지 않는다.
- 상위는 소유 관계를 서버에서 검증한 뒤 하위 상태와 결과를 읽을 수 있다. 브라우저가 전달한 하위 ID만 믿지 않는다.
- EventDocument는 소속 대회의 불변 참조·이름 스냅샷·표시 순서만 저장한다. 현재 대회 상태는 조회 시 각 Competition의 최소 요약으로 투영하며 Event revision에 복제하지 않는다.
- CompetitionDocument는 참가 엔트리와 소속 Room 진행 트리의 SOT다. RoomDocument는 경기 대진·점수·결과의 SOT이며 상위 대회 문서를 읽지 않는다.

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 불변 소유권과 행사·대회 저장 기반 | Event/Competition 계약, Supabase 테이블·RLS·불변 owner, 저장 포트 | 독립 생성, 원자적 소속 생성, attach·detach·reparent·IDOR 거부 |
| 2 | 경기방 소유 메타데이터와 토너먼트 방식 | RoomDocument 최신 계약, owner projection, 단일 탈락 대진·진행 | 기존 방 호환, owner 불변, 풀리그·토너먼트 결과 검증 |
| 3 | 대회 참가 배정과 경기방 진행 트리 | Competition tree·advancement, 소속 Room 원자 생성·결과 취합 | 자동 배정, 부모 결과→자식 방, 멱등성·부분 실패·동시 요청 |
| 4 | 행사 묶음과 상위 현황 투영 | 행사 소속 대회 생성·정렬, 하위 요약 조회·Realtime | 관련 없는 대회 격리, Event revision 비전파, 최소 payload |
| 5 | 운영 UI·보안·통합 검증과 공식 문서화 | `/e`, `/c`, Room 연결 표시, `docs/architecture.md` | 전체 사용자 흐름, 읽기/편집 권한, 다중 세션, 전체 검증 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| aggregate·저장·route 공식 기준 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 5에서 최종 구현과 일치하게 갱신 |
| 수행·구현계획 | `mydocs/plans/` | `mydocs/plans/task_28.md`, `task_28_impl.md` | OK | 승인된 범위와 Stage 계약 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_28_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_28_report.md` | OK | Stage 5 승인 뒤 최종 절차에서 작성 |
| 사용자용 운영 가이드 | 이번 task에서 생성하지 않음 | 없음 | OK | 실제 사용 피드백 뒤 별도 task로 판단 |

## Stage 1 — 불변 소유권과 행사·대회 저장 기반

### 사전 확인

- 제품 코드 수정 전에 의존성을 준비하고 `node_modules/next/dist/docs/`의 현재 Next.js 16.2.10 문서에서 App Router project structure, Server Actions, authentication/authorization과 data security 지침을 읽는다.
- 로컬 문서가 없으면 코드 수정을 시작하지 않고 의존성 준비 상태를 먼저 보고한다.
- `security-review` 기준에 따라 입력 검증, bearer access code, IDOR, RLS, rate limit, 오류·로그의 비밀값 노출 여부를 Stage 1 계약에 반영한다.

### 산출물

신규:

- `src/domain/resource-ownership.ts`
- `src/domain/event-types.ts`
- `src/domain/event-document.ts`
- `src/domain/event-events.ts`
- `src/domain/competition-types.ts`
- `src/domain/competition-document.ts`
- `src/domain/competition-events.ts`
- `src/server/event-document-store.ts`
- `src/server/competition-document-store.ts`
- `src/server/event-application-service.ts`
- `src/server/competition-application-service.ts`
- `tests/aggregate-ownership.test.ts`
- `tests/event-document.test.ts`
- `tests/competition-document.test.ts`
- `tests/event-application-service.test.ts`
- `tests/competition-application-service.test.ts`
- `mydocs/working/task_28_stage1.md`

수정:

- `src/server/data/supabase.ts`
- `supabase/schema.sql`
- `scripts/verify-local-supabase.mjs`
- `tests/supabase-schema.test.ts`
- `tests/architecture-boundaries.test.ts`

### 변경 내용

- 공통 소유 계약을 판별 union으로 정의한다.
  - Competition: `{ kind: "standalone" }` 또는 `{ kind: "event_owned", eventId, eventViewCode, eventNameSnapshot }`
  - Room: Stage 2에서 `{ kind: "standalone" }` 또는 `{ kind: "competition_owned", competitionId, competitionViewCode, competitionNameSnapshot }`
- 상위 링크에는 읽기 코드만 포함하고 편집 코드는 넣지 않는다. 이름은 탐색용 생성 시점 스냅샷이며 소유권·권한 판단에 사용하지 않는다.
- `events`, `event_access_codes`, `competitions`, `competition_access_codes` 테이블을 추가한다. 각 document table은 JSONB data, 독립 revision과 created/updated 시각을 가진다.
- `competitions.event_id`, `event_view_code`, `event_name_snapshot`은 모두 null인 standalone 또는 모두 값이 있는 event-owned 조합만 허용한다.
- owner 열은 변경 방지 trigger로 UPDATE를 거부하고 `event_id` 외래 키는 `ON DELETE RESTRICT`를 사용한다. 테이블 직접 권한은 anon/authenticated에서 회수하고 service role RPC만 허용한다.
- standalone Event와 Competition 생성 RPC를 분리한다. Event-owned Competition은 event edit access와 expected Event revision을 검증한 단일 RPC에서 새 Competition·두 access code·Event child reference를 함께 생성한다.
- 기존 Competition을 Event에 넣는 RPC, owner 열 변경 RPC와 detach/reparent 명령은 만들지 않는다.
- EventDocument child reference는 competition ID, view code, name snapshot과 order만 저장한다. 하위 현재 상태·참가자·결과는 복제하지 않는다.
- 저장 포트는 access code로 resource ID와 mode를 찾고, internal ID 조회와 CAS replace를 제공한다. application service는 브라우저가 보낸 eventId/competitionId가 아니라 검증된 edit code에서 write target을 얻는다.
- Event-owned Competition 생성 시 child의 owner ID와 EventDocument child ID가 동일한지 DB transaction과 런타임 parser 양쪽에서 검증한다.
- 이름·설정 입력은 Zod 또는 기존 short-text 규칙으로 길이·문자 범위를 검증하고, SQL은 parameter/RPC만 사용한다.
- 생성 요청에는 기존 분산 rate-limit 저장소를 재사용한다. access code, service key와 전체 입력은 로그·오류·Realtime payload에 기록하지 않는다.
- Realtime receive policy에 `event:%`, `competition:%` private topic을 추가하되 authenticated client insert 권한은 만들지 않는다.

### 검증

```powershell
Test-Path node_modules\next\dist\docs
node --env-file-if-exists=.env --test tests/aggregate-ownership.test.ts tests/event-document.test.ts tests/competition-document.test.ts tests/event-application-service.test.ts tests/competition-application-service.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
pnpm lint
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

- `Test-Path`는 `True`여야 하고 참조한 Next.js 로컬 문서 경로를 단계 보고서에 기록한다.
- Event·Competition standalone 생성과 Event-owned Competition 원자 생성이 성공해야 한다.
- standalone Competition attach, owned Competition detach/reparent, owner 열 직접 UPDATE와 자식이 있는 Event 삭제가 거부돼야 한다.
- view code로 mutation할 수 없고 다른 Event의 edit code+competition ID 조합으로 소속을 위조할 수 없어야 한다.
- 모든 신규 테이블에 RLS, 권한 회수, service-role 전용 함수와 private receive-only Realtime 정책이 적용돼야 한다.
- 실패·충돌 뒤 반쪽 Competition이나 Event child reference가 남지 않아야 한다.
- 로컬 Supabase는 검증 후 종료한다.

### 커밋

```text
Task #28 Stage 1: 불변 소유권과 행사·대회 저장 기반 구현
```

## Stage 2 — 경기방 소유 메타데이터와 토너먼트 방식

### 산출물

신규:

- `src/domain/room-tournament.ts`
- `tests/room-tournament.test.ts`
- `mydocs/working/task_28_stage2.md`

수정:

- `src/domain/room-types.ts`
- `src/domain/room-document.ts`
- `src/domain/room-events.ts`
- `src/domain/room-model.ts`
- `src/server/room-document-store.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/data/supabase.ts`
- `supabase/schema.sql`
- `scripts/verify-local-supabase.mjs`
- `tests/room-document.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-events.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `tests/supabase-schema.test.ts`
- 토너먼트 표시·입력에 직접 필요한 기존 `src/app/r/[roomCode]/**` 파일과 해당 테스트

### 변경 내용

- RoomDocument 최신 schema에 `scheduleKind: "round_robin" | "single_elimination"`과 Room ownership을 추가한다. 기존 `matchFormat`은 세트 형식 의미를 유지한다.
- 기존 v1·v2 방은 `standalone + round_robin`으로 읽고 신규·mutation 저장은 최신 schema만 쓰는 dual-read/single-write 호환을 적용한다.
- `rooms`에 nullable immutable `competition_id`, `competition_view_code`, `competition_name_snapshot` 열을 추가한다. 세 열의 all-null/all-value check, owner UPDATE 차단 trigger와 `ON DELETE RESTRICT`를 적용한다.
- 기존 standalone room 생성 RPC는 owner 열을 항상 null로 만든다. Competition-owned room은 Stage 3의 Competition service 전용 RPC 외에는 생성할 수 없게 DB 함수를 분리한다.
- Room snapshot에는 상위 대회 읽기 href와 이름만 투영한다. Room domain, action과 Realtime subscription은 Competition store/service를 import하거나 호출하지 않는다.
- `single_elimination`은 2명 이상, 2의 거듭제곱이 아닌 인원에 대한 부전승, 안정 match ID, 라운드·슬롯, 승자 전진과 최종 순위를 순수 함수로 생성한다.
- 토너먼트 방의 결과 입력·정정은 기존 세트 검증을 재사용하고 확정 승자가 다음 match slot에 반영되게 한다. 선행 match 미완료 슬롯의 입력을 거부한다.
- Room typed event에 schedule kind와 토너먼트 진행 delta를 추가하되 owner, parent view code와 상위 메타데이터는 변경 event 대상에서 제외한다.
- owner를 변경하거나 기존 방을 Competition에 연결하는 action·UI를 만들지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-tournament.test.ts tests/tournament.test.ts tests/room-document.test.ts tests/room-application-service.test.ts tests/room-events.test.ts tests/room-realtime-mutations.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts tests/client-component-boundaries.test.ts
pnpm lint
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

- 기존 v1·v2 fixture와 standalone 방 생성·풀리그 흐름이 그대로 동작해야 한다.
- Room owner의 attach·detach·reparent와 owner 열 직접 UPDATE가 거부돼야 한다.
- Room client import graph에 Competition server/data 모듈이 들어가지 않아야 한다.
- 2명, 홀수 인원, 부전승, 다중 라운드, 선행 미완료, 결과 정정과 결승 완료를 검증해야 한다.
- 로컬 Supabase는 검증 후 종료한다.

### 커밋

```text
Task #28 Stage 2: 경기방 토너먼트 방식과 불변 소유 메타데이터 구현
```

## Stage 3 — 대회 참가 배정과 경기방 진행 트리

### 산출물

신규:

- `src/domain/competition-tree.ts`
- `src/domain/competition-advancement.ts`
- `tests/competition-tree.test.ts`
- `tests/competition-advancement.test.ts`
- `mydocs/working/task_28_stage3.md`

수정:

- `src/domain/competition-types.ts`
- `src/domain/competition-document.ts`
- `src/domain/competition-events.ts`
- `src/server/competition-document-store.ts`
- `src/server/competition-application-service.ts`
- `src/server/room-document-store.ts`
- `src/server/data/supabase.ts`
- `supabase/schema.sql`
- `scripts/verify-local-supabase.mjs`
- `tests/competition-document.test.ts`
- `tests/competition-application-service.test.ts`
- `tests/room-application-service.test.ts`
- `tests/supabase-schema.test.ts`

### 변경 내용

- CompetitionDocument에 안정 ID를 가진 개인 참가 엔트리, Room node, parent/child edge, 방 생성 설정, 입력 엔트리, 진출 규칙, child room ID·view code·이름 snapshot과 처리한 결과 revision을 정의한다.
- 트리는 cycle, 중복 room, 다중 부모와 Competition이 다른 Room 참조를 거부한다. Room은 자기 트리 위치나 부모 Room 데이터를 저장하지 않고 소유 Competition 링크만 안다.
- Competition edit code로 참가자를 등록·수정·삭제한다. 아직 생성되지 않은 room 입력만 바꿀 수 있고 생성된 room의 참가자 snapshot은 암묵적으로 갱신하지 않는다.
- 예선 노드 설정은 참가 엔트리를 조별 round-robin Room으로 결정적으로 분배한다. 토너먼트 노드 설정은 부모 결과의 순위·승자를 입력으로 single-elimination Room을 만든다.
- Competition-owned Room 생성 RPC는 expected Competition revision을 확인하고 Room·두 access code·불변 owner 열·Competition node를 한 transaction에서 생성한 뒤 Competition event를 발행한다.
- 브라우저가 임의 room ID를 넘겨 결과를 가져오지 못하게 CompetitionDocument node membership과 `rooms.competition_id`를 모두 대조한다.
- 결과 취합은 Room의 completed 상태와 revision을 읽어 기존에 처리한 revision이면 no-op한다. 새 결과만 Competition tree에 반영하고 다음 노드 생성 조건을 평가한다.
- 다음 Room 생성은 idempotency key를 node ID로 고정한다. CAS 충돌, event 재전달과 재시도에서 같은 node room이 둘 이상 생기지 않게 DB unique constraint/RPC로 보장한다.
- 미완료 부모, 진출자 수 불일치, 다른 Competition의 Room, view access, stale revision과 결과 정정 후 정책 불일치는 명시적으로 거부한다.
- Competition Realtime payload에는 참가 엔트리·node 상태·하위 Room link·진출 요약만 넣고 Room 전체 문서, 점수 세트, access edit code를 넣지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/competition-tree.test.ts tests/competition-advancement.test.ts tests/competition-document.test.ts tests/competition-application-service.test.ts tests/room-application-service.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
pnpm lint
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

- 참가 엔트리 자동 분배가 같은 입력에서 항상 같은 Room 구성을 만들어야 한다.
- Room과 Competition node가 원자적으로 생성되고 실패 시 둘 다 남지 않아야 한다.
- 완료 Room 결과가 한 번만 처리되고 동일 요청·event·CAS 재시도에서 다음 Room이 중복 생성되지 않아야 한다.
- 다른 Competition Room ID, 미완료 Room, 위조 parent ID와 view code 요청이 거부돼야 한다.
- Competition-owned Room은 독립으로 분리하거나 다른 Competition으로 이동할 수 없어야 한다.
- 로컬 Supabase는 검증 후 종료한다.

### 커밋

```text
Task #28 Stage 3: 대회 참가 배정과 경기방 진행 트리 구현
```

## Stage 4 — 행사 묶음과 상위 현황 투영

### 산출물

신규:

- `src/server/event-snapshot-projector.ts`
- `tests/event-snapshot-projector.test.ts`
- `mydocs/working/task_28_stage4.md`

수정:

- `src/domain/event-document.ts`
- `src/domain/event-events.ts`
- `src/server/event-document-store.ts`
- `src/server/event-application-service.ts`
- `src/server/competition-document-store.ts`
- `src/server/data/supabase.ts`
- `tests/event-document.test.ts`
- `tests/event-application-service.test.ts`
- `tests/competition-application-service.test.ts`

### 변경 내용

- Event edit code로 새 Event-owned Competition을 생성하고 소속 대회의 표시 순서를 변경할 수 있게 한다. 기존 standalone Competition 선택·가져오기 기능은 만들지 않는다.
- Event child reference의 competition ID와 `competitions.event_id`를 양방향 대조하고 다른 Event 소속 Competition을 조회 목록에 섞지 않는다.
- Event snapshot projector는 child ID로 각 Competition의 이름, phase, room 진행 수와 주의 상태 같은 최소 요약을 읽어 반환한다. 참가자 목록, Room tree, 점수와 결과는 Event snapshot에 포함하지 않는다.
- Competition 변경은 EventDocument와 Event revision을 갱신하지 않는다. Event 화면의 실시간 상태는 각 child Competition의 summary event를 직접 적용하고 Event event로 재발행하지 않는다.
- Event child 순서 변경은 참조 배열의 순서만 바꾸며 owner 관계를 추가·삭제하지 않는다.
- Event-owned Competition의 삭제·분리·이동 API는 제공하지 않는다. 물리 삭제는 하위 존재 시 FK RESTRICT로 막고 이번 task에서는 archive 기능을 도입하지 않는다.
- Event 조회에서 N+1 하위 전체 문서 전송을 피하도록 server-only batch summary 조회를 사용하며 access code와 상세 data는 projection 밖으로 내보내지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/event-document.test.ts tests/event-application-service.test.ts tests/event-snapshot-projector.test.ts tests/competition-application-service.test.ts tests/aggregate-ownership.test.ts tests/architecture-boundaries.test.ts
pnpm lint
git diff --check
```

- 한 Event에서 관련 없는 여러 Competition을 새로 만들고 순서와 현재 요약을 함께 볼 수 있어야 한다.
- Competition 상태 변경 전후 Event revision과 다른 Competition revision·data가 바뀌지 않아야 한다.
- Event snapshot에 참가자, Room tree, 점수, 결과, edit code와 전체 CompetitionDocument가 포함되지 않아야 한다.
- standalone Competition attach, child detach/reparent와 하위가 있는 Event 삭제가 계속 거부돼야 한다.

### 커밋

```text
Task #28 Stage 4: 행사 묶음과 독립 대회 현황 투영 구현
```

## Stage 5 — 운영 UI·보안·통합 검증과 공식 문서화

### 산출물

신규:

- `src/app/actions/event-form.ts`
- `src/app/actions/events.ts`
- `src/app/actions/competition-form.ts`
- `src/app/actions/competitions.ts`
- `src/app/e/[eventCode]/page.tsx`
- `src/app/e/[eventCode]/event-page.tsx`
- `src/app/c/[competitionCode]/page.tsx`
- `src/app/c/[competitionCode]/competition-page.tsx`
- route 전용 행사·대회 control/view/realtime 파일
- `tests/event-competition-form.test.ts`
- `tests/event-competition-ui.test.ts`
- `tests/event-competition-realtime.test.ts`
- `mydocs/working/task_28_stage5.md`

수정:

- `src/app/page.tsx`
- `src/app/new-room-form.tsx`
- `src/app/actions/room-rate-limits.ts`
- `src/app/r/[roomCode]/room-page.tsx`
- `src/app/r/[roomCode]/room-page-header.tsx`
- `src/app/r/[roomCode]/room-view-sections.tsx`
- `src/server/csp.ts`가 신규 연결 경계를 요구하는 경우 해당 파일
- `tests/csp.test.ts`
- `tests/rate-limit.test.ts`
- `tests/client-component-boundaries.test.ts`
- `docs/architecture.md`

### 변경 내용

- 홈에서 행사, 대회와 경기방을 각각 독립 생성할 수 있게 한다. Event 화면에서 만드는 Competition과 Competition 화면에서 만드는 Room만 owned로 생성된다.
- `/e/[eventCode]`와 `/c/[competitionCode]`는 기존 Room처럼 edit/view bearer code를 해석하고 Server Component가 초기 snapshot을 로드한다.
- Event 화면은 소속 Competition 카드와 최소 진행 요약을, Competition 화면은 참가 엔트리·Room tree·각 방 현황·진출과 다음 방 생성 상태를 보여 준다.
- Room 화면은 저장된 상위 Competition 이름과 view 링크만 breadcrumb로 표시한다. breadcrumb 렌더링을 위해 Competition fetch, action 또는 Realtime subscribe를 하지 않는다.
- standalone 개체 화면에는 연결 UI를, owned 화면에는 분리·이동 UI를 노출하지 않는다. 숨김만 믿지 않고 Server Action과 application service에도 해당 명령 자체를 두지 않는다.
- 모든 FormData는 전용 parser/Zod schema로 길이, enum, UUID/access code와 수량 상한을 검증한다. 오류는 사용자용 일반 메시지로 변환하고 stack, service key와 access code를 노출하지 않는다.
- Event·Competition 생성, 참가자 대량 등록, Room 생성·결과 취합과 다음 단계 생성에 IP+resource rate limit을 적용한다.
- edit/view 권한을 mutation마다 서버에서 재검증한다. parent edit code로 child edit code를 브라우저에 반환하지 않고 parent service가 internal ID로 조정한다.
- Realtime parser는 resource kind, code, revision과 최소 typed change를 검증한다. private receive-only 정책을 유지하고 전체 document와 parent edit link를 payload에 넣지 않는다.
- React 기본 escaping을 사용하고 사용자 입력 HTML을 렌더링하지 않는다. 기존 CSP와 request-origin 검증을 유지한다.
- 공식 아키텍처 문서에 세 aggregate, 단방향 상위→하위 조회, 하위 parent snapshot, 불변 owner DB 제약, route, access와 Realtime 경계를 기록한다.
- 다중 세션에서 Event·Competition·Room view/edit 화면을 열어 생성, 자동 배정, 결과 취합, 다음 Room 생성과 요약 갱신을 수동 검증한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts tests/event-competition-realtime.test.ts tests/aggregate-ownership.test.ts tests/event-application-service.test.ts tests/competition-application-service.test.ts tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts tests/rate-limit.test.ts tests/csp.test.ts tests/architecture-boundaries.test.ts tests/client-component-boundaries.test.ts
pnpm lint
pnpm test
pnpm build
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm verify
pnpm audit --prod
git diff --check
git status --short
```

- 행사·대회·경기방을 각각 standalone으로 만들 수 있어야 한다.
- Event 화면에서 만든 Competition과 Competition 화면에서 만든 Room만 owned가 되고 연결 상태가 모든 UI·API·DB 경로에서 불변이어야 한다.
- 하위 화면의 상위 breadcrumb는 저장된 view link·이름만 사용하고 상위 fetch·mutation·subscription을 만들지 않아야 한다.
- view code mutation, 다른 상위의 child ID 주입, stale revision, 과도한 생성 요청과 잘못된 FormData가 거부돼야 한다.
- Event-owned Competition 여러 개의 참가자·Room·결과·revision이 서로 격리돼야 한다.
- 대회 참가 등록→예선 Room 자동 배정→결과 완료→다음 토너먼트 Room 생성→최종 결과 흐름이 두 브라우저 세션에서 수렴해야 한다.
- `pnpm verify`의 lint, 전체 테스트와 production build가 통과해야 한다.
- `pnpm audit --prod` 결과의 production 취약점은 단계 보고서에 기록하고 해결되지 않은 high/critical이 있으면 완료로 처리하지 않는다.
- Supabase와 개발 서버는 검증 후 실행 상태로 남기지 않는다.

### 커밋

```text
Task #28 Stage 5: 행사·대회 운영 UI와 통합 검증 완성
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하거나 커밋하지 않는다.
- 각 단계에서 `security-review` 관련 입력 검증, 권한, IDOR, RLS, rate limit, 비밀값·오류 노출 체크 결과를 단계 보고서에 기록한다.
- Supabase를 사용하는 Stage는 RLS·service-role RPC·private receive-only Realtime과 로컬 통합 검증을 완료한다.
- owner 관계는 application test뿐 아니라 schema/trigger 통합 테스트로도 검증한다.
- 새 route와 UI 파일의 실제 분할이 달라지면 책임과 검증이 같은 범위인지 확인하고 단계 보고서에 기록한다. aggregate 경계, route namespace 또는 문서 위치가 달라지면 구현계획서를 먼저 갱신해 승인받는다.
- 단계 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 커밋

- Stage 1: Event·Competition 저장 기반, owner 불변 schema와 `task_28_stage1.md`
- Stage 2: Room 토너먼트 방식·owner 메타데이터와 `task_28_stage2.md`
- Stage 3: Competition 참가 배정·Room tree·advancement와 `task_28_stage3.md`
- Stage 4: Event 묶음·하위 요약 projection과 `task_28_stage4.md`
- Stage 5: 운영 UI·통합 검증·공식 문서와 `task_28_stage5.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #28 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 ownership schema, access/RLS와 단계 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 Room 최신 문서·토너먼트 결과 계약과 단계 보고서가 승인된 뒤 진행한다.
- Stage 4는 Stage 3의 Competition tree·owned Room 원자 생성·멱등 advancement와 단계 보고서가 승인된 뒤 진행한다.
- Stage 5는 Stage 4의 Event child projection·격리와 단계 보고서가 승인된 뒤 진행한다.
- 최종 결과보고서와 PR 게시 절차는 Stage 5 승인 뒤 `task-final-report` 절차로 진행한다.

## 위험과 대응

- **owner 불변 우회**: owner 변경 API를 만들지 않고 DB trigger, all-null/all-value check, FK RESTRICT와 negative test로 직접 UPDATE·삭제 우회를 막는다.
- **IDOR**: access code에서 write target을 해석하고 parent document membership과 child owner 열을 함께 확인한다. 브라우저의 parent/child ID만으로 조회·변경하지 않는다.
- **편집 권한 누출**: 하위 parent link와 상위 snapshot에는 view code만 저장한다. edit code는 access table과 server-only 흐름 밖으로 내보내지 않는다.
- **여러 aggregate 부분 실패**: owned child 생성과 parent reference 추가를 한 RPC transaction으로 묶고 expected revision, node idempotency key와 unique constraint를 사용한다.
- **이름 snapshot 불일치**: parent 이름은 탐색용 생성 시점 snapshot으로 취급하고 권한·소유권 판단에 사용하지 않는다. 이번 task에서는 cascade rename을 만들지 않는다.
- **Event 결합 확대**: EventDocument에는 child 상태를 저장하지 않고 조회 시 summary projection을 사용한다. Competition 변화가 Event revision이나 다른 Competition에 전파되지 않게 한다.
- **Realtime 구독 증가**: Event 화면은 child summary만 구독하고 전체 Competition·Room 문서를 받지 않는다. 구독 수 상한과 cleanup을 테스트한다.
- **토너먼트 결과 정정**: 이미 자식 Room이 생성된 뒤 부모 결과 정정은 자동 재배치하지 않고 명시적 충돌로 막는다. 후속 운영 정책이 필요하면 별도 task로 분리한다.
- **삭제 수명주기**: owned child가 있는 parent 물리 삭제를 FK RESTRICT로 막고 이번 task에서는 detach 효과가 있는 archive/delete 기능을 추가하지 않는다.
- **범위 크기**: 5개 Stage의 승인 경계를 유지하고 다음 Stage 코드를 미리 수정하지 않는다.

## 승인 요청 사항

- `행사(Event) -> 대회(Competition) -> 경기방(Room)` 용어와 `/e`, `/c`, `/r` route namespace
- Competition과 Room의 `standalone | owned` 생성 기원, immutable owner 열, FK RESTRICT와 attach·detach·reparent API 부재
- 하위에는 상위 view link·이름 snapshot만 저장하고 상위 edit code·문서·Realtime에 접근하지 않는 경계
- EventDocument는 child 불변 참조·순서만 저장하고 현재 상태는 하위 summary projection으로 조회하는 방식
- Competition이 참가 엔트리와 Room tree를 소유하고 owned Room을 원자 생성하며 결과 revision을 멱등 처리하는 방식
- Room의 `scheduleKind: round_robin | single_elimination`과 기존 방의 `standalone + round_robin` 호환
- Stage 1~5의 산출물, 보안 검증, 커밋 메시지와 단계 보고서 승인 의존성
