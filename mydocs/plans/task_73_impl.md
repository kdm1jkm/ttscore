# Task #73 구현계획서 — typed metadata column과 설정별 도메인 union 분리

수행계획서: [`task_73.md`](task_73.md)
GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | metadata column과 원자 저장 RPC 구축 | `supabase/schema.sql`, SQL 계약 테스트 | column·constraint·backfill·CAS/Broadcast transaction 검증 |
| 2 | 저장 row codec과 도메인 union 구현 | `room-document-codec.ts`, 원자 설정·문서 타입 | v1/v2 legacy decode, v3 row encode, 설정 모순 거부, unknown 보존 |
| 3 | store·application·Realtime·snapshot 전환 | store port/adapter, application service, event/projector | typed metadata·JSONB·revision의 원자 mutation과 v3 전환 검증 |
| 4 | 계산·화면 모델과 승자 전용 회귀 정비 | 점수·handicap·순위·화면 모델과 테스트 | 설정별 narrowing, 완료·수정·재완료 회귀 검증 |
| 5 | 공식 계약 문서화와 통합 검증 | `docs/architecture.md`, Supabase 통합 검증 | SQL/JSON/domain 문서 일치, lint·test·build 검증 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 따른다. metadata 전수 감사와 단계별 검증 결과는 Stage 보고서에 남기고, 최종 column/JSONB/RPC/domain 계약은 기존 공식 아키텍처 문서에 반영한다. 별도 제품 문서나 Hyper-Waterfall 운영 매뉴얼은 만들거나 수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 저장 row·codec·union 계약 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 5에서 SQL·JSON·TypeScript 예시 반영 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_73.md`, `mydocs/plans/task_73_impl.md` | OK | 승인된 범위와 Stage 계약 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_73_stage{N}.md` | OK | 감사표, 검증 결과와 다음 Stage 승인 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_73_report.md` | OK | 모든 Stage 승인 후 작성 |

## canonical 저장 계약

### `public.rooms` metadata column

기존 column은 그대로 유지한다.

| column | PostgreSQL 형태 | 역할 |
|---|---|---|
| `room_id` | `uuid primary key` | 안정 room 식별자 |
| `revision` | `bigint not null` | CAS와 Realtime 순서 |
| `created_at`, `updated_at` | `timestamptz not null` | 저장 lifecycle metadata |

다음 5개 metadata만 실제 column으로 추가한다.

| column | PostgreSQL 형태 | 제약·의미 |
|---|---|---|
| `schema_version` | `smallint not null` | legacy row 1/2, canonical row 3 |
| `name` | `text not null` | 길이 1~120 |
| `phase` | `text not null` | `setup`, `league`, `completed` check |
| `score_mode` | `text not null` | `detailed`, `winner_only` check |
| `handicap_enabled` | `boolean not null` | handicap union 판별자 |

- `match_format`, `target_points`, `win_by`는 이번 합의에서 column으로 만들지 않고 JSONB `settings`에 둔다.
- `handicap_formula`, `max_handicap`도 column으로 만들지 않는다. `handicap_enabled = false`이면 관련 JSONB field 자체가 없고, true이면 `settings.handicap` 객체에 둘 다 존재한다.
- `bestOfSets`, 승리에 필요한 세트 수, snapshot `status`·`isCompleted`는 다른 원본에서 완전히 파생되므로 column으로 만들지 않는다.
- Stage 1 전수 감사에서 다른 column 후보가 발견되어도 자동 추가하지 않고 SQL 수정 전에 작업지시자 승인을 다시 받는다.

### JSONB aggregate

- `data jsonb`에는 `settings`, `members`, `matches`와 보존 대상 unknown 확장 field를 둔다.
- `settings`는 `matchFormat`, `{ targetPoints, winBy }` point rule과 조건부 handicap 세부 설정을 가진다.
- `handicap_enabled = false`인 v3 JSONB에는 handicap 세부 객체가 없고, true인 경우에만 `{ formula, maxHandicap }`가 존재한다.
- v3 JSONB에는 실제 metadata column과 중복되는 schema version, name, phase, score mode, handicap enabled 값을 저장하지 않는다.
- 참가자·대진·draft·result는 한 room aggregate에서 함께 CAS되는 가변 구조이므로 이번 task에서 별도 관계형 table로 분해하지 않는다.
- 알려진 key는 canonical writer가 소유한다. variant 전환으로 금지된 known key는 제거하고 unknown key만 원래 객체 위치에 보존한다.

### version·backfill·원자 RPC

- 기존 v1/v2 row의 JSONB 값 중 승인된 5개 metadata만 신규 column으로 idempotent backfill한 뒤 not-null/check constraint를 적용한다.
- backfill이 해석할 수 없는 row가 있으면 임의 기본값으로 통과시키지 않고 schema 적용을 실패시킨다.
- legacy row는 `schema_version` 1/2와 기존 JSONB를 유지해 단순 조회가 write를 발생시키지 않게 한다.
- 신규 room과 최초 실제 mutation 결과는 `schema_version = 3`, typed metadata column, v3 aggregate JSONB로 저장한다.
- `create_room_with_access_codes`는 승인된 5개 metadata를 typed parameter로 받고 room row와 두 access code를 한 transaction에서 생성한다.
- `replace_room_document`는 expected revision, 승인된 5개 metadata, JSONB data와 typed change를 받고 metadata·JSONB·revision 증가·Broadcast insert를 한 transaction에서 commit하거나 rollback한다.

## canonical 도메인 계약

- `matchFormat`은 원자값이며 `bestOfSets`와 match 승리 세트 수는 단일 파생 함수에서 계산한다.
- `matchFormat`, `targetPoints`, `winBy`는 JSONB settings의 독립 원자값으로 유지한다.
- `scoreMode: "detailed" | "winner_only"`를 room/result/draft union의 판별자로 사용한다. legacy `detailedScoreEnabled`는 codec에서만 변환한다.
- handicap은 column `handicap_enabled`를 판별자로 사용한다. false variant에는 JSONB 세부 field가 없고 true variant에는 `{ formula, maxHandicap }`가 모두 존재한다.
- room은 `phase`별 union, match는 `status`별 union이다. setup room에는 match가 없고, scheduled match에는 draft/sets가 없으며, in-progress에는 draft만, completed/corrected에는 sets만 둔다.
- detailed result는 `{ playerAScore, playerBScore }`, winner-only result는 `{ winner }`로 배타적으로 정의한다. draft도 score mode별로 분리한다.
- snapshot은 `phase`, `scoreMode`, handicap union을 원본으로 사용하고 파생 `status`, `isCompleted`와 평탄화 handicap field를 제거한다.
- Realtime match change는 raw DB row나 storage metadata가 아니라 canonical domain match union을 사용한다.

## Stage 1 — metadata column과 원자 저장 RPC 구축

### 산출물

신규:

- `mydocs/working/task_73_stage1.md`

수정:

- `supabase/schema.sql`
- `tests/supabase-schema.test.ts`
- `tests/realtime-publish.test.ts`

### 변경 내용

- 제품 소스 수정 전에 `node_modules` 상태를 확인한다. dependency 설치가 필요하면 lockfile을 바꾸지 않는 `pnpm install --frozen-lockfile` 실행 승인을 먼저 받고, 설치 후 `node_modules/next/dist/docs/`의 서버·데이터 경계 문서를 읽는다.
- 저장 row·domain·snapshot·Realtime의 모든 field를 `typed metadata column`, `JSONB aggregate`, `파생값`, `호환 전용`, `식별/semantic 값`으로 분류해 Stage 1 보고서에 전수 감사표를 작성한다.
- `alter table ... add column if not exists`와 검증 가능한 backfill을 사용해 승인된 5개 metadata column을 기존 적용 DB에도 idempotent하게 준비한다.
- v1/v2 JSONB에서 승인된 5개 metadata를 column으로 backfill하고 해석 실패 row가 있으면 constraint 적용 전에 명확히 중단한다.
- schema version/name/phase/score mode와 JSONB object check를 DB constraint로 고정한다. handicap 세부 설정의 조건부 shape는 Stage 2 codec/domain union에서 검증한다.
- create/replace RPC signature에 승인된 5개 metadata typed parameter를 추가하고 room row, JSONB, revision, access code/Broadcast의 transaction 원자성을 유지한다.
- SQL 문자열 테스트에서 column, constraint, backfill 순서, CAS update와 Broadcast insert, 권한 revoke/grant signature를 고정한다.
- Stage 1에서는 application adapter를 새 RPC signature로 전환하지 않는다. SQL 계약과 보고서 승인 후 Stage 2로 넘어간다.

### 검증

```powershell
rg -n 'schemaVersion|name|matchFormat|phase|targetPoints|winBy|detailedScoreEnabled|handicap|revision|createdAt|updatedAt' src tests scripts docs supabase
node --env-file-if-exists=.env --test tests/supabase-schema.test.ts tests/realtime-publish.test.ts
pnpm lint
git diff --check
```

- metadata 전수 감사표의 모든 scalar field에 column/파생/호환 유지 판단이 있어야 한다.
- schema가 신규 설치와 기존 v1/v2 row backfill에 모두 적용 가능해야 한다.
- 잘못된 schema version, name, phase와 score mode를 DB가 거부해야 한다.
- CAS miss와 Broadcast 실패 시 metadata·JSONB·revision이 부분 commit되지 않아야 한다.

### 커밋

```text
Task #73 Stage 1: typed metadata column과 원자 저장 RPC 구축
```

## Stage 2 — 저장 row codec과 도메인 union 구현

### 산출물

신규:

- `src/domain/room-document-codec.ts`
- `mydocs/working/task_73_stage2.md`

수정:

- `src/domain/room-document.ts`
- `src/domain/tournament-types.ts`
- `src/domain/tournament-rules.ts`
- `src/domain/room-types.ts`
- `src/domain/room-model.ts`
- `src/domain/room-handicap.ts`
- `tests/room-document.test.ts`
- `tests/tournament.test.ts`
- `tests/room-model.test.ts`
- `tests/room-handicap.test.ts`

### 변경 내용

- `room-document.ts`를 저장 version과 무관한 canonical domain schema/type 소유자로 축소한다.
- `room-document-codec.ts`에 typed row metadata schema, v1/v2 legacy JSONB decoder, v3 aggregate decoder와 canonical row writer를 구현한다.
- decoder 결과는 canonical domain document와 unknown JSONB 보존 metadata를 분리한다. application mutation은 domain document만 다루게 한다.
- v1/v2는 승인된 5개 JSONB 값과 backfilled column의 의미가 일치하는지 확인하고 canonical domain으로 변환한다. v3에서는 이 5개 값만 column을 SOT로 사용하고 나머지 설정은 JSONB settings에서 읽는다.
- `bestOfSets`, legacy score mode boolean, disabled handicap 세부값과 snapshot 파생 상태를 canonical domain 원본에서 제거한다.
- format/point rule, score mode, handicap, phase/status와 detailed/winner-only result·draft를 작은 discriminated union으로 정의한다.
- legacy `{ playerAScore: 0, playerBScore: 0, winner }`를 winner-only result로 정규화한다.
- writer는 승인된 metadata를 column 값으로, settings/members/matches를 JSONB로 분리하고 known column metadata를 v3 data에서 제거한다.
- v1/v2/v3 row fixture, metadata-column/legacy-JSON 불일치, unknown root/nested key, variant 전환과 known-key 제거를 객체 전체 비교로 검증한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts
node --env-file-if-exists=.env --test tests/tournament.test.ts tests/room-model.test.ts tests/room-handicap.test.ts
pnpm lint
git diff --check
```

- v1/v2/v3 row가 같은 canonical domain 의미로 decode되어야 한다.
- v3 writer는 승인된 5개 metadata를 column에만 두고 JSONB에는 settings, aggregate와 unknown 확장 field를 남겨야 한다.
- disabled handicap에는 세부 field가 없어야 하고 enabled handicap에는 formula/max가 모두 있어야 한다.
- winner-only v3 result에 점수 field가 없어야 한다.
- metadata column/legacy JSON 불일치와 discriminant/variant 모순을 거부해야 한다.

### 커밋

```text
Task #73 Stage 2: 저장 row codec과 설정별 도메인 union 구현
```

## Stage 3 — store·application·Realtime·snapshot 경계 전환

### 산출물

신규:

- `mydocs/working/task_73_stage3.md`

수정:

- `src/server/room-document-store.ts`
- `src/server/data/supabase.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `src/domain/room-events.ts`
- `src/app/r/[roomCode]/room-live-model.ts`
- `tests/room-application-service.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `tests/room-events.test.ts`
- `tests/room-live-model.test.ts`
- `tests/room-write-access.test.ts`

### 변경 내용

- 설치 버전의 Next.js 서버·클라이언트 경계 문서를 확인한 뒤 shared domain과 server adapter를 수정한다.
- `RoomRecord`와 store port가 typed metadata와 JSONB data를 분리해 전달하도록 바꾼다.
- Supabase select와 RPC adapter가 승인된 5개 metadata column을 명시적으로 읽고 쓰며 값의 누락·형식 오류를 저장 경계에서 거부하게 한다.
- 방 생성은 v3 metadata column과 aggregate JSONB를 create RPC에 전달한다.
- 조회는 codec의 domain document만 projector에 전달하고 운영 row를 쓰지 않는다.
- CAS mutation은 원본 unknown metadata를 유지한 채 domain document를 변경하고, writer의 metadata/data 결과를 replace RPC에 한 번에 전달한다.
- format, score mode, handicap, phase 변경은 해당 union variant 전체를 원자적으로 교체한다.
- Realtime event와 snapshot/live reducer는 canonical domain union을 사용하고 raw row metadata를 payload에 노출하지 않는다.
- v1/v2 단순 조회 무저장, 최초 mutation v3 전환, CAS retry, unknown 보존과 Realtime change 일치를 검증한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-write-access.test.ts
pnpm lint
git diff --check
```

- create/replace가 metadata와 JSONB를 하나의 store 호출·RPC로 저장해야 한다.
- 모든 실제 mutation은 v3 row를 쓰고 조회만으로 legacy row를 변경하지 않아야 한다.
- CAS retry 후 최신 metadata와 unknown JSONB field가 모두 보존되어야 한다.
- Realtime과 snapshot은 storage row shape가 아닌 canonical domain union만 노출해야 한다.

### 커밋

```text
Task #73 Stage 3: typed row 저장과 실시간 snapshot 경계 전환
```

## Stage 4 — 계산·화면 모델과 승자 전용 회귀 정비

### 산출물

신규:

- `mydocs/working/task_73_stage4.md`

수정:

- `src/domain/room-scoring.ts`
- `src/domain/tournament-scoring.ts`
- `src/domain/tournament-set-window.ts`
- `src/domain/tournament-result-validation.ts`
- `src/domain/tournament-standings.ts`
- `src/domain/room-standings.ts`
- 설정·결과 union을 소비하는 `src/app/r/[roomCode]/` 하위 모델과 표시 adapter
- 관련 `tests/*.test.ts`

### 변경 내용

- 상세 점수 함수는 detailed result만 받고, 승자 집계는 두 result variant를 명시적으로 처리하도록 API를 분리한다.
- handicap 계산은 enabled variant에서만 formula/max를 읽고 winner-only result에 가짜 시작 점수를 적용하지 않는다.
- set window, 완료 검증, standings와 point diff는 score mode를 좁힌 뒤 동작한다.
- 화면 모델은 union narrowing 후에만 score 또는 winner field에 접근하고 0:0 winner 생성 코드를 제거한다.
- 제거된 `bestOfSets`, snapshot 상태, 평탄화 handicap field의 모든 소비자를 파생 함수와 canonical union으로 전환한다.
- winner-only 완료·수정·재완료·clear/re-entry, detailed 결과, handicap on/off, format별 세트 수와 Realtime/snapshot 적용을 회귀 테스트로 고정한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/winner-only-sets.test.ts tests/tournament.test.ts tests/room-handicap.test.ts
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-match-display.test.ts tests/room-matrix-aggregates.test.ts tests/room-matrix-cell-display.test.ts
pnpm test
pnpm lint
git diff --check
```

- winner-only 완료·수정·재완료 저장 결과는 항상 `{ winner }`여야 한다.
- detailed result에는 두 점수가 모두 있고 winner-only field와 혼합되지 않아야 한다.
- handicap과 point diff는 detailed variant에만 점수 의미를 적용해야 한다.
- format/phase/status별 불가능한 조합이 타입과 runtime 검증에서 차단되어야 한다.

### 커밋

```text
Task #73 Stage 4: 설정별 결과 소비자와 승자 전용 회귀 정비
```

## Stage 5 — 공식 계약 문서화와 통합 검증

### 산출물

신규:

- `mydocs/working/task_73_stage5.md`

수정:

- `docs/architecture.md`
- `scripts/verify-local-supabase.mjs`

수정 가능(통합 검증 보강이 필요한 경우):

- `tests/supabase-schema.test.ts`
- `tests/realtime-publish.test.ts`

### 변경 내용

- `docs/architecture.md`에 `public.rooms`의 승인된 5개 metadata column 표와 DB check를 기록한다.
- v3 JSONB aggregate, column/JSONB 책임 경계, v1/v2 backfill과 v3 single-write 정책을 SQL·JSON 예시로 문서화한다.
- create/replace RPC가 metadata·JSONB·revision·access code/Broadcast를 원자적으로 처리하는 transaction 경계를 기록한다.
- 설정별 TypeScript union, 파생값 단일 함수와 snapshot/Realtime 경계를 실제 구현과 일치시킨다.
- legacy `{ 0, 0, winner }`와 JSON metadata가 v3 row로 정규화되는 예시, rollback 시 v3 column/read 지원 조건을 기록한다.
- 로컬 Supabase에서 신규 schema 적용, legacy row backfill, 신규 room 생성, 최초 mutation v3 전환, CAS conflict와 Broadcast rollback을 검증한다.
- 시작한 Supabase stack은 성공·실패와 관계없이 Stage 종료 전에 중지한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts tests/supabase-schema.test.ts tests/realtime-publish.test.ts
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm verify
rg -n 'schema_version|score_mode|handicap_enabled|data jsonb|v1|v2|v3|unknown|transaction' docs/architecture.md supabase/schema.sql src tests scripts
git diff --check
```

- 실제 DB에서 승인된 5개 metadata column·constraint와 legacy backfill이 확인되어야 한다.
- 신규 생성과 CAS mutation에서 metadata·JSONB·revision·Broadcast가 부분 commit되지 않아야 한다.
- 공식 문서의 SQL/JSON/TypeScript 예시가 실제 schema·codec·domain과 일치해야 한다.
- `pnpm verify`가 통과하고 시작한 로컬 서비스가 남지 않아야 한다.

### 커밋

```text
Task #73 Stage 5: typed metadata와 v3 aggregate 계약 문서화
```

## 검증

- 각 Stage 검증은 `task-stage-report` 스킬로 단계 보고서를 작성하기 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않고 같은 Stage에서 해결한다.
- Stage 1 전수 감사에서 column 후보나 JSONB 경계가 달라지면 SQL 수정 전에 수행·구현계획서를 갱신하고 다시 승인받는다.
- 각 Stage 소스와 `mydocs/working/task_73_stage{N}.md`는 하나의 Stage 커밋으로 묶고 다음 Stage 승인을 기다린다.
- 모든 Stage 승인 후에만 `task-final-report` 스킬로 최종 보고서, 오늘할일 완료, 최종 검증과 PR 게시를 진행한다.

## 커밋

- Stage 1: schema·RPC·SQL 테스트와 `task_73_stage1.md`
- Stage 2: row codec·domain union·단위 테스트와 `task_73_stage2.md`
- Stage 3: store·application·Realtime·snapshot과 `task_73_stage3.md`
- Stage 4: 계산·화면 모델·회귀 테스트와 `task_73_stage4.md`
- Stage 5: Supabase 통합 검증·공식 문서와 `task_73_stage5.md`
- 커밋 메시지는 각 Stage에 명시한 `Task #73 Stage {N}: ...` 형식을 사용하고 다음 Stage 변경을 섞지 않는다.

## 단계 의존성

- Stage 2는 Stage 1의 metadata 전수 감사, column/backfill/RPC SQL 검증과 보고서 승인 후 진행한다.
- Stage 3은 Stage 2의 row codec과 canonical domain union 검증 및 보고서 승인 후 진행한다.
- Stage 4는 Stage 3의 typed store, application, Realtime, snapshot 전환 검증 및 보고서 승인 후 진행한다.
- Stage 5는 Stage 4의 결과 소비자와 winner-only 회귀 검증 및 보고서 승인 후 진행한다.
- 최종 보고와 PR 게시는 Stage 5 통합 검증과 보고서 승인 후 진행한다.

## 위험과 대응

- **column/JSONB 이중 SOT**: legacy JSON metadata와 신규 column을 함께 수정하지 않는다. backfill 후 column을 SOT로 고정하고 v3 writer가 known metadata를 JSONB에서 제거한다.
- **backfill 실패와 잘못된 기본값**: malformed legacy row를 임의 기본값으로 숨기지 않고 constraint 적용 전에 schema 실행을 실패시켜 운영 확인을 요구한다.
- **부분 저장**: metadata, JSONB, revision과 Broadcast를 하나의 replace RPC에서 처리하고 CAS miss·message insert 실패 rollback을 검증한다.
- **RPC signature drift**: SQL revoke/grant, Supabase adapter parameter와 schema 테스트를 한 Stage에서 변경·검증한다.
- **unknown field와 known key 제거 충돌**: 객체별 known-key 집합과 merge를 codec에 집중시키고 variant 전환 테스트로 금지 field 부활을 막는다.
- **union 조합 폭증**: 설정 축별 작은 union을 독립 정의하고 room/event/snapshot처럼 상관관계 검증이 필요한 경계에서만 합성한다.
- **Task #64 충돌**: #64 UI는 수정하지 않되 Stage 4에서 공용 winner-only 모델과 테스트를 완성해 #73 merge 후 canonical 계약으로 재개하게 한다.
- **공유 Supabase 환경**: 기존 `.env.local`과 Docker volume을 덮어쓰거나 삭제하지 않는다. 시작한 service만 검증 후 중지한다.

## 승인 요청 사항

- `schema_version`, `name`, `phase`, `score_mode`, `handicap_enabled`만 `public.rooms`의 실제 typed column으로 승격하는 계약
- match format·point rule을 JSONB settings에 유지하고 handicap 세부값은 enabled variant에만 저장하는 계약
- v1/v2 JSON metadata의 idempotent backfill, malformed row 중단, column SOT와 단순 조회 무저장 정책
- create/replace RPC가 metadata·JSONB·revision·access code/Broadcast를 원자적으로 처리하는 범위
- 참가자·대진·draft·result는 이번 task에서 관계형 table로 분해하지 않는 경계
- 5개 Stage의 산출물, 검증 명령, 커밋 메시지와 각 Stage 보고·승인 게이트
- Stage 5에서 SQL·JSON·TypeScript 계약, legacy 정규화와 rollback 조건까지 `docs/architecture.md`에 공식 문서화하는 범위
