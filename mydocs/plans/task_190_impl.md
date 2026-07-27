# 구현계획서 — Task #190

수행계획서: [`task_190.md`](task_190.md)
GitHub Issue: [#190](https://github.com/kdm1jkm/ttscore/issues/190)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 데스크톱 입력 골격 재구성 | `match-input-client.tsx`, Stage 1 보고서 | 상위 레이아웃·상태 안내·모바일 흐름 보존 테스트 |
| 2 | 점수·보조 조작 밀도 개선 | `match-input-layout.tsx`, `match-score-controls.tsx`, Stage 2 보고서 | 터치 대상·ARIA·반응형 그룹화 테스트 |
| 3 | UI 회귀 검증과 실제 화면 확인 | `detailed-score-ux.test.ts`, 필요한 최소 보정, Stage 3 보고서 | lint·test·build·데스크톱/반응형 수동 확인 |
| 4 | 작업지시자 피드백 기반 모바일·조작 통합 보정 | `match-input-client.tsx`, `match-input-layout.tsx`, UI 테스트, Stage 4 보고서 | 모바일 패널·단일 뒤로가기·점수판 이동·문구·viewport 검증 |
| 5 | 제목 제거와 뒤로가기·세트 행 통합 | `match-input-client.tsx`, `match-input-layout.tsx`, UI 테스트, Stage 5 보고서 | 가시 문구 제거·단일 행·세트 스크롤·접근성 검증 |

## 문서 위치 확인

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 변경하지 않는다. 수행계획서와 동일하게 Hyper-Waterfall 작업 산출물만 `mydocs/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_190_impl.md` | OK | 승인된 수행계획을 단계 단위로 구체화한다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_190_stage{N}.md` | OK | 해당 Stage의 코드·검증과 함께 커밋한다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_190_report.md` | OK | Stage 5의 2차 피드백 반영 후 최종 검증 결과로 갱신한다. |

## Stage 1 — 데스크톱 입력 골격 재구성

### 산출물

신규:

- `mydocs/working/task_190_stage1.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `tests/ui/detailed-score-ux.test.ts`

### 변경 내용

- 모바일의 단일 세로 흐름을 기본값으로 유지한다.
- 데스크톱(`lg`)에서는 세트·상태 안내를 상단 컨텍스트 영역으로 묶고, 점수 입력과 주요 조작을 중앙의 제한된 너비 안에 배치한다.
- 상위 캔버스에 최대 너비와 카드형 경계를 적용해 넓은 화면에서 요소가 양끝으로 흩어지지 않게 한다.
- `aria-live="polite"`, 안전 영역 padding, 점수판 전환 및 뒤로가기 동작을 유지한다.

### 검증

```powershell
pnpm test -- tests/ui/detailed-score-ux.test.ts
git diff --check
```

### 커밋

```text
Task #190 Stage 1: 데스크톱 입력 화면 골격 재구성
```

## Stage 2 — 점수·보조 조작 밀도 개선

### 산출물

신규:

- `mydocs/working/task_190_stage2.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `tests/ui/detailed-score-ux.test.ts`

### 변경 내용

- 데스크톱에서 세트 선택 레일의 폭과 카드 크기를 조정해 상단 컨텍스트와 정렬한다.
- 점수 카드는 이름·현재 서브·점수 수정·증감 조작을 하나의 응집된 패널로 유지하면서 데스크톱의 여백과 크기 비율을 조정한다.
- 하단 보조 조작은 기존 의미와 순서를 유지하며, 데스크톱에서는 제한된 폭의 도구 영역으로 정렬한다.
- 모든 버튼의 최소 44px 터치 대상, 보이는 포커스, 기존 `aria-label`과 semantic element를 보존한다.

### 검증

```powershell
pnpm test -- tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/winner-only-ux-acceptance.test.ts
git diff --check
```

### 커밋

```text
Task #190 Stage 2: 점수와 보조 조작 영역 밀도 개선
```

## Stage 3 — UI 회귀 검증과 실제 화면 확인

### 산출물

신규:

- `mydocs/working/task_190_stage3.md`

수정:

- `tests/ui/detailed-score-ux.test.ts`
- Stage 1·2 대상 파일(검증에서 확인된 반응형·접근성 보정이 필요한 경우)

### 변경 내용

- 데스크톱 그룹화, 최대 너비, 모바일 기본 흐름, 낮은 높이 대응을 소스 기반 UI 회귀 테스트로 고정한다.
- Task #190 전용 포트 `10190`에서 실제 세부입력 화면을 확인하고 서버 종료 상태를 기록한다.
- 1024px 이상 데스크톱, 768px 전후, 좁은 모바일, 낮은 높이에서 오버플로·포커스·조작 가능성을 확인한다.
- 전체 lint·test·build로 기존 화면과 입력 흐름의 회귀를 확인한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
pnpm dev -p 10190
git diff --check
git status --short
```

- 포트 `10190`이 점유 중이면 다른 포트로 전환하지 않고 점유 상태를 보고한다.
- 실제 화면 확인 후 개발 서버가 종료되었는지 확인한다.

### 커밋

```text
Task #190 Stage 3: 세부입력 UI 회귀와 실제 화면 검증
```

## Stage 4 — 작업지시자 피드백 기반 모바일·조작 통합 보정

### 산출물

신규:

- `mydocs/feedback/task_190_feedback.md`
- `mydocs/working/task_190_stage4.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `tests/ui/detailed-score-ux.test.ts`
- `mydocs/report/task_190_report.md`

### 변경 내용

- 모바일에서도 세트·상태, 점수, 입력 도구에 같은 카드형 패널 경계와 간격을 적용하되 한 열 흐름을 유지한다.
- 입력 화면의 뒤로가기는 상단 toolbar 하나만 남기고 입력 도구의 중복 버튼을 제거한다.
- `점수판으로 전환`을 toolbar에서 입력 도구 section으로 이동한다.
- 조작 영역 이름을 `입력 도구`로 바꾸고 설명을 좌우 배치·서브·점수판 기능 중심으로 자연스럽게 다듬는다.
- 모바일·데스크톱 레이아웃과 접근성 버튼 수·section 소속을 회귀 테스트로 고정한다.

### 검증

```powershell
pnpm lint
pnpm test -- tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts
pnpm build
pnpm dev -p 10190
git diff --check
git status --short
```

- 390×844, 768×900, 1024×768, 1024×520에서 패널 계층·조작 밀도·잘림을 확인한다.
- 실제 DOM에서 `돌아가기`가 1개이고 `점수판으로 전환`이 `입력 도구` section 안에 있는지 확인한다.
- 화면 확인 후 포트 `10190`과 로컬 Supabase 프로젝트의 종료 상태를 기록한다.

### 커밋

```text
Task #190 Stage 4: 모바일 패널과 입력 도구 통합 보정
```

## Stage 5 — 제목 제거와 뒤로가기·세트 행 통합

### 산출물

신규:

- `mydocs/working/task_190_stage5.md`

수정:

- `mydocs/feedback/task_190_feedback.md`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `tests/ui/detailed-score-ux.test.ts`
- `mydocs/report/task_190_report.md`

### 변경 내용

- `MatchInputActions`에서 보이는 `입력 도구` 제목과 설명 문단을 제거한다.
- 조작 버튼 묶음의 semantic section은 `aria-label="점수 입력 조작"`으로 유지한다.
- `MatchInputToolbar`와 `MatchSetStrip`을 같은 컨텍스트 패널의 첫 행에 배치한다.
- 세트 navigation은 남은 폭을 사용하고, 세트가 많을 때 기존 가로 스크롤을 유지한다.
- 상태 안내는 같은 패널의 두 번째 행 전체 폭에 유지한다.

### 검증

```powershell
pnpm lint
pnpm test -- tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts
pnpm build
pnpm dev -p 10190
git diff --check
git status --short
```

- 실제 DOM에서 보이는 `입력 도구` 제목·설명이 없고 `점수 입력 조작` region은 존재하는지 확인한다.
- 390×844, 1024×768, 1024×520에서 뒤로가기와 세트 navigation이 한 행을 공유하는지 확인한다.
- 화면 확인 후 포트 `10190`과 로컬 Supabase 프로젝트의 종료 상태를 기록한다.

### 커밋

```text
Task #190 Stage 5: 뒤로가기와 세트 선택 행 통합
```

## 검증

- 각 Stage 검증은 단계 보고서 작성 전에 실행한다.
- 모바일 기본 구조에 `lg:` 데스크톱 향상을 더하는 mobile-first 방식으로 구현한다.
- 기존 semantic element, `aria-live`, 버튼 이름, 포커스 표시와 최소 터치 대상을 유지한다.
- 실패한 검증이나 확인하지 못한 시나리오는 완료로 기록하지 않는다.
- Next.js 16의 로컬 CSS·접근성·Client Component 가이드를 기준으로 Tailwind 유틸리티를 기존 클라이언트 경계 안에서 사용한다.

## 커밋

- 구현계획서: `Task #190: 구현계획서 작성`
- 각 Stage의 코드·테스트와 `mydocs/working/task_190_stage{N}.md`를 같은 커밋에 묶는다.
- 단계 커밋은 `Task #190 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 상위 데스크톱 골격과 모바일 기본 흐름이 검증된 뒤 진행한다.
- Stage 3은 Stage 2의 조작 영역과 접근성 계약이 검증된 뒤 진행한다.
- Stage 4는 최종 보고 후 작업지시자가 남긴 UI 피드백을 기준으로 진행한다.
- Stage 5는 Stage 4 확인 후 작업지시자가 남긴 2차 UI 피드백을 기준으로 진행한다.
- Stage 5 보고서 완료 후 최종 결과보고서를 갱신하며, PR 게시에는 별도 승인을 받는다.

## 위험과 대응

- **낮은 높이에서 잘림**: 기존 `max-height:520px` 변형을 보존하고 Stage 3에서 landscape 크기를 확인한다.
- **데스크톱 전용 규칙의 모바일 누출**: 기본 클래스는 현재 모바일 흐름을 유지하고 구조적 변경을 `lg:` 이상에 한정한다.
- **시각적 밀도와 터치성 충돌**: 간격은 줄이되 버튼 높이 44px와 점수 입력의 명확한 클릭 영역은 유지한다.
- **접근성 회귀**: `aria-live`, `aria-current`, `aria-pressed`, icon-only 버튼 이름과 focus-visible 스타일을 테스트·수동 확인한다.

## 승인 요청 사항

- 작업지시자의 “최종보고서까지 승인” 지시에 따라 위 3개 Stage를 순차 수행하고 각 단계 보고서와 최종 결과보고서까지 작성한다.
- PR 게시·merge는 이번 승인 범위에서 제외한다.
