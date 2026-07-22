# Task #28 구현계획서 — 불변 메타 트리와 DSL 기반 대회 진행 트리

수행계획서: [`task_28.md`](task_28.md)
GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)

## 확정 구조

### 메타 소유 트리

- `행사(Event) -> 대회(Competition) -> 경기방(Room)`의 최대 깊이 3 구조다.
- 행사, 대회와 경기방은 각각 standalone으로 생성할 수 있다.
- Competition은 `standalone | event_owned`, Room은 `standalone | competition_owned`로 생성되며 owner와 생성 기원은 영구 불변이다.
- attach, detach와 reparent 기능은 API·UI·DB 함수 모두에 만들지 않는다.
- 하위는 상위 ID, 읽기 링크와 이름 snapshot만 알며 상위 편집 코드·문서·권한·Realtime에 접근하지 않는다.

### 대회 내부 진행 트리

- CompetitionDocument가 같은 Competition 소속 Room node의 내부 위계와 결과 흐름을 소유한다.
- 모든 node Room의 DB owner는 동일 Competition이다. 내부 parent/child 관계는 메타 트리 깊이나 Room owner를 바꾸지 않는다.
- 포함 방향은 최종 토너먼트 같은 상위 node가 조별리그 node를 `children`으로 갖는다. 실행·결과 방향은 child 결과가 parent 참가 입력으로 올라간다.
- 내부 트리는 JSON 기반 `Competition DSL v1`을 검증·컴파일해 생성한다. Room 자체는 CompetitionDocument나 다른 Room 데이터를 읽지 않는다.

### Competition DSL v1

- canonical 입력은 UTF-8 JSON object다. YAML, 임의 plain-text 문법과 실행 가능한 표현식은 v1에서 지원하지 않는다.
- 최상위 필드는 `dslVersion`, `root`만 허용하고 unknown key를 거부한다.
- Room node는 `key`, `kind`, `slots`, 선택적 `repeat`, `participants`, `children`만 가진다.
- `kind`는 `round_robin | single_elimination`이다. 이름·설명, 참가 정원·실제 참가자, 세트 형식, 상세 점수와 핸디캡은 DSL에서 제외한다.
- `slots`는 구조적 자리 수이며 executable node에서 필수다. single elimination은 2 이상인 2의 거듭제곱, round robin은 2 이상이어야 한다.
- `repeat`가 1보다 크면 node는 반복 template이 된다. compiler는 template key를 virtual reference로 유지하면서 `key-01`부터 확장된 node를 만들고 확장 node 수 상한을 적용한다. v1에서는 repeat 안에 또 다른 repeat를 넣지 않는다.
- participant source는 `competition_entries` 또는 `room_result`다. selector는 `all`, `balanced_partition`, `rank`, `rank_per_repeat`, `winner`의 구조화된 종류만 허용한다.
- `balanced_partition`은 partitionCount·partitionSize·partitionIndex와 `emptyPolicy: allow | reject`를 가진다. partitionIndex는 숫자 또는 반복 node 내부의 `repeat_index` 구조 토큰이다.
- `rank_per_repeat`는 반복 virtual reference에서 각 반복 Room의 같은 positions를 선택한다. 일반 `rank`는 반복되지 않은 Room reference에서만 사용한다.
- `room_result` source는 현재 node의 descendant key 또는 descendant repeat template key만 참조할 수 있다. compiler는 포함 edge와 결과 source edge를 별도로 검증하고 실행 순서를 child-first topological order로 만든다.
- DSL에는 DB ID, UUID, access code, revision, URL, JavaScript, SQL, 정규식, 템플릿 표현식과 임의 코드를 넣을 수 없다. 모든 runtime ID와 링크는 서버가 생성한다.
- draft schema는 template의 `""`, `null`, 빈 positions 같은 미입력 값을 허용한다. executable schema는 필수값과 의미 규칙을 모두 요구한다.
- parser pipeline은 byte limit -> JSON parse -> draft schema -> repeat expansion -> graph invariant·source cardinality·slot capacity semantic 검증 -> canonical IR 순서다.
- canonical IR은 node를 `key`, `kind`, `slots`, `parentKey`, `depth`, 정규화된 sources와 child-first execution order로 평탄화한다. 원본 canonical DSL, `dslVersion`, IR과 hash를 CompetitionDocument에 저장한다.
- 입력 상한은 UTF-8 64 KiB, 확장 node 64개, 내부 깊이 8, repeat 64회, key 40자와 rank 512로 고정한다.
- semantic compiler는 확장 graph의 root 1개·연결성·단일 parent·비순환·고유 key·descendant source를 확인한다. 각 source의 symbolic cardinality와 node slots를 계산하고 source overlap, rank 범위, partition 범위, emptyPolicy, single-elimination slot power-of-two와 parent 입력 수를 함께 검증한다.

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Competition DSL 계약·compiler·template | DSL schema/compiler/IR, 4개 template, prompt generator, 공식 DSL 문서 | draft/executable, 참조·tree, no-eval, 크기·깊이 제한, snapshot |
| 2 | 불변 소유권과 행사·대회 저장 기반 | Event/Competition 계약, Supabase RLS·owner 불변, 저장 포트 | standalone/owned 생성, attach·detach·reparent·IDOR 거부 |
| 3 | 경기방 방식과 compiled 구조 생성 | Room 최신 계약, 토너먼트, IR→Room plan | 기존 방 호환, 같은 owner의 내부 node, 결정적 생성 |
| 4 | 대회 참가 배정·진행·결과 취합 | Competition tree runtime, 원자 Room 생성, advancement | child→parent 결과, 멱등성, 동시 요청·부분 실패 |
| 5 | 행사 묶음과 상위 현황 투영 | Event-owned Competition 생성, summary projection | 관련 없는 대회 격리, Event revision 비전파 |
| 6 | DSL 편집·운영 UI와 통합 문서 | `/e`, `/c`, template/prompt/paste UI, architecture 문서 | 권한·보안, 전체 사용자 흐름, 다중 세션, 전체 검증 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| aggregate·저장·route 공식 기준 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 6에서 최종 구현 반영 |
| DSL 공식 계약 | `docs/competition-dsl.md` | `docs/competition-dsl.md` | OK | Stage 1에서 v1 계약·예시 작성, Stage 6에서 UI 흐름 확인 |
| 수행·구현계획 | `mydocs/plans/` | `task_28.md`, `task_28_impl.md` | OK | 승인 범위와 Stage 계약 |
| 단계 완료 보고 | `mydocs/working/` | `task_28_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋 |
| 최종 결과 보고 | `mydocs/report/` | `task_28_report.md` | OK | Stage 6 승인 뒤 작성 |

## Stage 1 — Competition DSL 계약·compiler·template

### 사전 확인

- 코드 수정 전에 `node_modules/next/dist/docs/`의 현재 Next.js 문서가 존재하는지 확인한다. Stage 1은 순수 domain 중심이지만 이후 Server Action·보안 지침 경로를 보고서에 고정한다.
- `security-review` 기준 중 사용자 입력 검증, 자원 고갈, 오류 노출, no-eval과 외부 LLM 불신 경계를 먼저 적용한다.

### 산출물

신규:

- `src/domain/competition-dsl-types.ts`
- `src/domain/competition-dsl-schema.ts`
- `src/domain/competition-dsl-compiler.ts`
- `src/domain/competition-dsl-templates.ts`
- `src/domain/competition-dsl-prompt.ts`
- `src/server/competition-dsl-hash.ts`
- `tests/competition-dsl-schema.test.ts`
- `tests/competition-dsl-compiler.test.ts`
- `tests/competition-dsl-semantic.test.ts`
- `tests/competition-dsl-templates.test.ts`
- `tests/competition-dsl-prompt.test.ts`
- `tests/competition-dsl-hash.test.ts`
- `docs/competition-dsl.md`
- `mydocs/working/task_28_stage1.md`

### 변경 내용

- Zod strict schema로 `CompetitionDslDraftV1`과 `CompetitionDslExecutableV1`을 분리한다.
- draft는 template placeholder를 허용하지만 JSON 구조, enum과 상한은 지킨다. executable은 null partition·slot과 빈 rank positions를 거부한다. 구조값이 이미 완전한 단일 Room template은 생성 즉시 executable일 수 있다.
- recursive input은 parser에서 depth·node budget을 먼저 계산한 뒤 schema와 semantic validation에 전달한다. stack overflow와 과도한 오류 배열을 막고 최대 오류 개수도 제한한다.
- node key는 `^[a-z][a-z0-9-]{0,39}$`로 제한하고 전체 tree에서 고유해야 한다.
- `balanced_partition`은 competition entries만, `rank`·`rank_per_repeat`·`winner`는 room result만 사용할 수 있게 한다. source key는 descendant여야 하고 자기·ancestor·sibling의 순환 참조를 거부한다.
- compiler는 같은 JSON에서 항상 같은 canonical JSON과 IR을 만든다. `src/server/competition-dsl-hash.ts`가 canonical JSON의 SHA-256 hash를 만들며, Node crypto와 순수 canonicalization을 분리해 client bundle 경계를 지킨다.
- template generator는 최소 다음 4종을 제공한다.
  - `round_robin_only`
  - `single_elimination_only`
  - `groups_to_knockout`
  - `multi_stage_groups_to_finals`
- template은 JSON 문법과 draft schema를 통과하지만 실행 전 채워야 할 구조값은 `null`, 빈 배열로 둔다. executable validation 오류가 UI 필드 경로와 연결될 수 있어야 한다.
- prompt generator는 DSL v1 요약, 상한, 선택한 template, 사용자 요구 입력과 “설명 없이 JSON object만 출력” 제약을 plain text로 만든다.
- prompt 생성은 순수 문자열 조립과 복사 기능만 제공한다. LLM API 호출, 네트워크 요청, API key 입력·저장과 vendor별 SDK는 도입하지 않는다.
- 공식 DSL 문서에 v1 schema 의미, draft/executable 차이, 4개 template, child 포함 방향과 child→parent 결과 방향, 오류와 호환 정책을 기록한다.

### 검증

```powershell
Test-Path node_modules\next\dist\docs
node --env-file-if-exists=.env --test tests/competition-dsl-schema.test.ts tests/competition-dsl-compiler.test.ts tests/competition-dsl-semantic.test.ts tests/competition-dsl-templates.test.ts tests/competition-dsl-prompt.test.ts tests/competition-dsl-hash.test.ts tests/architecture-boundaries.test.ts
pnpm lint
git diff --check
```

- 4개 template이 JSON parse와 draft schema를 통과하고 구조값이 완전한 template은 executable validation도 통과해야 한다.
- 완성된 대표 fixture와 repeat 16·slots 3·partitionSize 3·rank_per_repeat [1,2]·parent slots 32 fixture가 executable validation과 compiler를 통과해야 한다.
- 중복 key, 깨진 descendant source, 자기·ancestor·sibling 참조, 잘못된 selector, unknown key와 cycle이 거부돼야 한다.
- 확장 node 65개, depth 9, repeat 65회, source cardinality·slot 불일치, partition overlap, 중복 rank 선택과 잘못된 emptyPolicy가 거부돼야 한다.
- `eval`, `Function`, dynamic import와 사용자 정규식·표현식을 사용하는 코드가 없어야 한다.
- prompt snapshot에는 template과 안전 제약이 포함되고 access code, 비밀값과 네트워크 호출은 없어야 한다.

### 커밋

```text
Task #28 Stage 1: Competition DSL 계약과 생성 도구 구현
```

## Stage 2 — 불변 소유권과 행사·대회 저장 기반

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
- `mydocs/working/task_28_stage2.md`

수정:

- `src/server/data/supabase.ts`
- `supabase/schema.sql`
- `scripts/verify-local-supabase.mjs`
- `tests/supabase-schema.test.ts`
- `tests/architecture-boundaries.test.ts`

### 변경 내용

- Competition ownership을 `standalone | event_owned`로 저장하고 event-owned에는 event ID, view code와 name snapshot만 둔다.
- `events`, `event_access_codes`, `competitions`, `competition_access_codes` 테이블과 독립 revision을 추가한다.
- `competitions.event_id`와 parent metadata 열은 all-null/all-value check, owner UPDATE 차단 trigger와 `ON DELETE RESTRICT`를 적용한다.
- standalone Event·Competition 생성 RPC와 Event-owned Competition 원자 생성 RPC를 분리한다. 기존 Competition attach와 owner 변경 RPC는 만들지 않는다.
- EventDocument는 child ID·view code·name snapshot·order만 저장하고 현재 상태는 저장하지 않는다.
- CompetitionDocument는 아직 실행되지 않은 DSL draft 또는 승인·compile된 DSL snapshot/IR/hash 상태를 판별 union으로 저장한다.
- DB에 저장하기 전 Stage 1 parser/compiler를 다시 실행하며 브라우저가 보낸 canonical IR, hash, ID와 link를 신뢰하지 않는다.
- access code에서 write target을 구하고 parent membership과 child owner 열을 함께 확인해 IDOR을 막는다.
- 신규 테이블 RLS, anon/authenticated 권한 회수, service-role RPC, private receive-only Realtime과 생성 rate limit을 적용한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/aggregate-ownership.test.ts tests/event-document.test.ts tests/competition-document.test.ts tests/event-application-service.test.ts tests/competition-application-service.test.ts tests/competition-dsl-compiler.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
pnpm lint
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

- Event·Competition standalone 생성과 Event-owned Competition 원자 생성이 성공해야 한다.
- attach·detach·reparent, owner 열 UPDATE, child가 있는 Event 삭제와 다른 Event child ID 주입이 거부돼야 한다.
- 위조 IR/hash와 invalid DSL 저장이 거부되고 서버 compiler 결과만 저장돼야 한다.
- RLS, service-role 전용 RPC와 private receive-only 정책이 검증돼야 한다.

### 커밋

```text
Task #28 Stage 2: 불변 소유권과 행사·대회 저장 기반 구현
```

## Stage 3 — 경기방 방식과 compiled 구조 생성

### 산출물

신규:

- `src/domain/room-tournament.ts`
- `src/domain/competition-room-plan.ts`
- `tests/room-tournament.test.ts`
- `tests/competition-room-plan.test.ts`
- `mydocs/working/task_28_stage3.md`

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
- `tests/room-document.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-events.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `tests/supabase-schema.test.ts`

### 변경 내용

- Room 최신 document에 `scheduleKind: round_robin | single_elimination`과 `standalone | competition_owned` parent snapshot을 추가한다.
- 기존 v1·v2 Room은 `standalone + round_robin`으로 읽고 신규 저장은 최신 schema만 쓰는 dual-read/single-write 호환을 적용한다.
- `rooms`에 immutable competition owner와 parent view metadata 열을 추가하고 check·trigger·FK RESTRICT를 적용한다.
- Room snapshot은 Competition 이름·view href만 표시하며 Competition store/action/Realtime을 호출하지 않는다.
- single-elimination의 안정 match, 부전승, 라운드 승자 전진과 완료 결과를 순수 domain으로 구현한다.
- canonical IR을 Room 생성 plan으로 바꾸는 함수는 child-first order, node key, parent key, schedule kind와 participant source만 반환한다. 이름과 경기 설정은 별도 입력으로 받고 DB ID와 access code는 만들지 않는다.
- 모든 Room plan node의 Competition owner가 같음을 전제로 하고 내부 parent/child를 Room owner나 RoomDocument의 상위 데이터 접근으로 표현하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-tournament.test.ts tests/competition-room-plan.test.ts tests/competition-dsl-compiler.test.ts tests/room-document.test.ts tests/room-application-service.test.ts tests/room-events.test.ts tests/room-realtime-mutations.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
pnpm lint
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

- 기존 Room fixture·독립 생성·풀리그가 회귀 없이 동작해야 한다.
- tournament 2명·홀수·부전승·다중 라운드·결과 정정 경계를 검증해야 한다.
- 대표 DSL의 Room plan이 반복 실행에서 같은 key·kind·order를 만들고 모든 node owner가 하나의 Competition으로 제한돼야 한다.
- Room client graph에서 Competition server/data 접근이 없어야 한다.

### 커밋

```text
Task #28 Stage 3: 경기방 방식과 DSL 구조 생성 구현
```

## Stage 4 — 대회 참가 배정·진행·결과 취합

### 산출물

신규:

- `src/domain/competition-tree.ts`
- `src/domain/competition-advancement.ts`
- `tests/competition-tree.test.ts`
- `tests/competition-advancement.test.ts`
- `mydocs/working/task_28_stage4.md`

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
- 관련 Competition·Room application/schema 테스트

### 변경 내용

- Competition 참가 엔트리를 compiled selector에 따라 leaf Room으로 결정적으로 배정한다.
- Competition runtime tree는 DSL node key, immutable parent/children, participant source, Room 생성 상태, child Room link와 처리한 Room revision을 저장한다.
- 내부 parent/child edge는 승인된 compiled IR에서만 생성하고 실행 시작 뒤 DSL·edge를 수정하지 않는다.
- Competition-owned Room 생성 RPC는 expected Competition revision을 확인하고 Room·access codes·owner·runtime node를 한 transaction에서 만든다.
- child Room 결과를 owner와 membership으로 검증해 parent source에 반영하고 모든 필수 source가 준비됐을 때 parent Room을 생성한다.
- 결과 방향은 child→parent지만 메타 owner는 모든 Room에서 Competition으로 동일하게 유지한다.
- node key를 idempotency key로 사용해 같은 node Room 중복 생성과 같은 Room revision 중복 취합을 막는다.
- parent 생성 후 child 결과 정정은 자동 재배치하지 않고 명시적 충돌로 거부한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/competition-tree.test.ts tests/competition-advancement.test.ts tests/competition-room-plan.test.ts tests/competition-application-service.test.ts tests/room-application-service.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
pnpm lint
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

- 조별리그 children의 결과가 상위 토너먼트 participant source로 정확히 올라가야 한다.
- sibling·ancestor 결과 오염, 다른 Competition Room, 미완료 source와 위조 node key가 거부돼야 한다.
- 동일 요청·event·CAS 재시도에서 node Room이 하나만 생성되고 부분 실패 산출물이 없어야 한다.
- 내부 tree 생성이 Room owner 불변과 메타 depth 3을 변경하지 않아야 한다.

### 커밋

```text
Task #28 Stage 4: DSL 기반 대회 진행 트리와 결과 취합 구현
```

## Stage 5 — 행사 묶음과 상위 현황 투영

### 산출물

신규:

- `src/server/event-snapshot-projector.ts`
- `tests/event-snapshot-projector.test.ts`
- `mydocs/working/task_28_stage5.md`

수정:

- Event domain/store/service와 관련 테스트
- Competition summary projection

### 변경 내용

- Event edit code로 새 owned Competition을 생성하고 child 표시 순서를 바꿀 수 있게 한다. 기존 Competition 가져오기는 제공하지 않는다.
- Event snapshot은 child Competition의 이름, DSL 구조 유형, phase, Room 진행 수와 주의 상태만 batch projection한다.
- Competition 상태·DSL·Room tree 변경은 EventDocument와 Event revision을 갱신하지 않는다.
- Event 화면용 Realtime은 child Competition summary event를 직접 적용하고 전체 CompetitionDocument·DSL·Room 결과를 받지 않는다.
- Event-owned Competition 삭제·분리·이동과 child가 있는 Event 물리 삭제를 금지한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/event-document.test.ts tests/event-application-service.test.ts tests/event-snapshot-projector.test.ts tests/competition-application-service.test.ts tests/aggregate-ownership.test.ts tests/architecture-boundaries.test.ts
pnpm lint
git diff --check
```

- 관련 없는 Competition의 참가자·DSL·Room tree·결과·revision이 서로 격리돼야 한다.
- Event summary에 전체 DSL, 참가자, Room data, 점수와 edit code가 포함되지 않아야 한다.
- Competition 변경 전후 Event revision이 같고 detach/reparent가 계속 거부돼야 한다.

### 커밋

```text
Task #28 Stage 5: 행사 묶음과 독립 대회 현황 투영 구현
```

## Stage 6 — DSL 편집·운영 UI와 통합 문서

### 산출물

신규:

- `src/app/actions/event-form.ts`
- `src/app/actions/events.ts`
- `src/app/actions/competition-form.ts`
- `src/app/actions/competitions.ts`
- `src/app/e/[eventCode]/**`
- `src/app/c/[competitionCode]/**`
- Competition route의 DSL template picker, JSON editor, validation result, prompt copy UI
- `tests/event-competition-form.test.ts`
- `tests/event-competition-ui.test.ts`
- `tests/event-competition-realtime.test.ts`
- `tests/competition-dsl-ui.test.ts`
- `mydocs/working/task_28_stage6.md`

수정:

- 홈·Room 상위 링크·rate limit·CSP·client boundary 관련 파일과 테스트
- `docs/architecture.md`
- `docs/competition-dsl.md`

### 변경 내용

- 홈에서 Event, Competition과 Room을 각각 standalone으로 생성한다. Event 화면과 Competition 화면에서 생성한 하위만 owned가 된다.
- `/e/[eventCode]`, `/c/[competitionCode]`는 edit/view code를 서버에서 해석하고 초기 snapshot을 제공한다.
- Competition 설정 화면에서 4개 template 선택, 빈 draft JSON 생성, 사용자 요구 입력, LLM용 prompt 생성·복사, JSON 붙여넣기, 경로별 오류 표시와 executable 적용을 제공한다.
- JSON editor는 plain textarea 기반으로 시작하고 새 editor dependency를 추가하지 않는다. prompt와 DSL은 클립보드 복사만 하며 외부 네트워크 요청을 하지 않는다.
- 붙여넣기 입력은 client 편의 검증 뒤 반드시 Server Action에서 동일 byte limit·schema·semantic compiler를 다시 통과한다.
- draft 저장과 executable 적용을 구분한다. 실행 시작 뒤 적용 DSL과 internal tree는 잠그고 기존 Room을 재작성하지 않는다.
- Competition 화면은 포함 hierarchy와 child→parent 결과 흐름을 구분해 보여 주고 각 Room 상태·링크·진출자를 표시한다.
- Room 화면은 Competition view link·name snapshot만 표시하며 상위 fetch/action/subscription을 하지 않는다.
- edit/view 권한, IDOR, rate limit, 오류·로그 비밀값, RLS, private receive-only Realtime과 React escaping을 검증한다.
- 공식 architecture에 두 tree와 접근 방향을, DSL 문서에 최종 JSON 계약·template·prompt 사용법·보안 제한·version 호환을 기록한다.
- 두 브라우저 세션에서 template→prompt 복사→외부 출력 가정 JSON 붙여넣기→검증→참가 등록→Room 생성→child 결과→parent 생성→최종 결과를 검증한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/competition-dsl-schema.test.ts tests/competition-dsl-compiler.test.ts tests/competition-dsl-templates.test.ts tests/competition-dsl-prompt.test.ts tests/competition-dsl-ui.test.ts tests/event-competition-form.test.ts tests/event-competition-ui.test.ts tests/event-competition-realtime.test.ts tests/aggregate-ownership.test.ts tests/event-application-service.test.ts tests/competition-application-service.test.ts tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts tests/rate-limit.test.ts tests/csp.test.ts tests/architecture-boundaries.test.ts tests/client-component-boundaries.test.ts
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

- 4개 빈 template, prompt 복사와 JSON 붙여넣기 오류가 keyboard·screen reader로 이용 가능해야 한다.
- client 검증 우회, 64 KiB 초과, malformed JSON, unknown field, 깊이·node 초과와 실행 코드 모양 문자열이 안전하게 거부돼야 한다.
- 앱이 LLM endpoint를 호출하거나 API key를 입력·저장·로그하지 않아야 한다.
- standalone/owned 불변, 하위 상위 접근 금지와 Event 간 격리가 UI·API·DB에서 유지돼야 한다.
- 대표 groups-to-knockout DSL이 child Room 결과에서 parent tournament Room을 한 번만 생성해야 한다.
- `pnpm verify`, Supabase 통합 검증과 production audit 기준을 통과해야 하며 서버는 종료한다.

### 커밋

```text
Task #28 Stage 6: DSL 대회 운영 UI와 통합 검증 완성
```

## 검증

- 각 Stage 검증은 단계 보고서 작성 전에 실행하고 실패 상태를 완료·커밋하지 않는다.
- 각 Stage에서 `security-review`의 입력 검증, 자원 상한, 권한·IDOR, RLS, rate limit, 비밀값·오류 노출 결과를 기록한다.
- DSL fixture·template·prompt snapshot은 공식 `dslVersion: 1` 문서와 함께 변경한다. 호환되지 않는 변경은 같은 v1에 넣지 않는다.
- owner 불변은 application test와 DB trigger 통합 테스트 모두로 검증한다.
- 새 route/UI 파일 분할만 달라지는 것은 단계 보고서에 기록할 수 있지만 DSL 계약, aggregate 경계, 문서 위치와 Stage 범위 변경은 구현계획서를 먼저 갱신해 승인받는다.
- 단계 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 단계 의존성

- Stage 2는 Stage 1 DSL v1·compiler·template·공식 문서와 단계 보고서 승인 뒤 진행한다.
- Stage 3은 Stage 2 ownership·access·저장 경계와 단계 보고서 승인 뒤 진행한다.
- Stage 4는 Stage 3 Room 계약·토너먼트·IR Room plan과 단계 보고서 승인 뒤 진행한다.
- Stage 5는 Stage 4 Competition runtime tree·원자 생성·멱등 advancement와 단계 보고서 승인 뒤 진행한다.
- Stage 6은 Stage 5 Event projection·격리와 단계 보고서 승인 뒤 진행한다.
- 최종 보고서와 PR은 Stage 6 승인 뒤 `task-final-report` 절차로 진행한다.

## 위험과 대응

- **두 트리 혼동**: 메타 owner와 Competition 내부 node parent를 다른 타입·필드·테스트로 분리하고 내부 edge가 owner 열을 바꾸지 못하게 한다.
- **DSL 과잉 표현력**: v1은 JSON tree, 2개 room kind, 2개 source와 4개 selector로 제한한다. arbitrary DAG·expression은 추가하지 않는다.
- **악성·과대 입력**: parse 전 byte 상한, node/depth/key/rank budget, strict schema, 오류 개수 제한과 no-eval 검색·테스트를 적용한다.
- **외부 LLM 환각**: prompt 출력도 불신하고 Server Action에서 동일 compiler를 통과한 executable DSL만 저장·실행한다.
- **draft와 실행 혼동**: 상태를 판별 union으로 저장하고 실행 전에 null·빈 값과 semantic error가 하나라도 있으면 Room을 만들지 않는다.
- **DSL 재현성**: canonical JSON·IR·hash·version을 저장하고 실행 시작 뒤 DSL과 internal edge를 잠근다.
- **owner 불변 우회**: DB trigger, all-null/all-value check, FK RESTRICT와 API 부재로 attach·detach·reparent를 막는다.
- **IDOR·편집 권한 누출**: access code로 write target을 얻고 membership+owner를 대조하며 하위에는 parent view code만 저장한다.
- **부분 실패·중복 Room**: parent revision, node key idempotency와 단일 RPC transaction으로 Room·node를 함께 생성한다.
- **결과 정정**: parent Room 생성 뒤 child 결과 정정은 자동 재배치하지 않고 충돌로 중단한다.
- **범위 크기**: 6개 Stage와 승인 경계를 유지하고 다음 Stage 파일을 미리 수정하지 않는다.

## 승인 요청 사항

- 최대 깊이 3의 메타 소유 트리와 CompetitionDocument 내부 Room 진행 트리를 별도 모델로 두는 구조
- JSON `Competition DSL v1`의 nested children 포함 방향과 child→parent 결과 source 방향
- DSL에는 node key·kind·participants·children만 허용하고 이름·정원·경기 설정은 별도 계약으로 분리하는 경계
- draft/executable schema, canonical IR·hash·version 저장과 실행 후 DSL/tree 잠금
- 64 KiB·64 node·depth 8·512 entries 상한과 no-eval/no-expression/no-access-code 보안 경계
- 4개 빈 template과 외부 LLM용 복사 prompt를 제공하되 앱에서 LLM API·API key를 다루지 않는 범위
- `standalone | owned` 불변 owner, 하위 상위 데이터 접근 금지와 기존 Room 호환
- Stage 1~6의 산출물, 검증, 공식 `docs/competition-dsl.md` 위치와 단계 승인 의존성
