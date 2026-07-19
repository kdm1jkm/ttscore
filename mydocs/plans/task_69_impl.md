# Task #69 구현계획서

수행계획서: [`task_69.md`](task_69.md)
GitHub Issue: [#69](https://github.com/kdm1jkm/ttscore/issues/69)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 서브 순수 함수와 최소 데이터 계약 | `src/domain/table-tennis-serve.ts`, 세트 타입·문서 스키마 | 순수 함수 표 테스트, 문서 호환·NoSQL 키 생략 테스트 |
| 2 | 최초 서버 영속화와 교환 동기화 | 서비스·Server Action·입력 검증·실시간 변경 | CAS 난수 안정성, 권한·입력·저장·이벤트 테스트 |
| 3 | 현재 서버 표시와 교환 UI | 점수 입력·읽기 전용 서버 표시, 교환 조작 | 표시 측면·실시간 상태·접근성·반응형 검증 |
| 4 | 호환·NoSQL 생략·통합 검증 | 통합 회귀 테스트와 직접 시나리오 확인 | 전체 test·lint·build, 저장 JSON 표본·실시간 시나리오 |
| 5 | 서버 표시·조작 UI 개선 | 서버 강조 표시와 하단 조작 bar 재배치 | UI 회귀·접근성·반응형 검증, 데이터 계약 불변 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 실제 Stage 산출물은 일치한다. 제품 공식 문서는 변경하지 않고 계획·단계 보고·최종 보고만 내부 작업 산출물 경로에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `task_69_impl.md` | `mydocs/plans/` | `mydocs/plans/task_69_impl.md` | OK | 구현 전 단계 계약 |
| `task_69_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_69_stage{N}.md` | OK | 단계별 검증·승인 근거 |
| `task_69_report.md` | `mydocs/report/` | `mydocs/report/task_69_report.md` | OK | 최종 결과 보고 |

## 공통 구현 원칙

- 서버 관련 영속 데이터는 상세점수 결과·draft variant의 `initialServer: "A" | "B"` 하나뿐이다. `currentServer`, 교대 횟수, 듀스 상태는 저장하지 않는다.
- 세트 점수만 모드의 문서에는 `initialServer` 키가 존재하지 않아야 하며 `null`이나 빈 값도 허용하지 않는다.
- 현재 서버 계산과 최초 서버 교환은 `src/domain/`의 순수 함수가 소유한다. 난수·시간·DB·네트워크·React 상태를 참조하지 않고 입력을 변경하지 않는다.
- 현재 서버 계산은 `initialServer`, 양쪽 점수, `targetPoints`만 입력받는다. 양쪽이 `targetPoints - 1` 이상인 듀스 전에는 합산 점수 2점마다, 듀스부터는 매 점수마다 교대한다.
- 난수 선택은 서버 서비스 경계에서만 수행하고 CAS 재시도 동안 최초 선택을 재사용한다.
- 새 active 상세점수 세트에 서버 SOT가 없으면 편집 클라이언트가 마운트·세트 전환 후 멱등적인 Server Action을 호출한다. 서버가 `0:0` 세트와 무작위 최초 서버를 함께 실제화하며, 렌더 함수 안에서는 변경을 수행하지 않는다.
- 서버 교환 요청은 클라이언트가 원하는 서버 값을 보내지 않고 `roomCode`, `matchId`, `setIndex`만 보낸다. 서버가 현재 저장값을 다시 읽고 반대로 바꾼다.
- 모든 Server Action 입력은 화이트리스트 방식으로 검증하고 기존 편집 코드 권한, 경기 쓰기 rate limit, CAS 저장 경계를 재사용한다. Action 반환은 기존 최소 `MatchDraftSaveResult`만 사용한다.
- 일반 점수 저장은 클라이언트가 보낸 `initialServer`를 신뢰하지 않는다. 기존 서버 SOT를 세트 인덱스로 보존하고, 누락된 새 상세점수 세트만 서버에서 생성한다.
- v3 저장 codec은 `initialServer`를 unknown 확장 필드가 아닌 알려진 canonical 상세점수 키로 decode·encode한다. winner-only variant의 strict schema와 writer에는 이 키를 추가하지 않는다.
- 기존 좌우 교체는 브라우저 로컬 표시 선호이고 새 서버 교환은 공유 영속 데이터다. UI 문구·위치·접근성 이름에서 두 기능을 명확히 구분한다.
- 현재 worktree에는 `node_modules`가 없으므로 Stage 1 시작 전에 `pnpm install --frozen-lockfile`로 lockfile 고정 의존성을 복원한다. 제품 코드 작성 전 확인한 Next.js 16.2.10 설치 문서의 Client Components, 데이터 변경, Server Actions, 데이터 보안 규칙을 유지한다.

## Stage 1 — 서브 순수 함수와 최소 데이터 계약

### 산출물

신규:

- `src/domain/table-tennis-serve.ts`
- `tests/table-tennis-serve.test.ts`
- `mydocs/working/task_69_stage1.md`

수정:

- `src/domain/tournament-types.ts`
- `src/domain/room-scoring.ts`
- `src/domain/room-document.ts`
- `src/domain/room-document-codec.ts`
- `tests/room-scoring.test.ts`
- `tests/room-document.test.ts`

### 변경 내용

- 공통 서버 측면 타입과 `currentServer` 계산, 최초 서버 반전 함수를 도메인 모듈에 둔다.
- 일반 구간, 듀스 경계, 연장 듀스, 양쪽 최초 서버, 사용자 정의 `targetPoints`, 입력 불변을 테이블 기반 단위 테스트로 고정한다.
- `DetailedSetResult`와 상세점수 `DraftSetScore`에 선택적 `initialServer`를 추가하고 sanitizer가 유효한 값만 보존하게 한다. `WinnerOnlySetResult`에는 필드를 추가하지 않는다.
- 상세점수 문서 schema는 기존 v1·v2와 이미 저장된 v3 row를 읽기 위해 `initialServer` 부재를 허용하되, 값이 있으면 `A | B`만 허용한다.
- 상세점수/승자전용 판별 union의 strict schema로 winner-only 결과·draft의 `initialServer` 존재를 거부한다.
- `room-document-codec.ts`의 상세점수 projection과 set merge known-key 목록에 `initialServer`를 반영해 유효값만 canonical 왕복하고 invalid unknown 값이 보존되지 않게 한다.
- v1·v2·v3 저장 표본에서 winner-only JSONB에 서버 키가 없고, 상세점수 v3 JSONB는 유효한 한 키만 왕복하는지 검증한다.
- 이 Stage에서는 난수 생성, 서비스 mutation, Action, UI를 변경하지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/table-tennis-serve.test.ts tests/room-scoring.test.ts tests/room-document.test.ts
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #69 Stage 1: 서브 순수 함수와 최소 데이터 계약 구현
```

## Stage 2 — 최초 서버 영속화와 교환 동기화

### 산출물

신규:

- `mydocs/working/task_69_stage2.md`

수정:

- `src/server/room-application-service.ts`
- `src/server/rooms.ts`
- `src/app/actions/room-match-input.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts`
- `tests/room-application-service.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `tests/room-match-input.test.ts`
- `tests/room-write-access.test.ts`

필요 시 수정:

- `src/domain/room-events.ts` — 기존 `match.updated` 스키마가 새 세트 필드를 자동 수용하지 못할 때만 변경
- `src/server/room-snapshot-projector.ts` — 세트 타입 전파만으로 최초 서버가 snapshot에 포함되지 않을 때만 변경

### 변경 내용

- `EnsureMatchSetInitialServerInput`과 `SwapMatchSetInitialServerInput`을 `matchId`, `setIndex`만 가진 최소 변경 입력으로 추가한다.
- Action 입력에서 room code·UUID·0~6 세트 인덱스를 검증하고, 편집 코드 확인과 기존 경기 쓰기 rate limit을 거쳐 서비스에 전달한다.
- 멱등 초기화 mutation은 상세점수 모드와 편집 가능 경기만 허용한다. 대상 세트가 없으면 `0:0`으로 만들고, `initialServer`가 없을 때만 서버 난수를 한 번 생성해 저장한다.
- 같은 요청의 CAS 재시도에서는 준비된 최초 서버 값을 재사용한다. 이미 값이 있으면 난수를 다시 호출하거나 revision을 불필요하게 올리지 않는다.
- 서버 교환 mutation은 저장된 최초 서버를 순수 반전 함수로 바꾸며, 클라이언트가 보낸 서버 값을 수용하지 않는다.
- 점수 변경과 전체 세트 저장은 기존 서버 SOT를 보존한다. 새 상세점수 세트에는 서버가 값을 채우고, 세트 점수만 입력에서는 서버 키를 제거하는 대신 입력을 거부해 잘못된 계약을 조기에 드러낸다.
- 서버 초기화·교환은 기존 `match.updated` 이벤트와 `MatchDraftSaveResult`를 사용해 저장 결과와 실시간 payload를 일치시킨다.
- 읽기 전용 코드, 잘못된 match ID·set index, 세트 점수만 모드 요청이 쓰기를 만들지 않는지 검증한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts tests/room-match-input.test.ts tests/room-write-access.test.ts
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts tests/architecture-boundaries.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #69 Stage 2: 최초 서버 영속화와 교환 동기화 구현
```

## Stage 3 — 현재 서버 표시와 교환 UI

### 산출물

신규:

- `tests/match-serve-display.test.ts`
- `mydocs/working/task_69_stage3.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
- `tests/match-score-sync-model.test.ts`
- `tests/room-access-ui.test.ts`
- `tests/client-component-boundaries.test.ts`

필요 시 신규:

- `src/app/r/[roomCode]/m/[matchIndex]/match-serve-display.ts` — A/B 서버를 현재 좌우 표시로 변환하는 순수 UI 모델이 기존 파일에서 명확히 분리되지 않을 때만 추가

### 변경 내용

- 상세점수 편집 화면이 active 세트의 `initialServer` 부재를 감지하면 렌더 외부 effect에서 멱등 초기화 Action을 한 번 요청하고, 저장 응답을 기존 revision·실시간 순서 모델에 적용한다.
- active 세트의 현재 서버는 Stage 1 순수 함수로 계산하고 기존 좌우 표시 상태를 적용해 화면 측면으로 변환한다.
- 서버인 참가자의 이름 옆에 기존 `primary`·`card` 토큰을 사용한 작고 선명한 `서브` 상태표시를 둔다. 새 색상·폰트·장식은 추가하지 않고 점수판의 경기 상태 어휘로 읽히게 한다.
- 편집 화면 중앙 보조 영역에 텍스트가 보이는 `서브 교환` 조작을 두고, 기존 상단 `좌우 교체` 아이콘과 시각·접근성 이름을 구분한다. 저장 중 중복 클릭을 막고 실패 메시지는 기존 안내 영역에 표시한다.
- 진행 중 읽기 전용 화면은 같은 계산 결과로 서버 상태만 표시하고 교환 조작은 제공하지 않는다. 완료 경기와 세트 점수만 모드에서는 서버 표시·교환·초기화 요청이 모두 없다.
- 로컬 좌우 교체 후에도 실제 A/B 서버 SOT는 바뀌지 않고 표시 위치만 뒤집히며, 서버 교환은 모든 편집·읽기 전용 클라이언트에 실시간 반영되게 한다.
- 기존 Client Component 진입점 수를 늘리지 않고 `match-input-client.tsx` 아래의 작은 표시 컴포넌트·순수 모델로 책임을 제한한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/match-serve-display.test.ts tests/match-score-sync-model.test.ts tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/match-input-sets-model.test.ts tests/architecture-boundaries.test.ts
pnpm lint
git diff --check
```

수동 확인:

- 모바일·데스크톱에서 서버 상태표시가 이름·점수·버튼을 밀어내거나 잘리지 않는지 확인한다.
- 키보드 포커스, `서브 교환` 접근성 이름, pending·오류 상태를 확인한다.
- 좌우 교체는 로컬 표시만, 서버 교환은 공유 SOT만 바꾸는지 확인한다.
- 세트 점수만 모드와 완료 경기에서 관련 UI가 전혀 나타나지 않는지 확인한다.

### 커밋

```text
Task #69 Stage 3: 현재 서버 표시와 교환 UI 구현
```

## Stage 4 — 호환·NoSQL 생략·통합 검증

### 산출물

신규:

- `mydocs/working/task_69_stage4.md`

수정 가능:

- Stage 1~3 검증에서 수용 기준 충족에 직접 필요한 기존 소스·테스트 파일
- `tests/room-document.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `tests/match-score-sync-model.test.ts`

### 변경 내용

- 신규 상세점수 경기에서 최초 서버 초기화, 점수 증가·감소·직접 수정, 듀스, 서버 교환, 세트 전환, 경기 완료까지 통합 검증한다.
- 기존 v1·v2와 이미 저장된 v3 상세점수 row의 서버 키 부재를 읽고 active 세트의 첫 유효 초기화·점수 쓰기에서 v3 SOT가 채워지는지 검증한다.
- winner-only 경기의 scheduled·in_progress·completed v3 JSONB 표본 전체에 `initialServer`, `currentServer` 및 동등한 서버 키가 없는지 검증한다.
- 핸디캡 시작점수를 포함한 표시 점수 합으로 현재 서버가 계산되는지 확인한다.
- 편집·읽기 전용 재접속과 `match.updated` 실시간 이벤트 후 동일한 현재 서버가 표시되는지 확인한다.
- 전체 회귀에서 발견된 직접 결함만 최소 수정하고 새 기능·문서·패키지를 추가하지 않는다.
- 수동 검증을 위해 개발 서버를 사용했다면 완료 후 종료한다.

### 검증

```bash
pnpm test
pnpm lint
pnpm build
git diff --check
git status --short
```

수동 시나리오:

- 상세점수 경기 생성 → 경기 입력 진입 → 무작위 최초 서버 공유 확인
- 0:0 서버 교환 → 일반 점수 2점 교대 → 10:10 듀스 이후 매 점수 교대 확인
- 점수 감소·직접 수정 → 새로고침·읽기 전용 접속 → 동일 서버 확인
- 다음 세트 전환 → 독립된 무작위 최초 서버 생성·교환 확인
- 세트 점수만 경기 → 관련 UI 없음 및 저장 JSON 서버 키 없음 확인

### 커밋

```text
Task #69 Stage 4: 서버 기능 통합 검증과 회귀 보완
```

## Stage 5 — 서버 표시·조작 UI 개선

### 산출물

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/room-access-ui.test.ts`
- `mydocs/working/task_69_stage5.md`

### 변경 내용

- 현재 서버인 점수 카드를 테두리·배경으로 강조하고, `현재 서브` 레이블은 카드 크기를 바꾸지 않는 테두리 overlay로 표시한다.
- 점수 중앙의 `서브 교환` 버튼을 제거하고 하단 `MatchInputActions` 조작 bar 안에 `서브 바꾸기` 버튼을 둔다.
- `좌우 교체`와 `서브 바꾸기`를 문구·상태·저장 범위에서 구분한다. 서버 pending 중에는 서버 버튼만 비활성화한다.
- 읽기 전용 화면에는 같은 서버 강조만 유지하고 서버 조작은 노출하지 않는다.
- `initialServer` 저장 계약, server pure function, Server Action 입력과 실시간 이벤트 구조는 변경하지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts tests/match-serve-display.test.ts tests/client-component-boundaries.test.ts
node --env-file-if-exists=.env --test tests/*.test.ts
pnpm lint
pnpm build
git diff --check
```

수동 확인:

- 모바일·데스크톱에서 서버 카드 강조와 하단 버튼이 잘리지 않는지 확인한다.
- `서브 바꾸기`가 하단 control bar에만 있고 점수 중앙에는 없는지 확인한다.
- 서버 버튼 pending·키보드 포커스·접근성 이름을 확인한다.

### 커밋

```text
Task #69 Stage 5: 서버 표시와 하단 조작 UI 개선
```

## 검증

- 각 Stage 검증 명령은 `task-stage-report` 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획에 없는 데이터 키, 별도 실시간 이벤트, 새 Client Component 진입점, 새 패키지가 필요하면 구현을 멈추고 구현계획서를 갱신해 승인을 다시 받는다.
- 각 Stage의 수동 확인 결과와 한계는 해당 단계 보고서에 기록한다.
- Stage 4에서 전체 test·lint·build와 clean 상태를 확인한다.

## 커밋

- 각 단계의 소스·테스트와 `mydocs/working/task_69_stage{N}.md`를 같은 커밋에 묶는다.
- 커밋 메시지는 위에 명시한 `Task #69 Stage {N}: ...` 형식을 사용한다.
- 구현계획서 자체는 승인 전 별도 커밋으로 고정한다.

## 단계 의존성

- Stage 1은 순수 함수와 데이터 계약만 확정하며, 검증·보고서 승인 전 Stage 2를 시작하지 않는다.
- Stage 2는 Stage 1 타입·스키마를 기준으로 서버 권한·난수·CAS·실시간 계약을 구현한다.
- Stage 3은 Stage 2의 멱등 초기화·교환 Action과 저장 응답 계약이 승인된 뒤 UI에 연결한다.
- Stage 4는 Stage 1~3 보고서가 모두 승인된 뒤 통합·호환·NoSQL 생략을 검증한다.

## 위험과 대응

- **빈 세트 실제화가 상태를 앞당김**: 편집자가 점수 화면에 진입해 최초 서버를 공유하는 순간 `0:0` draft가 생기고 경기가 `in_progress`가 된다. 이를 경기 시작의 의미 있는 첫 상태로 취급하고, 단순 읽기 전용 진입과 렌더만으로는 쓰지 않는다.
- **React 개발 모드 effect 중복 실행**: 초기화 Action을 멱등하게 만들고, 기존 값이 있으면 revision·난수 호출·이벤트를 늘리지 않는다.
- **CAS 재시도 난수 변경**: 요청 수명 동안 준비된 값을 재사용하는 테스트를 둔다.
- **클라이언트 SOT 위조**: 점수 저장 입력의 `initialServer`를 신뢰하지 않고, 명시적 교환 Action도 목표값이 아닌 대상 식별자만 받는다.
- **기존 문서 호환**: v1·v2·v3 codec 읽기는 선택적으로 유지하되 신규 서비스 쓰기와 active 세트 초기화에서 누락값을 서버가 채우고 v3 canonical 형태로 저장한다.
- **세트 점수만 키 누출**: 문서 교차 검증과 저장 JSON 키 검사를 함께 두고 잘못된 서버 입력을 조용히 정규화하지 않는다.
- **좌우 교체 혼동**: `좌우 교체`와 `서브 교환`의 문구·아이콘·영속 범위를 분리하고 화면 테스트로 고정한다.
- **Server Action 직접 호출**: UI 노출 여부를 권한으로 간주하지 않고 Action 내부에서 입력, 편집 코드, 경기 상태, rate limit을 다시 검증한다.

## 승인 요청 사항

- 4개 Stage의 산출물·검증 명령·커밋 메시지
- 편집자가 새 active 세트 화면에 진입할 때 멱등 Action으로 `0:0 + initialServer`를 실제화하고 그 시점을 경기 진행 시작으로 보는 방식
- 서버 값을 클라이언트에서 지정하지 않고 초기화는 서버 난수, 교환은 서버가 현재 값을 반전하는 보안 경계
- 기존 토큰 안에서 이름 옆 `서브` 상태표시와 별도 `서브 교환` 텍스트 조작을 사용하는 UI 방향
- 각 Stage 완료 후 `task-stage-report`로 검증·커밋하고 다음 Stage 승인을 다시 받는 진행 방식

승인 후 Stage 1만 구현하고 완료보고서와 함께 커밋한 뒤 다음 Stage 승인을 요청한다.
