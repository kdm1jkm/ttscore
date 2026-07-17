# Task #73 구현계획서 — 저장 codec과 설정별 도메인 union 분리

수행계획서: [`task_73.md`](task_73.md)
GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 원자 설정·v3 codec·도메인 union 구현 | `room-document-codec.ts`, 도메인 설정·문서 타입, codec 테스트 | v1/v2 decode, v3 canonical encode, 설정 모순 거부, unknown 보존 |
| 2 | application·Realtime·snapshot 경계 전환 | application service, event schema, projector, 저장 mutation 테스트 | CAS·이벤트·snapshot이 v3/domain union으로 일관되는지 검증 |
| 3 | 계산·화면 모델과 승자 전용 회귀 정비 | 점수·handicap·순위·화면 모델, 관련 전체 테스트 | 설정별 narrowing과 완료·수정·재완료 회귀 검증 |
| 4 | 공식 계약 문서화와 통합 검증 | `docs/architecture.md`, Stage 4 보고서 | 문서-구현 일치, lint·test·build·구조 경계 검증 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 설정·상태 전수 감사 결과와 단계별 판단은 Stage 보고서에 남기고, 최종 canonical 계약과 장기 호환 정책은 기존 공식 아키텍처 문서에 반영한다. 별도 제품 문서나 Hyper-Waterfall 운영 매뉴얼은 만들거나 수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 codec·원자 설정·union·파생 계약 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 4에서 실제 구현과 일치하는 표·예시만 반영 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_73.md`, `mydocs/plans/task_73_impl.md` | OK | 승인된 범위와 Stage 계약 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_73_stage{N}.md` | OK | 전수 감사표, 검증 결과와 다음 Stage 승인 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_73_report.md` | OK | 모든 Stage 승인 후 작성 |

## canonical 계약

### 저장 버전과 codec

- 저장 문서 canonical version을 `schemaVersion: 3`으로 올린다.
- decoder는 v1, v2와 v3를 읽고 하나의 canonical 도메인 문서로 변환한다.
- writer는 신규 방과 실제 mutation 결과에 v3만 쓴다. 단순 조회는 저장을 발생시키지 않는다.
- decoder 결과는 canonical `document`와 unknown-field 보존에 필요한 원본 metadata를 분리해 반환한다. application mutation은 `document`만 다루고 writer가 metadata를 사용해 알려지지 않은 필드를 복원한다.
- 각 객체에서 알려진 key 집합은 writer가 전적으로 소유한다. variant 전환으로 금지된 known key는 제거하고, 알려지지 않은 key만 원래 객체 위치에 보존한다.

### 원자 설정과 파생값

- `matchFormat`은 `FT1 | FT2 | FT3 | FT4` 원자값으로 유지한다. `bestOfSets`와 경기 승리에 필요한 세트 수는 format에서 계산하며 v3 저장 설정과 domain 원본 타입에서 제거한다.
- 점수 규칙 중 독립 선택값인 `targetPoints`와 `winBy`만 point rule로 유지한다.
- 점수 모드는 `scoreMode: "detailed" | "winner_only"` 원자값으로 바꾸고 room document를 score mode별 union으로 구성한다. v1/v2의 `detailedScoreEnabled`는 codec에서 변환한다.
- handicap은 `{ enabled: false } | { enabled: true; formula; maxHandicap }` union으로 만든다. v3 disabled variant에는 `formula`와 `maxHandicap`을 저장하지 않는다.
- room은 `phase`별 union, match는 `status`별 union으로 구성한다. setup room에는 대진이 없고, scheduled match에는 `draft`·`sets`가 없으며, in-progress에는 `draft`만, completed/corrected에는 `sets`만 존재한다.
- snapshot은 `phase`를 원본으로 유지하고 파생 `status`와 `isCompleted`를 제거한다. snapshot의 점수 모드와 handicap도 domain과 같은 원자값·union을 사용한다.
- Stage 1 감사에서 추가 파생 중복이 발견되면 제품 소스 수정 전에 이 canonical 계약과 구현계획서를 보정하고 다시 승인받는다.

### 결과 union

- 상세 점수 결과는 `{ playerAScore, playerBScore }`, 승자 전용 결과는 `{ winner }`로 서로 배타적으로 정의한다.
- draft도 score mode별 union으로 분리해 상세 점수 draft와 승자 전용 draft가 서로의 필드를 가질 수 없게 한다.
- v1/v2의 `{ playerAScore: 0, playerBScore: 0, winner }`는 winner-only 결과로 decode하고 v3 writer에서 `{ winner }`만 쓴다.
- Realtime `schedule.generated`와 `match.updated`는 raw 저장 shape가 아니라 canonical domain match union을 사용한다.

## Stage 1 — 원자 설정·v3 codec·도메인 union 구현

### 산출물

신규:

- `src/domain/room-document-codec.ts`
- `mydocs/working/task_73_stage1.md`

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

- 제품 소스 수정 전에 설치된 Next.js 문서가 있는지 확인한다. `node_modules`가 없으면 lockfile을 바꾸지 않는 `pnpm install --frozen-lockfile` 준비가 필요한지 보고하고, 설치 후 `node_modules/next/dist/docs/`의 프로젝트 구조와 서버·클라이언트 경계 관련 문서를 읽는다.
- 저장 문서·domain·snapshot·Realtime의 설정과 상태 필드를 검색해 `원자 원본`, `파생값`, `조건부 값`, `식별/semantic 값`, `호환 전용 값`으로 분류하고 Stage 1 보고서에 전수 감사표를 남긴다.
- `room-document.ts`를 저장 버전과 무관한 canonical domain schema/type 소유자로 축소한다.
- `room-document-codec.ts`에 v1/v2 관대한 storage decoder, v3 storage decoder, legacy normalization, v3 canonical writer와 unknown-field merge를 구현한다.
- `matchFormat`/point rule, score mode, handicap enabled state, room phase, match status를 각각 작은 discriminated union으로 정의하고 필요한 문서 경계에서만 합성한다.
- `bestOfSets`, snapshot `status`·`isCompleted`, disabled handicap 세부값을 canonical domain 원본에서 제거한다.
- 상세 점수/승자 전용 final result와 draft를 배타적인 union으로 정의하고 방 score mode와 match result variant의 일치를 검증한다.
- v1/v2/v3 fixture, unknown root·nested key, 모순된 format/rule·mode/result·handicap·phase/status 조합, canonical known-key 제거를 객체 전체 비교로 검증한다.

### 검증

```powershell
rg -n 'detailedScoreEnabled|scoreMode|bestOfSets|handicapEnabled|handicapFormula|maxHandicap|status|isCompleted|phase|draft|sets' src/domain src/server src/app tests docs
node --env-file-if-exists=.env --test tests/room-document.test.ts
node --env-file-if-exists=.env --test tests/tournament.test.ts tests/room-model.test.ts tests/room-handicap.test.ts
pnpm lint
git diff --check
```

- v1/v2/v3가 같은 canonical domain 의미로 decode되어야 한다.
- v3 writer에는 `bestOfSets`, `detailedScoreEnabled`, disabled handicap의 세부값과 승자 전용 점수 필드가 없어야 한다.
- 알려지지 않은 root·room·member·match·draft/result 필드는 무관한 write에서 보존되고 variant가 소유하는 known key는 canonical 형태로 교체되어야 한다.
- 설정과 파생값 또는 discriminant와 variant가 모순되는 문서는 거부되어야 한다.

### 커밋

```text
Task #73 Stage 1: 원자 설정과 v3 문서 codec 구현
```

## Stage 2 — application·Realtime·snapshot 경계 전환

### 산출물

신규:

- `mydocs/working/task_73_stage2.md`

수정:

- `src/domain/room-events.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/room-document-store.ts` (codec metadata 전달 타입이 필요한 경우)
- `src/app/r/[roomCode]/room-live-model.ts`
- `tests/room-events.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `tests/room-live-model.test.ts`
- `tests/room-write-access.test.ts`

### 변경 내용

- Stage 1에서 확인한 설치 버전의 Next.js 서버·클라이언트 경계 문서를 다시 확인한 뒤 server와 client 공유 계약을 수정한다.
- 방 생성은 v3 canonical 설정만 만들고, 조회는 codec의 domain document만 projector에 전달한다.
- CAS mutation은 decoder의 원본 metadata를 유지한 채 canonical domain document를 clone·변경하고 writer로 저장해 unknown 필드를 보존한다.
- format 변경은 point rule의 독립값을 유지하면서 format 파생값을 재계산하고, score mode와 handicap 변경은 각각 canonical union variant 전체를 원자적으로 교체한다.
- Realtime event schema가 score mode별 domain match union을 검증하도록 바꾸고 raw storage metadata는 payload에 포함하지 않는다.
- snapshot projector와 live reducer는 `scoreMode`, handicap union, `phase`를 사용하며 제거된 파생 snapshot 필드를 자체 진실 원천으로 유지하지 않는다.
- v1/v2 문서의 단순 조회 무저장, 최초 실제 mutation v3 upgrade, CAS 재시도, unknown-field 보존과 이벤트 payload 일치를 검증한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-write-access.test.ts
pnpm lint
git diff --check
```

- 모든 저장 mutation은 v3를 쓰고 조회만으로 저장하지 않아야 한다.
- 무관한 mutation과 CAS 재시도 뒤에도 unknown 필드가 보존되어야 한다.
- Realtime change와 snapshot은 raw storage shape가 아닌 canonical domain union만 노출해야 한다.
- 제거한 파생 snapshot 필드 없이 phase·format·score mode·handicap 변경이 같은 결과를 내야 한다.

### 커밋

```text
Task #73 Stage 2: 저장 mutation과 실시간 snapshot 경계 전환
```

## Stage 3 — 계산·화면 모델과 승자 전용 회귀 정비

### 산출물

신규:

- `mydocs/working/task_73_stage3.md`

수정:

- `src/domain/room-scoring.ts`
- `src/domain/tournament-scoring.ts`
- `src/domain/tournament-set-window.ts`
- `src/domain/tournament-result-validation.ts`
- `src/domain/tournament-standings.ts`
- `src/domain/room-standings.ts`
- 설정·결과 union을 소비하는 `src/app/r/[roomCode]/` 하위 모델과 표시 어댑터
- 관련 `tests/*.test.ts`

### 변경 내용

- Stage 1에서 확인한 설치 버전의 Client Component 경계 문서를 읽고 domain union이 클라이언트 번들에 서버 구현을 끌어들이지 않는지 확인한다.
- 상세 점수 계산 함수는 detailed result만 받고, 승자 집계 함수는 두 result variant를 명시적으로 처리하도록 API를 분리한다.
- handicap 계산은 enabled variant에서만 formula/max를 읽고 winner-only 결과에는 가짜 시작 점수를 적용하지 않는다.
- set window, 완료 검증, 순위와 point diff는 score mode를 좁힌 뒤 동작한다. winner-only는 set 승패만 반영하고 point diff에는 영향을 주지 않는다.
- 화면 모델과 편집 어댑터는 union narrowing 후에만 점수 또는 winner 필드에 접근하고, 하위 호환을 위한 0:0 winner 생성 코드를 제거한다.
- 승자 전용 경기의 완료, 수정, 재완료와 clear/re-entry, detailed 경기, handicap on/off, format별 세트 수, snapshot·Realtime 적용을 회귀 테스트로 고정한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/winner-only-sets.test.ts tests/tournament.test.ts tests/room-handicap.test.ts
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-match-display.test.ts tests/room-matrix-aggregates.test.ts tests/room-matrix-cell-display.test.ts
pnpm test
pnpm lint
git diff --check
```

- 승자 전용 완료·수정·재완료 저장 결과는 항상 `{ winner }`여야 한다.
- detailed 결과는 두 점수가 모두 있고 winner-only 필드와 혼합되지 않아야 한다.
- handicap과 point diff는 detailed variant에만 점수 의미를 적용해야 한다.
- format별 세트 수, room phase와 match status의 불가능한 조합이 타입·runtime 검증에서 차단되어야 한다.

### 커밋

```text
Task #73 Stage 3: 설정별 결과 소비자와 승자 전용 회귀 정비
```

## Stage 4 — 공식 계약 문서화와 통합 검증

### 산출물

신규:

- `mydocs/working/task_73_stage4.md`

수정:

- `docs/architecture.md`

수정 가능(통합 fixture 보강이 필요한 경우):

- `scripts/verify-local-supabase.mjs`
- `tests/supabase-schema.test.ts`

### 변경 내용

- `docs/architecture.md`의 경기방 JSONB 계약을 v3 기준으로 갱신한다.
- 저장 codec의 v1/v2/v3 read, v3 single-write, known-key canonicalization, unknown-field 보존과 단순 조회 무저장 정책을 문서화한다.
- 원자 설정과 파생값 표, format/point rule, score mode별 room/result, handicap enabled/disabled, phase/status별 room/match union을 TypeScript와 JSON 예시로 기록한다.
- snapshot에서 제거한 파생값과 단일 계산 경계, Realtime이 domain union을 사용하고 raw storage metadata를 노출하지 않는 경계를 기록한다.
- legacy `{ 0, 0, winner }`와 v2 설정이 v3로 정규화되는 예시, 호환 한계와 rollback 시 v3 read 지원 필요성을 기록한다.
- 로컬 Supabase 검증을 실행할 경우 기존 `.env.local`과 공유 스택을 보존하고, 시작한 스택은 성공·실패와 관계없이 Stage 종료 전에 중지한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts
pnpm lint
pnpm test
pnpm build
pnpm verify
rg -n 'schemaVersion|scoreMode|bestOfSets|handicap|phase|status|unknown|v1|v2|v3' docs/architecture.md src tests
git diff --check
```

- 공식 문서의 v3 JSON과 TypeScript union 예시가 실제 codec/domain schema와 일치해야 한다.
- 파생 중복 제거 목록과 남아 있는 semantic/식별 필드의 이유가 문서화되어야 한다.
- `pnpm verify`와 구조 경계 테스트가 통과해야 한다.
- 시작한 개발 서버나 Supabase 서비스가 남아 있지 않아야 한다.

### 커밋

```text
Task #73 Stage 4: v3 codec과 원자 설정 union 문서화
```

## 검증

- 각 Stage의 검증 명령은 `task-stage-report` 스킬로 단계 보고서를 작성하기 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않으며 원인과 수정 결과를 같은 Stage에서 해결한다.
- Stage 1 전수 감사에서 canonical 계약이나 예상 변경 파일이 달라지면 제품 코드 변경 전에 이 구현계획서를 갱신하고 다시 승인받는다.
- 문서 위치가 수행계획서 판단과 달라지면 공식 문서 변경 전에 계획서를 보정하고 승인받는다.
- 각 Stage 소스와 `mydocs/working/task_73_stage{N}.md`는 하나의 Stage 커밋으로 묶고 다음 Stage 승인을 기다린다.
- 모든 Stage 승인 후에만 `task-final-report` 스킬로 최종 보고서, 오늘할일 완료, 최종 검증과 PR 게시를 진행한다.

## 커밋

- Stage 1: codec·domain 계약·단위 테스트와 `task_73_stage1.md`
- Stage 2: application·Realtime·snapshot 경계와 `task_73_stage2.md`
- Stage 3: 계산·화면 모델·회귀 테스트와 `task_73_stage3.md`
- Stage 4: 공식 아키텍처 문서·통합 검증과 `task_73_stage4.md`
- 커밋 메시지는 각 Stage에 명시한 `Task #73 Stage {N}: ...` 형식을 사용하며 다음 Stage 변경을 섞지 않는다.

## 단계 의존성

- Stage 2는 Stage 1의 전수 감사표, v3 codec, 원자 설정과 domain union 검증 및 보고서 승인 후 진행한다.
- Stage 3은 Stage 2의 저장 mutation, Realtime, snapshot 경계 전환 검증 및 보고서 승인 후 진행한다.
- Stage 4는 Stage 3의 모든 결과 소비자와 승자 전용 회귀 검증 및 보고서 승인 후 진행한다.
- 최종 보고와 PR 게시는 Stage 4 통합 검증과 보고서 승인 후 진행한다.

## 위험과 대응

- **v3 범위 확장**: 원자 설정을 저장 계약까지 적용하면 새 schema version이 필요하다. v1/v2 fixture를 고정하고 dual-read/v3-single-write 및 단순 조회 무저장을 독립 검증한다.
- **unknown 필드와 known key 제거 충돌**: 객체별 known-key 집합과 recursive merge 규칙을 codec에 집중시키고 variant 전환 테스트로 금지 필드가 되살아나지 않게 한다.
- **작은 union의 조합 폭증**: 설정 축별 union을 독립 정의하고 room document, event, snapshot처럼 실제 상관관계 검증이 필요한 경계에서만 합성한다.
- **파생값 제거의 소비자 확산**: `bestOfSets`, snapshot 상태와 평탄화 handicap 사용처를 검색 목록으로 관리하고 타입 오류를 우회하지 않고 전부 파생 함수 또는 narrowing으로 전환한다.
- **Realtime 호환 오류**: 저장 raw type을 event에 재사용하지 않고 domain schema를 단일 소유자로 두며 event parser와 live reducer를 함께 검증한다.
- **Task #64 충돌**: #64 UI는 수정하지 않되 Stage 3에서 공용 winner-only 모델과 테스트를 완성하고, #73 merge 후 #64가 canonical 계약에 맞춰 재개하도록 한다.
- **검증 환경 미준비**: `node_modules`가 없으면 설치 필요성을 먼저 보고하고 승인된 dependency 설치만 수행한다. Docker 통합 검증이 필요하면 공유 스택 상태를 확인하고 시작한 서비스는 반드시 중지한다.

## 승인 요청 사항

- canonical 저장 형식을 `schemaVersion: 3`으로 올리고 v1/v2/v3 read, v3 single-write로 운영하는 방향
- v3에서 `bestOfSets`, `detailedScoreEnabled`, disabled handicap 세부값을 제거하고 원자 설정과 설정별 union만 저장하는 계약
- snapshot에서 `status`, `isCompleted`와 평탄화 handicap 설정을 제거하고 phase·handicap union을 단일 원본으로 사용하는 범위
- codec이 unknown 필드를 위치별로 보존하되 known key와 variant 금지 필드는 canonical writer가 완전히 소유하는 정책
- 4개 Stage의 산출물, 검증 명령, 커밋 메시지와 각 Stage 보고·승인 게이트
- Stage 4에서 `docs/architecture.md`에 v3 JSON, TypeScript union, 파생 규칙, legacy 정규화와 rollback 조건까지 공식 문서화하는 범위
