# Task #63 Supabase migration 이력 복원과 운영 대조 기준

## 조사 목적

단일 `supabase/schema.sql`과 로컬 Docker Compose에만 의존하는 현재 구조에서 운영 Supabase의 실제 적용 상태를 안전하게 판정하고, 신규 DB와 기존 운영 DB가 같은 최신 계약에 도달할 수 있는 migration 경계를 확정한다. 이 문서는 운영 자격 증명이나 사용자 데이터를 포함하지 않으며, Stage 1에서는 운영 DB에 연결하거나 쓰지 않았다.

## 확인한 기준

### Supabase 공식 migration 계약

2026-07-18 기준 Supabase 공식 Database Migrations 문서와 CLI 2.109.1 도움말을 대조했다.

- schema 변경은 `supabase/migrations/<timestamp>_<name>.sql`에 순서대로 저장한다.
- 로컬 적용은 `supabase migration up`, 원격 적용은 프로젝트 link 후 `supabase db push`를 사용한다.
- 원격 SQL Editor나 Table Editor의 직접 변경은 migration 이력을 우회하므로 migration 도입 뒤에는 사용하지 않는다.
- 적용 이력은 대상 DB의 `supabase_migrations.schema_migrations`에 저장되며, `supabase migration list`는 로컬 파일과 원격 이력을 비교한다.
- `supabase db push --dry-run`은 적용 예정 migration만 출력하고 실제 SQL은 실행하지 않는다.
- `supabase migration repair --status applied|reverted <version>`는 이력 행만 바꾸며 schema SQL을 적용하거나 되돌리지 않는다.
- 원격 직접 변경이 이미 존재할 때 공식 문서는 `supabase db pull`로 상태를 migration에 반영하는 경로를 안내한다. TTScore는 저장소에 재구성 가능한 과거 SQL이 있으므로 우선 실제 후조건을 대조하고, 예측하지 못한 drift가 발견될 때만 pull 결과를 비민감 diff로 검토한다.

공식 문서:

- [Database Migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Supabase CLI Reference](https://supabase.com/docs/reference/cli)

### 도구 버전

2026-07-18 npm `latest`는 `supabase@2.109.1`이다. Stage 2에서는 범위 지정자가 아니라 정확한 `2.109.1`을 개발 의존성에 기록한다. CLI 버전 갱신은 migration 동작과 로컬 검증을 다시 확인하는 별도 변경으로 취급한다.

## 저장소 스키마 이력

`git log --follow -- supabase/schema.sql`과 각 커밋 diff를 대조한 결과 의미 있는 운영 schema 경계는 세 개다.

| 순서 | migration version 후보 | 근거 커밋 | 의미 |
|---:|---|---|---|
| 1 | `20260714102125` | `7be2c313` | `rooms`, `rate_limit_buckets`, revision CAS, rate limit, 초기 private Broadcast select 정책 |
| - | migration 없음 | `5b5fdad3` | Task #32 로컬 Compose 재기동을 위한 `if not exists`와 policy 재생성 보강. DB 최종 계약은 바뀌지 않음 |
| 2 | `20260717120233` | `81ed3776` | Task #36의 `room_access_codes`, 편집·조회 코드 제약, 원자적 방·코드 생성 RPC |
| 3 | `20260717144142` | `2af5a196`, `fcaee215` | Task #42의 5인자 CAS+Broadcast RPC, strict Broadcast 수신 정책과 최종 UUID topic 대조 방식 |

Task #42의 첫 커밋은 `p_room_code`를 UUID bytes의 base64url로 계산했지만, 같은 통합 시점의 `fcaee215`가 최종 애플리케이션 계약에 맞춰 `p_room_id::text`로 바로잡았다. 배포 가능한 최종 단위는 두 커밋을 합친 하나의 migration이며 중간 함수를 별도 migration으로 만들지 않는다.

## migration별 후조건

운영 baseline은 파일 존재나 migration 이력 행만으로 판정하지 않는다. 아래 후조건 전체가 일치하는 migration만 `applied`로 기록할 수 있다.

### 1. 초기 room 저장 migration

| 객체 | 필수 후조건 |
|---|---|
| `public.rooms` | `room_id uuid` PK, object JSONB check, `revision >= 1`, 생성·수정 시각 기본값 |
| `public.rate_limit_buckets` | 200자 이하 bucket PK, 양수 request count, `reset_at` |
| RLS·테이블 권한 | 두 테이블 RLS 활성화, `anon`·`authenticated` 테이블 권한 없음 |
| `replace_room_document(uuid,bigint,jsonb)` | revision 일치 행만 갱신하고 revision을 1 증가시키는 구형 RPC |
| `consume_rate_limit(text,integer,integer)` | DB bucket을 원자적으로 소비하는 RPC |
| 함수 권한 | 두 RPC는 `public`·`anon`·`authenticated` 실행 불가, `service_role`만 실행 가능 |
| Realtime 정책 | authenticated가 `room:%` topic을 select할 수 있는 초기 정책 |

### 2. 접근 코드 migration

| 객체 | 필수 후조건 |
|---|---|
| `public.room_access_codes` | 22자 base64url 형식 PK, `rooms(room_id)` cascade FK, `edit|view` check, `(room_id, access_mode)` unique |
| RLS·테이블 권한 | RLS 활성화, `anon`·`authenticated` 테이블 권한 없음 |
| `create_room_with_access_codes(uuid,jsonb,text,text)` | 방과 서로 다른 edit/view 코드를 한 transaction에서 생성 |
| 함수 권한 | `public`·`anon`·`authenticated` 실행 불가, `service_role`만 실행 가능 |
| 기존 데이터 | 기존 `rooms` 행과 JSONB는 변경하지 않음. 레거시 방의 코드를 추정 생성하지 않음 |

### 3. 원자적 Broadcast migration

| 객체 | 필수 후조건 |
|---|---|
| 구형 RPC | `replace_room_document(uuid,bigint,jsonb)`가 존재하지 않음 |
| 최신 RPC | `replace_room_document(uuid,text,bigint,jsonb,jsonb)`, `security definer`, `search_path = pg_catalog, pg_temp` |
| topic 대조 | `p_room_code`가 `p_room_id::text`와 다르면 SQLSTATE `22023`으로 transaction 거부 |
| CAS·발행 | revision CAS update와 `realtime.messages`의 private `room:changed` Broadcast insert가 한 transaction |
| Realtime 정책 | authenticated select가 `room:%` topic이며 `extension = 'broadcast'`인 행으로 제한 |
| 함수 권한 | 최신 RPC는 `public`·`anon`·`authenticated` 실행 불가, `service_role`만 실행 가능 |
| 기존 데이터 | `rooms`, `room_access_codes`, `rate_limit_buckets` 행과 JSONB를 변경하지 않음 |

최신 상태 판정에서는 세 migration의 누적 후조건을 확인한다. 최신 상태에는 구형 3인자 RPC가 없어야 하므로 초기 migration의 구형 RPC 후조건은 세 번째 migration이 의도적으로 대체한다.

## 운영 DB 상태별 처리

| 실제 운영 상태 | 이력 처리 | 적용 처리 |
|---|---|---|
| 애플리케이션 객체 없음 | repair 없음 | 세 migration을 순서대로 dry-run 후 push |
| 초기 후조건만 정확히 일치 | `20260714102125`만 승인 후 `applied` repair | 접근 코드, 원자적 Broadcast migration push |
| Task #36 누적 후조건까지 정확히 일치 | 앞의 두 version만 승인 후 `applied` repair | 원자적 Broadcast migration push |
| 최신 누적 후조건 전체 일치 | 세 version을 승인 후 `applied` repair | schema SQL 적용 없음, pending 0건 확인 |
| migration 내부가 부분 적용됨 | repair 금지 | 자동 push 중단, 정확한 diff 기반 reconciliation migration과 계획 변경 승인 필요 |
| 이력에는 applied지만 실제 후조건 불일치 | 자동 reverted repair 금지 | 원인·실제 diff·데이터 영향 보고 후 별도 복구 계획 승인 필요 |
| 저장소에 없는 원격 drift 존재 | 직접 SQL 수정 금지 | schema-only pull/dump를 비민감 diff로 검토하고 forward migration 설계 |

`migration repair`는 이력만 변경하므로 실제 후조건 불일치를 고치지 않는다. 특히 테이블만 있고 제약·RLS·권한·함수 본문이 다른 상태를 “부분적으로 비슷하다”는 이유로 applied 처리하지 않는다.

## 진실 원천과 로컬 Compose

### 선택

- canonical 운영 변경 이력: `supabase/migrations/*.sql`
- 로컬 Compose 최신 bootstrap 스냅샷: `supabase/schema.sql`
- 공통 판정 기준: migration별 후조건을 검사하는 자동 계약 테스트

현재 Compose는 Supabase CLI 전체 로컬 스택이 아니라 필요한 서비스만 구성한 최소 스택이며, 보존 볼륨을 재기동할 때도 `schema.sql`을 다시 적용한다. 이 경로를 즉시 CLI local stack이나 자체 migration runner로 교체하면 Task #32·#58에서 검증한 포트·볼륨·서비스 경계를 함께 바꿔야 한다.

따라서 Task #63에서는 `schema.sql`을 제거하지 않는다. 대신 다음 조건으로 두 번째 진실 원천이 되는 것을 막는다.

1. migration 파일만 운영 변경 이력과 배포 입력으로 사용한다.
2. `schema.sql`은 migration 누적 결과의 최신 상태를 나타내는 멱등 스냅샷으로만 유지한다.
3. 빈 DB에 migration 전체를 적용한 결과와 빈 DB에 snapshot을 적용한 결과가 같은 테이블·제약·함수·RLS·권한·정책 후조건을 만족하는지 자동 검증한다.
4. 구버전 DB에는 snapshot이 아니라 이후 migration만 순서대로 적용해 업그레이드 경로를 검증한다.
5. 테스트가 두 경로의 drift를 발견하면 PR을 실패시키며 원격에는 어느 쪽도 적용하지 않는다.

## Stage 2 확정 구현 경계

### migration 파일

- `supabase/migrations/20260714102125_create_room_storage.sql`
- `supabase/migrations/20260717120233_add_room_access_codes.sql`
- `supabase/migrations/20260717144142_add_atomic_room_broadcast.sql`

각 파일은 해당 시점의 순방향 변경만 포함한다. 초기 migration은 빈 DB 전용이므로 테이블을 명시적으로 생성하고, 후속 migration은 이전 migration의 후조건을 전제로 한다. 기존 운영 DB에서 이미 수동 적용된 migration은 SQL을 억지로 멱등화하지 않고 후조건 대조 후 이력만 repair한다.

### CLI와 로컬 설정

- `supabase@2.109.1`을 exact devDependency로 고정한다.
- `supabase/config.toml`에는 저장소 로컬 식별과 schema 범위만 기록하고 운영 project ref나 비밀값은 기록하지 않는다.
- Supabase link 임시 상태인 `supabase/.temp/`를 Git에서 제외한다.
- 운영 `db push` 단축 스크립트는 추가하지 않는다. 대상 link, migration list와 dry-run을 매번 확인하는 공식 배포 절차에서만 실행한다.

### 검증 시나리오

| 시나리오 | 시작 상태 | 실행 | 기대 결과 |
|---|---|---|---|
| Fresh migration | 빈 격리 DB | 세 migration 순차 적용 | 최신 누적 후조건 통과 |
| Fresh snapshot | 빈 격리 DB | `schema.sql` 적용 | Fresh migration과 같은 최신 후조건 통과 |
| Legacy initial | 첫 migration 결과와 합성 room 행 | 후속 두 migration 적용 | 행·JSONB 보존, 최신 후조건 통과 |
| Legacy access | 앞의 두 migration 결과와 합성 room/access 행 | 마지막 migration 적용 | 모든 행 보존, 최신 후조건 통과 |
| Re-run | 최신 상태 | migration 이력 기반 재실행 | pending 0건, SQL 재실행·데이터 변경 없음 |

## 운영 대조 출력 규칙

기록 가능:

- CLI 버전과 Git commit
- migration version 목록과 local/remote 적용 여부
- 객체명, 함수 인자 타입, RLS 활성 여부, 권한 boolean, policy 조건의 비민감 요약
- 테이블별 행 수와 `rooms.data.schemaVersion`별 집계
- dry-run에서 적용될 migration 파일명

기록 금지:

- Supabase access token, DB 비밀번호, Secret Key와 전체 연결 문자열
- 운영 project ref가 포함된 link 임시 파일
- access code, room UUID, 사용자 이름, 전체 JSONB와 schema dump 원문
- `--debug` 출력 또는 자격 증명이 포함될 수 있는 실패 로그 원문

## 중단 조건

다음 중 하나라도 발생하면 repair와 push를 수행하지 않는다.

- 대상 운영 프로젝트를 독립적으로 확인할 수 없음
- 백업 또는 복구 가능 상태를 확인하지 못함
- migration 후조건 일부만 일치하거나 예상하지 못한 객체·정책·권한 drift가 있음
- dry-run이 승인된 세 migration 외 SQL을 포함함
- 기존 데이터 보존 검증 쿼리를 안전하게 실행할 수 없음
- CLI 버전, Git commit 또는 로컬 migration 파일이 계획과 다름
- 다른 작업자가 같은 운영 프로젝트에 migration을 적용 중임

## 결론

TTScore는 migration 파일이 누락된 상태이지 운영 배포 명령만 빠진 상태가 아니다. Git 이력은 초기 저장, 접근 코드, 원자적 Broadcast의 세 순방향 migration으로 손실 없이 복원할 수 있다. 운영 DB는 실제 누적 후조건에 따라 0~3개 migration을 baseline 처리하고 나머지만 적용하되, 부분 drift는 자동 repair하지 않는다. `schema.sql`은 로컬 Compose 호환 스냅샷으로 제한하고 canonical migration과의 계약 동등성을 자동 검증한다.
