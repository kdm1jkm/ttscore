# Task #41 구현계획서 — JSONB 문서 지향 구조 단순화

수행계획서: [`task_41.md`](task_41.md)
GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | JSONB 키 조사와 목표 구조 확정 | `task_41_jsonb_structure.md`, Stage 1 보고서 | 키 사용처·생명주기·후보 구조 비교와 JSONB 표본 검토 |
| 2 | 버전 호환 문서 스키마 구현 | `room-document.ts`, 문서 스키마 테스트, Stage 2 보고서 | v1 호환 읽기·최신 형식 쓰기·엄격 검증 테스트 |
| 3 | 문서 지향 읽기·쓰기 전환 | 애플리케이션 서비스·프로젝터·관련 타입과 회귀 테스트, Stage 3 보고서 | CAS·참가자·대진·점수·순위·내부 계약 회귀 검증 |
| 4 | Supabase 통합 검증과 공식 문서화 | Supabase 검증 스크립트·아키텍처 문서, Stage 4 보고서 | 실제 JSONB 전후 비교·전체 검증·로컬 스택 종료 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 키별 후보와 선택 근거는 이슈별 기술 조사 문서에 남기고, 승인된 최종 구조와 장기 제약만 기존 공식 아키텍처 문서에 반영한다. Hyper-Waterfall 운영 매뉴얼은 변경하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 키별 조사와 목표 JSONB 표본 | `mydocs/tech/` | `mydocs/tech/task_41_jsonb_structure.md` | OK | Stage 1의 설계 근거와 대안 비교 |
| 공식 JSONB 구조와 호환 정책 | `docs/` | `docs/architecture.md` | OK | Stage 4에서 승인된 결과만 반영 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_41.md`, `mydocs/plans/task_41_impl.md` | OK | 승인된 범위와 Stage 계약 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_41_stage{N}.md` | OK | 각 Stage 결과와 다음 단계 승인 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_41_report.md` | OK | 모든 Stage 승인 후 `task-final-report`에서 작성 |

## Stage 1 — JSONB 키 조사와 목표 구조 확정

### 산출물

신규:

- `mydocs/tech/task_41_jsonb_structure.md`
- `mydocs/working/task_41_stage1.md`

수정:

- `mydocs/plans/task_41_impl.md` (Stage 1 피드백으로 목표 구조가 바뀌는 경우)

### 변경 내용

- 현재 v1 JSONB의 모든 키를 방 설정, 참가자, 대진, 확정 세트, 입력 초안으로 나누고 생성·읽기·갱신·검증 사용처를 추적한다.
- 참가자 편집은 대진 생성 전까지만 가능하고 대진 생성 뒤 배열과 참가자가 잠긴다는 생명주기, revision CAS 재시도, 점수 입력과 교정 흐름을 기준으로 안정 식별 필요성을 판단한다.
- 다음 후보를 최소 비교한다.
  - 기존 UUID·외래 키식 참조 유지안
  - 안정 UUID를 유지하면서 상태별 빈 placeholder만 제거하는 안
  - 안정 UUID와 semantic field를 유지하고 대진에 참가자 스냅샷을 넣는 안
  - 이름·배열 위치를 식별자로 쓰는 공격적 축약안은 비교하되 채택하지 않는다.
- 각 키를 `안정 식별`, `도메인 의미`, `접근 지역성을 위한 중복`, `빈 placeholder`, `v1 호환 전용`으로 분류한다.
- 참가자 ID 맵 조합 수, 저장 크기, semantic field 보존, 중복 값 일관성, 동시 수정 안정성과 기존 데이터 변환 난도를 비교한다.
- 선택안의 v1·최신 JSONB 대표 표본, v1에서 최신 형식으로의 변환 규칙, 제거 키와 중복 키의 근거를 문서에 고정한다.
- Stage 1 승인 전에는 제품 코드와 공식 아키텍처 문서를 수정하지 않는다.

### 검증

```powershell
rg -n 'schemaVersion|roundIndex|sequenceIndex|playerAMemberId|playerBMemberId|status|updatedAt|member\.id|match\.id' src tests scripts docs
rg -n '^## (현재 구조|접근 패턴과 생명주기|후보 비교|키별 판단|목표 JSONB 표본|v1 호환 변환|선택 근거|남은 리스크)$' mydocs/tech/task_41_jsonb_structure.md
git diff --check
```

- 현재 키마다 최소 한 개의 사용처 또는 미사용 근거가 연결되어야 한다.
- 목표 JSONB 표본은 새 문서 생성, 진행 중 초안, 확정·교정 경기를 표현할 수 있어야 한다.
- 중복을 선택한 값은 생명주기상 불일치가 생기지 않는 이유가 기록되어야 한다.

### 커밋

```text
Task #41 Stage 1: JSONB 목표 구조와 키별 판단 확정
```

Stage 1 보고 뒤 작업지시자 피드백으로 목표 구조를 보정하면 다음 하위 단계 커밋으로 기록한다.

```text
Task #41 [Stage 1.1]: 안정 식별과 문서 의미 보존 방향 보정
```

## Stage 2 — 버전 호환 문서 스키마 구현

### 산출물

신규:

- `tests/room-document.test.ts`
- `mydocs/working/task_41_stage2.md`

수정:

- `src/domain/room-document.ts`

수정 가능(Stage 1에서 타입 소유권 변경이 확정된 경우):

- `src/domain/room-types.ts`
- `src/domain/room-match-draft-snapshot.ts`

### 변경 내용

- 제품 소스 수정 전에 `node_modules/next/dist/docs/`의 현재 설치 버전 문서를 확인한다. `node_modules`가 없다면 lockfile을 변경하지 않는 `pnpm install --frozen-lockfile`로 검증 환경을 준비한 뒤 관련 서버·데이터 변경 가이드를 읽는다.
- Stage 1에서 승인된 안정 UUID·semantic field 보존 스키마를 Zod의 엄격한 버전별 스키마로 구현한다.
- v1 입력은 호환 파서에서 최신 내부 문서로 변환하고, 신규 저장 직렬화는 최신 버전만 출력하는 dual-read/single-write 경계를 만든다.
- 기존 호출부를 한 번에 깨지 않도록 Stage 3 전환에 필요한 호환 어댑터를 같은 모듈 안에 최소 범위로 둔다. 새 repository, factory 또는 별도 저장 계층은 만들지 않는다.
- 대표 v1 표본, 최신 표본, player snapshot과 원본 불일치, status별 점수 모양, 잘못된 참조·혼합 버전 문서를 전용 테스트로 검증한다.
- 직렬화 결과를 객체 전체 비교해 UUID·라운드·순서·상태·점수 의미가 보존되고 빈 `sets`·null `draft`만 제거됐는지 고정한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts
node --env-file-if-exists=.env --test tests/room-model.test.ts tests/room-match-draft-snapshot.test.ts
pnpm lint
git diff --check
```

- v1과 최신 표본이 같은 최신 내부 의미로 해석되어야 한다.
- 최신 직렬화 결과에는 v1 평면 참가자 참조와 상태 불일치 placeholder가 없어야 한다.
- 참가자·대진 UUID와 semantic field는 그대로 남아야 한다.
- 엄격 검증이 알 수 없는 키와 구조적으로 불가능한 문서를 거부해야 한다.

### 커밋

```text
Task #41 Stage 2: 버전 호환 문서 스키마 구현
```

## Stage 3 — 문서 지향 읽기·쓰기 전환

### 산출물

신규:

- `mydocs/working/task_41_stage3.md`

수정:

- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `tests/room-application-service.test.ts`

수정 가능(Stage 1 목표 구조와 참조 제거 범위에 따라):

- `src/domain/room-types.ts`
- 관련 `tests/*.test.ts`

### 변경 내용

- 방 생성과 모든 mutation이 최신 저장 형식만 기록하도록 Stage 2 직렬화 경계를 연결한다.
- 대진 생성 시 안정 `memberId`, `displayName`, `skillLevel`을 가진 `playerA`·`playerB` 스냅샷을 만들도록 전환한다.
- v1 방을 읽은 뒤 실제 변경하면 문서 전체가 최신 형식으로 저장되는지 검증한다. 단순 조회만으로 운영 데이터를 쓰지 않는다.
- 참가자·대진 UUID 기반 `RoomSnapshot`, Server Action, rate limit과 Realtime payload 계약은 유지한다.
- CAS 충돌 시 안정 UUID로 최신 문서의 같은 참가자·대진에 사용자 의도를 재적용하는 현재 보장을 유지한다.
- 프로젝터, 핸디와 순위 입력은 player snapshot의 ID·이름·부수를 직접 사용해 참가자 ID 맵 조합을 제거한다.
- status별로 예정 대진은 점수 키가 없고, 진행 대진은 draft만, 확정·교정 대진은 sets만 저장하도록 mutation을 맞춘다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-application-service.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-match-draft-snapshot.test.ts tests/room-standings.test.ts
rg -n 'playerAMemberId|playerBMemberId|playerA|playerB|roundIndex|sequenceIndex|status|updatedAt|member\.id|match\.id' src tests
pnpm test
pnpm lint
git diff --check
```

- `playerAMemberId`, `playerBMemberId` 저장 참조는 v1 호환 변환에만 남고 최신 경로는 player snapshot을 사용해야 한다.
- 참가자·대진 UUID, 라운드·순서·상태와 점수 semantic field는 유지돼야 한다.
- 기존 v1과 신규 문서에서 참가자·대진·점수·순위·교정 결과가 같아야 한다.
- CAS 충돌 재시도 뒤 mutation 대상이 바뀌지 않아야 한다.

### 커밋

```text
Task #41 Stage 3: 문서 지향 읽기 쓰기 전환
```

## Stage 4 — Supabase 통합 검증과 공식 문서화

### 산출물

신규:

- `mydocs/working/task_41_stage4.md`

수정:

- `scripts/verify-local-supabase.mjs`
- `docs/architecture.md`

수정 가능(Stage 1에서 DB 제약 변경 필요성이 입증된 경우에만):

- `supabase/schema.sql`
- `tests/supabase-schema.test.ts`

### 변경 내용

- 로컬 Supabase 검증에 실제 최신 방 문서 저장, v1 문서 삽입 후 읽기·변경·최신 형식 저장, revision CAS 충돌과 JSONB 표본 조회를 추가한다.
- 변경 전 v1 표본과 변경 후 최신 표본의 직렬화 크기, semantic field 보존과 ID 맵 조합 여부를 Stage 1 기준으로 비교한다. 참가자 스냅샷 때문에 크기가 늘어난 부분은 읽기 지역성 개선의 명시적 비용으로 기록한다.
- v1 평면 참가자 참조와 상태 불일치 placeholder가 실제 `rooms.data`에 남지 않고, 안정 ID와 semantic field가 보존되는지 검증한다.
- `docs/architecture.md`에 승인된 최신 JSONB 구조, aggregate·중첩 원칙, 중복 허용 조건, v1 호환 읽기와 최초 변경 시 최신화 정책을 반영한다.
- 공식 문서에는 최종 계약만 남기고 후보 비교와 이슈별 세부 판단은 `mydocs/tech/task_41_jsonb_structure.md`를 참조한다.
- 로컬 Supabase 스택을 시작했다면 검증 성공·실패와 관계없이 작업 종료 전에 `pnpm supabase:down`을 실행하고 실행 상태가 남지 않았는지 확인한다.

### 검증

```powershell
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm verify
rg -n 'playerAMemberId|playerBMemberId|playerA|playerB|roundIndex|sequenceIndex|status|updatedAt' src tests scripts docs
git diff --check
```

- 로컬 Supabase 검증 로그에 v1 호환 읽기, 최신 형식 저장, JSONB 전후 비교와 CAS 결과가 포함되어야 한다.
- `pnpm supabase:down` 후 TTScore용 로컬 서비스가 실행 상태로 남지 않아야 한다.
- 공식 아키텍처 문서와 실제 스키마·호환 동작이 일치해야 한다.
- `pnpm verify`가 통과해야 한다.

### 커밋

```text
Task #41 Stage 4: Supabase 통합 검증과 JSONB 구조 문서화
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 각 Stage 종료 시 `task-stage-report` 스킬로 검증 결과와 남은 리스크를 기록하고 작업지시자 승인을 받는다.
- Stage 1에서 목표 구조나 예상 변경 파일이 이 계획과 달라지면 Stage 2 전에 구현계획서를 갱신하고 승인을 다시 받는다.
- Stage 2 이후 제거 대상 키가 바뀌면 코드부터 수정하지 않고 Stage 1 근거와 구현계획서를 먼저 보정한다.
- 모든 Stage 승인 후에만 `task-final-report` 스킬로 최종 보고서, 오늘할일 완료, 최종 커밋과 PR 게시를 진행한다.

## 커밋

- Stage 1: 키별 조사·목표 JSONB 구조와 `task_41_stage1.md`
- Stage 2: 버전 호환 스키마·전용 테스트와 `task_41_stage2.md`
- Stage 3: 읽기·쓰기 전환·회귀 테스트와 `task_41_stage3.md`
- Stage 4: Supabase 검증·공식 문서와 `task_41_stage4.md`
- 각 커밋은 `Task #41 Stage {N}: ...` 형식을 사용하며 다음 Stage 변경을 섞지 않는다.

## 단계 의존성

- Stage 2는 Stage 1의 목표 JSONB 표본, 제거·중복 키와 v1 변환 규칙 승인 후 진행한다.
- Stage 3은 Stage 2의 호환 스키마와 직렬화 테스트 승인 후 진행한다.
- Stage 4는 Stage 3의 전체 읽기·쓰기 전환과 회귀 검증 승인 후 진행한다.
- 최종 보고와 PR 게시는 Stage 4 통합 검증과 보고서 승인 후 진행한다.

## 위험과 대응

- **Stage 1에서 목표 구조가 달라지는 경우**: 제품 코드 변경 전에 조사 문서와 구현계획서를 보정하고 승인을 다시 받는다.
- **안정 식별 의미 손실**: 참가자·대진 UUID와 이를 사용하는 mutation·Realtime 계약을 회귀 테스트로 고정한다. 이름·배열 위치 기반 식별은 채택하지 않는다.
- **중복 값 불일치**: 중복은 참가자 잠금 또는 단일 mutation으로 동기화되는 값에만 허용하고 회귀 테스트로 고정한다.
- **v1 호환 누락**: 운영 데이터 대표 표본을 테스트 fixture로 고정하고 dual-read/single-write를 독립 검증한다.
- **내부 계약 변경 확산**: 저장 player snapshot 적용에 직접 필요한 서비스·프로젝터만 변경하고 UUID 기반 UI·Server Action·Realtime 계약과 #42 실시간 구독 변경은 제외한다.
- **검증 환경 미준비**: `node_modules`와 로컬 Supabase 준비 상태를 Stage 시작 시 확인한다. 외부 설치·Docker 실행 승인이 필요하면 해당 시점에 요청하고 검증 한계를 숨기지 않는다.
- **로컬 서버 잔존**: 시작한 Supabase 또는 개발 서버는 해당 Stage 종료 전에 반드시 중지한다.

## 승인 요청 사항

- Stage 1에서 제품 코드보다 먼저 목표 JSONB 표본과 키별 제거·중복 판단을 확정하고 승인받는 순서
- 참가자·대진 UUID와 라운드·순서·상태·점수 semantic field를 유지하고 이름·배열 위치 기반 식별을 사용하지 않는 기준
- Stage 2에서 v1 호환 읽기와 최신 형식 쓰기 경계를 독립 구현·검증하는 범위
- Stage 3에서 참가자·대진 UUID 기반 내부 계약은 유지하고 서비스·프로젝터의 참가자 조합만 player snapshot으로 바꾸는 범위
- Stage 4에서 실제 Supabase JSONB 전후 비교와 기존 `docs/architecture.md` 공식 계약 갱신을 함께 검증하는 범위
- 각 Stage 산출물·검증 명령·커밋 메시지와 Stage별 승인 게이트
