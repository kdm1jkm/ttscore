# Task #64 구현계획서 — “세트 점수만” 모드의 전체 UX 단순화

수행계획서: [`task_64.md`](task_64.md)
GitHub Issue: [#64](https://github.com/kdm1jkm/ttscore/issues/64)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 승자 전용 UX 상태 계약과 자동 인수 테스트 | `winner-only-match-view.ts`, `winner-only-ux-acceptance.test.ts` | 사용자 흐름, 표시 문구, 승수·수정·완료 상태 인수 테스트 |
| 2 | 방 설정과 경기 현황 단순화 | `room-controls.tsx`, 경기 목록·대진표 표시 | 모드 문구, 선수명 기반 결과, 편집·보기 진입 회귀 테스트 |
| 3 | 승자 입력과 읽기 전용 결과 단순화 | `winner-only-match-layout.tsx`, `winner-only-match-input.tsx` | 선택·수정·완료·읽기 전용·실시간 동기화 자동 검증 |
| 4 | 통합 검증과 인간 직접 인수 테스트 | 전체 검증 결과, `task_64_stage4.md` | 자동 인수 테스트, `pnpm verify`, 작업지시자 직접 승인 |

## 문서 위치 확인

수행계획서에서 승인된 대로 제품·사용자·기여자·외부 API·아키텍처 문서는 변경하지 않는다. 설계와 검증 결과는 Hyper-Waterfall 작업 산출물에만 기록한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 화면 자체의 문구와 상호작용으로 모드 의미를 전달 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_64_stage{N}.md` | OK | 각 Stage 소스·테스트와 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_64_report.md` | OK | 모든 Stage와 인간 직접 인수 테스트 승인 후 작성 |

## 공통 구현 원칙

- 선행 Task #73의 `DetailedSetResult | WinnerOnlySetResult` union과 `{ winner }` 저장 계약을 그대로 사용한다. 저장 codec, typed metadata, 서버 완료·수정·재완료 로직은 이번 task에서 다시 구현하지 않는다.
- Task #62의 `_controls`, `_matches`, `_matrix`, `_room` 폴더 경계를 유지하고 파일을 이전 위치로 되돌리거나 새 barrel을 추가하지 않는다.
- 설치된 Next.js 16.2.10 로컬 가이드의 서버/클라이언트 컴포넌트 경계를 따른다. `page.tsx`의 서버 로딩과 비동기 `params` 처리는 유지하고, 브라우저 상태·이벤트·실시간 구독은 기존 `WinnerOnlyMatchInput` 클라이언트 경계 안에 둔다.
- 기존 `selectMatchSetWinnerAction`과 서버의 `winner: "A" | "B"` 계약은 내부 데이터 표현으로 유지한다. A/B를 사용자 문구로 직접 노출하지 않고 표시 모델에서 선수 이름으로 변환한다.
- 서버 액션은 기존처럼 식별자와 변경값만 전달하고 서버 측 방 모드·권한·경기 검증을 유지한다. UX 변경을 이유로 저장 문서나 실시간 이벤트 payload를 확장하지 않는다.
- 상세 점수 입력의 `MatchInputClient`와 `MatchReadOnlyScreen`은 동작을 유지한다. 승자 전용 결과는 별도 layout Variation으로 만들어 임시 `1:0` 점수 변환을 제거한다.
- 색은 기존 `background`, `card`, `primary`, `score`, `foreground`, `muted-foreground`, `border` semantic token만 사용한다. hex 직접 사용, 새 글꼴·아이콘·UI 패키지 추가는 금지한다.
- 선수 이름은 display, 세트 번호·승수는 data, 안내·오류는 body 역할로 구분한다. 색상만으로 선택·승리·완료를 전달하지 않고 텍스트, `aria-pressed`, 접근성 이름을 함께 제공한다.
- 애니메이션은 기존 transition 범위 안에서 세트 선택과 저장 상태 피드백에만 사용하며 reduced-motion을 해치지 않는다. 자동 전환 뒤에도 이전 세트 수정 경로를 항상 노출한다.

## Stage 1 — 승자 전용 UX 상태 계약과 자동 인수 테스트

### 산출물

신규:

- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-view.ts`
- `tests/winner-only-ux-acceptance.test.ts`
- `mydocs/working/task_64_stage1.md`

수정:

- `tests/match-score-sync-model.test.ts`

### 변경 내용

- React와 브라우저 API에 의존하지 않는 `winner-only-match-view.ts`에 승자 전용 표시 모델을 만든다. 입력은 선수 이름, `bestOfSets`, 현재 세트, 세트 배열, 경기 상태, 방 완료·읽기 전용 여부이며 출력은 다음 책임만 가진다.
  - 선수별 전체 세트 승수와 경기 완료 여부
  - 세트 레일 항목의 `S{N}`, 선택 여부, 선수 이름 기반 승자 문구, 선택 가능 여부
  - 진행 전, 현재 세트 선택 대기, 저장 중, 경기 완료, 방 완료, 읽기 전용, 저장 오류의 안내 문구와 우선순위
  - 판정 면의 선택 상태와 비활성 조건
- 내부 승자 `A/B`는 표시 모델의 입력 경계에서 선수 이름으로 변환하고 반환 문구·접근성 이름에는 포함하지 않는다.
- 미래 세트는 직전 세트가 정해졌을 때만 레일에 노출하고, 완료된 이전 세트는 방이 편집 가능하면 다시 선택할 수 있게 한다. 자동 다음 세트 이동과 수정 가능성을 동시에 보존한다.
- 순수 표시 모델은 저장, 라우팅, 실시간 구독이나 React state를 소유하지 않는다. 기존 서버 액션과 sequence/revision 복구 모델은 그대로 둔다.
- 자동 **인수 테스트**는 Task #73에서 검증된 승자 전용 domain result를 입력으로 사용자 관점의 한 시나리오를 연결한다.
  1. `scoreMode: "winner_only"`의 첫 진입 표시를 준비한다.
  2. 첫 진입에서 1세트 선택 대기와 0:0 전체 승수를 확인한다.
  3. 첫 선수 승리 → 상대 선수 승리 순서로 입력해 자동 현재 세트와 1:1 표시를 확인한다.
  4. 이전 세트를 다시 선택해 승자를 수정하고, 세트 이력·전체 승수·다음 행동이 즉시 일치하는지 확인한다.
  5. 마지막 승자로 경기를 완료하고 편집 화면과 읽기 전용 화면의 결과가 같은지 확인한다.
- Task #73의 `room-realtime-mutations.test.ts`가 승자 전용 저장·완료·수정·재완료와 `{ winner }` 영속 형태를 이미 검증하므로 중복 수정하지 않는다.
- `match-score-sync-model` 테스트는 `kind: "final"` 응답이 최종 세트와 완료 상태를 잃지 않는지 명시한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/winner-only-ux-acceptance.test.ts tests/winner-only-sets.test.ts tests/match-score-sync-model.test.ts
pnpm lint
git diff --check
```

- 표시 모델의 사용자 문구와 접근성 이름에 단독 `A`, `B`, `A 승`, `B 승`이 없어야 한다.
- 진행 전·진행 중·수정 후·완료·읽기 전용 상태에서 선수별 세트 승수와 레일 승자가 일치해야 한다.
- 테스트는 CSS class 문자열만 확인하는 스냅샷이 아니라 입력 상태와 사용자에게 보일 의미를 검증해야 한다.
- 서버 저장 문서와 실시간 이벤트 스키마에는 변경이 없어야 한다.

### 커밋

```text
Task #64 Stage 1: 승자 전용 UX 상태 계약과 인수 테스트 구축
```

## Stage 2 — 방 설정과 경기 현황 단순화

### 산출물

신규:

- `mydocs/working/task_64_stage2.md`

수정:

- `src/app/r/[roomCode]/_controls/room-controls.tsx`
- `src/app/r/[roomCode]/_room/room-view-sections.tsx`
- `src/app/r/[roomCode]/_matches/room-matches.tsx`
- `src/app/r/[roomCode]/_matches/room-match-table.tsx`
- `src/app/r/[roomCode]/_matches/room-match-row.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix-cell-display.ts`
- `src/app/r/[roomCode]/_matrix/room-matrix-cell.tsx`
- `tests/room-access-ui.test.ts`
- `tests/room-match-display.test.ts`
- `tests/room-matrix-cell-display.test.ts`
- `tests/winner-only-ux-acceptance.test.ts`

### 변경 내용

- 방 설정의 기술 중심 문구를 행동 중심으로 바꾼다.
  - 그룹 레이블: `경기 결과 기록`
  - 상세 모드: `세트별 점수` / `11:7처럼 점수까지 기록`
  - 승자 전용 모드: `세트 승자만` / `각 세트에서 이긴 선수만 선택`
- 저장되는 `scoreMode` union과 서버 액션 호출은 바꾸지 않는다. 대진 생성 이후 비활성화 안내도 같은 사용자 어휘로 정리한다.
- `snapshot.room.scoreMode`를 경기 목록 구성요소까지 명시적으로 전달한다. 승자 전용 모드에서는 전체 세트 스코어와 `결과 입력` 또는 `결과 보기`만 남기고, 상세 점수용 점수 수정 진입을 렌더링하지 않는다.
- 상세 점수 모드의 미니 카드, 세트 점수 수정 모달과 기존 `진행/보기` 동작은 회귀 없이 유지한다. 공통 컴포넌트에 모드 추론을 숨기지 않고 호출자가 명시적인 mode prop을 전달한다.
- 목록의 열 제목과 행동 문구를 `세트 스코어`, `결과 입력`, `결과 보기`처럼 실제 결과를 설명하는 언어로 맞춘다. 좁은 화면에서도 sticky 행동 열이 선수 이름이나 전체 세트 스코어를 가리지 않는지 확인한다.
- 대진표는 기존 row 관점 `2:1` 세트 스코어를 유지한다. `matrixCellDisplay`가 상태, 스코어, 경기 번호를 포함한 접근성 레이블을 반환하게 해 색상·위치만으로 진행·완료를 판단하지 않게 한다.
- 승자 전용 모드의 목록·대진표 어디에도 내부 `A 승/B 승` 또는 상세 점수처럼 보이는 `0-0`이 나타나지 않도록 자동 인수 테스트를 확장한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/winner-only-ux-acceptance.test.ts tests/room-access-ui.test.ts tests/room-match-display.test.ts tests/room-matrix-cell-display.test.ts
pnpm lint
git diff --check
```

- 방 설정에서 두 기록 방식의 차이가 사용자가 수행할 행동으로 설명되어야 한다.
- 승자 전용 목록은 전체 세트 스코어와 결과 진입 행동만 표시하고 상세 점수 수정 affordance를 노출하면 안 된다.
- 편집·읽기 전용 링크는 각각 `결과 입력`, `결과 보기`로 구분되고 기존 접근 권한 경계를 우회하지 않아야 한다.
- 대진표의 시각 텍스트와 접근성 이름에서 승패·진행 상태가 일치해야 한다.
- 상세 점수 모드의 기존 목록과 세트 수정 테스트가 계속 통과해야 한다.

### 커밋

```text
Task #64 Stage 2: 방 설정과 경기 현황 UX 단순화
```

## Stage 3 — 승자 입력과 읽기 전용 결과 단순화

### 산출물

신규:

- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-layout.tsx`
- `mydocs/working/task_64_stage3.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `tests/room-access-ui.test.ts`
- `tests/client-component-boundaries.test.ts`
- `tests/winner-only-ux-acceptance.test.ts`

명시적 비변경:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`

### 변경 내용

- `WinnerOnlyMatchInput`은 실시간 sequence, 저장 transition, 세트 선택 state와 서버 액션 연결만 소유하고, 사용자 표시 계산은 Stage 1 모델, 레이아웃은 새 `winner-only-match-layout.tsx`에 위임한다.
- 현재 직접 구현한 헤더의 아이콘·세트 버튼 중복을 정리한다. `match-input-layout.tsx`에서 뒤로가기·전체화면 action cluster를 작은 공통 표현 컴포넌트로 추출하되 상세 점수 화면의 시각과 동작은 바꾸지 않는다.
- 세트 레일은 `S1`, `S2`처럼 실제 경기 순서를 표시한다. 완료 세트는 `{선수명} 승`, 현재 빈 세트는 `승자 선택`, 미래 세트는 조건이 충족될 때만 표시한다. 편집 가능 완료 세트는 버튼, 읽기 전용 세트는 정적 상태로 렌더링한다.
- 입력 본문은 두 선수의 큰 판정 면을 하나의 연속된 스코어보드처럼 구성한다. 각 면에는 선수 이름과 `이 세트 승리` 한 행동만 두고, 선택된 면은 텍스트와 `aria-pressed`를 함께 바꾼다. 별도 장식 카드, A/B 표기, 임시 점수는 추가하지 않는다.
- 저장 중에는 중복 입력만 막고 현재 선택과 세트 이력을 유지한다. 오류 문구는 `무엇을 저장하지 못했는지 + 다시 선택할 수 있음`을 명확히 안내하고 기존 recovery를 호출한다.
- 경기 승자가 정해져도 방이 편집 가능한 동안에는 `경기 완료 · 세트를 눌러 수정` 상태와 세트 레일을 유지해 정정을 허용한다. 방 전체가 완료되거나 읽기 전용 접근이면 모든 입력을 제거한 결과 화면을 렌더링한다.
- 읽기 전용 결과는 저장된 `winner`를 임시 `{1,0}` 점수로 바꾸지 않는다. Stage 1 모델이 계산한 선수별 전체 세트 승수, 경기 승자, 세트별 `{선수명} 승`을 그대로 표시한다.
- 상세 점수용 `MatchReadOnlyScreen`은 승자 전용 variation에 재사용하지 않고 변경하지 않는다. 이를 통해 상세 점수 표시와 승자 의미가 다시 섞이지 않게 한다.
- 모바일은 상단 세트 레일 아래 양쪽 판정 면이 가용 높이를 채우게 하고, 데스크톱도 같은 구조를 확대한다. 세로 높이 520px 이하, 폭 390px 부근, 1280px 이상에서 이름 말줄임·레일 스크롤·44px 이상 터치 목표를 확인한다.
- 포커스 링, `aria-live` 상태 안내, `aria-pressed`, disabled 상태를 명시하고 전체화면·뒤로가기의 기존 키보드 동작을 유지한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/winner-only-ux-acceptance.test.ts tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts tests/match-score-sync-model.test.ts tests/winner-only-sets.test.ts
pnpm lint
git diff --check
```

- 한 번의 선수 판정 면 선택으로 현재 세트 승자가 저장되고 다음 세트가 활성화돼야 한다.
- 완료된 이전 세트를 레일에서 다시 선택해 상대 선수로 수정할 수 있어야 하며 전체 세트 승수와 경기 완료 상태가 즉시 재계산돼야 한다.
- 읽기 전용과 방 완료 화면에는 입력 affordance가 없고 편집 화면과 같은 세트 결과를 보여야 한다.
- 승자 전용 화면은 `A`, `B`, 임시 `1:0` 세트 점수를 표시 모델로 사용하지 않아야 한다.
- 상세 점수 입력·읽기 전용 화면의 클라이언트 경계와 기존 테스트가 유지돼야 한다.

### 커밋

```text
Task #64 Stage 3: 승자 입력과 읽기 전용 결과 UX 단순화
```

## Stage 4 — 통합 검증과 인간 직접 인수 테스트

### 산출물

신규:

- `mydocs/working/task_64_stage4.md`

수정:

- 자동·수동 검증에서 발견된 Task #64 범위의 결함이 있을 때만 직접 관련 소스·테스트

로컬 전용·Git 제외 산출물:

- 필요 시 `.env.local`
- 로컬 Supabase 컨테이너와 테스트용 방 데이터

### 변경 내용

- Stage 1~3의 자동 인수 시나리오를 독립 실행해 필수 **인수 테스트** 통과를 확인한다.
- `pnpm verify`로 lint, 전체 Node 테스트, production build를 통합 검증한다.
- 현재 worktree에 `node_modules`가 없으면 lockfile을 바꾸지 않는 `pnpm install --offline --frozen-lockfile`로 기존 로컬 store를 연결한다. 오프라인 설치가 불가능하면 임의 버전 설치로 우회하지 않고 작업지시자에게 보고한다.
- 인간 테스트 전에 로컬 Supabase와 개발 서버를 기동하고 에이전트가 편집·읽기 전용 URL의 핵심 흐름을 사전 확인한다. 이미 같은 Compose 프로젝트를 다른 worktree가 사용 중이면 중단·초기화하지 않고 충돌 없는 환경을 조율한다.
- 작업지시자에게 아래 **인간 직접 인수 테스트** 체크리스트와 접속 URL을 제공하고 명시적 결과를 기다린다.
  1. 모바일 폭에서 `세트 승자만` 방을 만들고 설정 설명이 이해되는지 확인한다.
  2. 경기 목록에서 전체 세트 스코어와 `결과 입력`만으로 다음 행동을 찾을 수 있는지 확인한다.
  3. 1세트와 2세트 승자를 서로 다른 선수로 선택하고 자동 이동·1:1 상태를 확인한다.
  4. 1세트를 다시 열어 승자를 바꾸고 세트 이력·전체 승수·완료 상태가 즉시 맞는지 확인한다.
  5. 경기를 완료한 뒤에도 수정 경로가 발견 가능한지 확인한다.
  6. 읽기 전용 URL에서 입력 버튼 없이 선수별 승수와 세트별 승자가 같은지 확인한다.
  7. 데스크톱 폭에서 같은 흐름의 정보 계층, 긴 선수 이름, 키보드 포커스와 전체화면을 확인한다.
- 작업지시자가 합격을 명시하기 전에는 Stage 4 완료보고서와 커밋을 만들지 않는다. 피드백이 있으면 같은 Stage 범위에서 수정하고 자동 검증과 인간 직접 인수 테스트를 다시 수행한다.
- 인간 테스트가 끝나면 개발 서버와 이 Task가 시작한 로컬 컨테이너를 종료한다. 기존에 다른 작업이 시작한 서버·컨테이너는 중단하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/winner-only-ux-acceptance.test.ts
pnpm verify
git diff --check
git status --short
```

- 필수 **인수 테스트**가 독립 실행과 전체 테스트에서 모두 통과해야 한다.
- 필수 **인간 직접 인수 테스트**의 7개 항목을 작업지시자가 직접 확인하고 합격을 명시해야 한다.
- lint, 전체 테스트, production build 실패가 남아 있으면 완료 처리하지 않는다.
- 검증 후 Task #64가 시작한 로컬 개발 서버와 컨테이너가 실행 상태로 남아 있으면 안 된다.
- `git status --short`에는 Stage 4에서 승인된 결함 수정과 단계 보고서만 있어야 한다.

### 커밋

```text
Task #64 Stage 4: 통합 검증과 인간 직접 인수 테스트 완료
```

## 검증

- 각 Stage 검증 명령은 `task-stage-report`로 완료보고서를 작성하기 전에 실행한다.
- 실패한 검증이나 작업지시자의 불합격 피드백이 있으면 해당 Stage를 완료·커밋하지 않는다.
- 각 단계 보고서는 해당 Stage의 소스·테스트 변경과 같은 커밋에 포함한다.
- 자동 **인수 테스트**는 Stage 1에서 사용자 흐름 계약으로 먼저 구축하고 Stage 2·3에서 화면 표면을 연결하며 Stage 4에서 독립·전체 실행한다.
- **인간 직접 인수 테스트**는 에이전트의 브라우저 사전 확인으로 대체하지 않는다. 작업지시자의 실제 확인과 명시적 합격이 필수다.
- 상세 점수 모드, 데이터 계약, 서버 권한, 실시간 이벤트 또는 공식 문서 변경이 필요해지면 현재 Stage를 멈추고 구현계획서를 갱신한 뒤 승인을 다시 받는다.
- 자동화 인수 테스트를 위해 새 브라우저 테스트 패키지를 추가하지 않는다. 현재 Node 테스트와 순수 표시 모델로 결정적 사용자 흐름을 검증하고 실제 렌더링 판단은 인간 직접 인수 테스트로 보완한다.

## 커밋

- Stage 1: 표시 모델·자동 인수 테스트·관련 동기화 테스트와 `mydocs/working/task_64_stage1.md`
- Stage 2: 방 설정·경기 현황 UI와 관련 회귀 테스트 및 `mydocs/working/task_64_stage2.md`
- Stage 3: 승자 입력·읽기 전용 layout과 관련 회귀 테스트 및 `mydocs/working/task_64_stage3.md`
- Stage 4: 승인된 결함 보정이 있으면 해당 변경, 통합·인간 검증 결과와 `mydocs/working/task_64_stage4.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #64 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 표시 모델, 자동 인수 테스트와 단계 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 설정·현황 문구와 목록·대진표 표시가 승인된 뒤 진행한다.
- Stage 4는 Stage 3의 입력·읽기 전용 화면과 단계 보고서가 승인된 뒤 진행한다.
- Stage 4는 자동 인수 테스트 및 `pnpm verify` 통과 후 작업지시자의 인간 직접 인수 테스트 합격을 받아야 완료할 수 있다.
- 최종 결과보고서와 PR 게시 절차는 Stage 4 보고서 승인 뒤 `task-final-report`로 진행한다.

## 위험과 대응

- **표시 모델 과대화**: 저장·실시간·React state까지 순수 모델에 넣으면 책임이 다시 섞인다. 모델은 파생 표시와 상호작용 가능 여부만 반환하고 side effect는 기존 client에 남긴다.
- **모드 prop 전파 증가**: 목록 하위에 boolean이 늘 수 있다. 모드 의미가 필요한 경계에만 명시적으로 전달하고 전역 context나 숨은 winner 추론을 추가하지 않는다.
- **상세 점수 회귀**: 공통 action cluster 추출 외에는 상세 입력·읽기 전용 컴포넌트를 수정하지 않고 기존 직접 테스트와 build로 경계를 검증한다.
- **긴 선수 이름과 세트 레일 overflow**: 선수 이름은 판정 면에서 말줄임하되 접근성 이름에는 전체 이름을 유지한다. 레일은 가로 스크롤을 허용하고 action cluster를 가리지 않게 한다.
- **완료 후 수정 혼란**: 경기 완료와 방 완료를 분리한다. 경기만 완료됐으면 수정 안내와 레일 선택을 유지하고, 방 완료 또는 읽기 전용일 때만 입력을 제거한다.
- **실시간 복구 중 화면 점프**: 기존 sequence/revision 판정을 유지하고 저장 응답·원격 event·reconnect를 같은 표시 모델 입력으로 투영해 테스트한다.
- **문구 테스트 취약성**: 단순 source 정규식은 최소 경계 확인에만 사용하고 핵심 인수 테스트는 표시 모델의 의미 구조를 검증한다.
- **검증 환경 충돌**: 고정 Compose 프로젝트를 다른 worktree가 사용할 수 있다. Stage 4 기동 전에 소유 상태를 확인하고 다른 작업의 서버·컨테이너·데이터를 중단하거나 초기화하지 않는다.

## 승인 요청 사항

- Stage 1에서 선수 이름 기반 순수 표시 모델과 사용자 흐름 자동 인수 테스트를 먼저 구축하는 순서
- Stage 2에서 설정 문구를 `세트별 점수`와 `세트 승자만`으로 바꾸고 승자 전용 목록에서는 상세 세트 미니 카드를 제거하는 범위
- Stage 3에서 승자 전용 layout Variation을 별도로 만들고 상세 점수 `MatchReadOnlyScreen`의 임시 `1:0` 재사용을 제거하는 구조
- 경기 완료 후에는 수정 가능성을 유지하고, 방 완료 또는 읽기 전용일 때만 입력을 제거하는 상태 정책
- 새 브라우저 테스트 의존성 없이 Node 기반 자동 인수 테스트와 작업지시자의 인간 직접 인수 테스트를 함께 필수 게이트로 사용하는 검증 전략
- 4개 Stage의 산출물·검증 명령·커밋 메시지와 각 Stage 완료 후 승인 게이트

승인 후 Stage 1만 구현하고 `task-stage-report`로 완료보고서와 커밋을 만든 뒤 다음 Stage 승인을 요청한다.
