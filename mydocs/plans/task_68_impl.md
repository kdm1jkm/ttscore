# Task #68 구현계획서 — 세부 점수 입력 화면의 기본 0 표시 복원

수행계획서: [task_68.md](task_68.md)
GitHub Issue: [#68](https://github.com/kdm1jkm/ttscore/issues/68)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 표시값 분리와 기본 0 복원 | 세부 점수 화면 표시 변환, 접근성 이름, 단위 테스트 | 미입력·명시적 0·양수 표시와 모달 원본값 경계 |
| 2 | 입력·저장 경계 회귀 검증 | 직접 입력·증감·삭제·Realtime 관련 회귀 확인과 최소 보정 | Task #34 선택적 점수 및 저장·동기화 테스트 |
| 3 | 통합·브라우저 검증 | 전체 자동 검증, 가능한 수동 시나리오, Stage 3 보고서 | 전체 테스트·lint·build·화면 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 제품·사용자·기여자·외부 API·아키텍처 문서는 생성하거나 수정하지 않고, 구현계획서와 Stage 보고서만 표준 `mydocs/` 경로에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 문서 | 해당 없음 | 해당 없음 | OK | 공개 계약과 사용 절차를 바꾸지 않는 표시 회귀 수정이다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_68_impl.md` | OK | 승인된 수행계획을 Stage 단위로 구체화한다. |
| Stage 보고서 | `mydocs/working/` | `mydocs/working/task_68_stage{1,2,3}.md` | OK | 각 Stage의 소스·검증 결과와 같은 커밋에 포함한다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_68_report.md` | OK | Stage 3 승인 뒤 최종 절차에서 작성한다. |

## Stage 1 — 표시값 분리와 기본 0 복원

### 선행 조건

- 의존성 환경에서 `node_modules/next/dist/docs/`의 현재 Next.js 16 클라이언트 컴포넌트·상태 처리 관련 가이드를 읽고 적용 가능한 제약을 확인한다.
- 현재 worktree에는 해당 `node_modules` 경로가 없으므로, 가이드 확인이 가능해지기 전에는 소스 코드를 수정하지 않는다.

### 산출물

신규:

- `mydocs/working/task_68_stage1.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `tests/match-input-draft.test.ts`

### 변경 내용

- 선택적 점수 `number | undefined`를 세부 점수 화면에 표시할 숫자로 바꾸는 작은 순수 함수를 `match-display-side.ts`에 둔다. `undefined`는 `0`, 명시적 `0`은 `0`, 그 밖의 숫자는 원래 값을 반환한다.
- `ScoreSide`는 시각적 점수와 `aria-label`에 같은 표시값을 사용한다. 미입력 상태에서도 화면과 접근성 이름 모두 현재 점수를 `0`으로 전달한다.
- `openKeypad`는 표시값이 아니라 기존 `score` prop을 계속 사용한다. 미입력 `undefined`는 빈 문자열로 열고, 명시적 `0`은 기존 정책에 따라 숫자 편집값으로 연다.
- `onScoreChange`, `onMinus`, `onPlus` 콜백과 드래프트 저장 계약은 변경하지 않는다. 표시용 `0`이 렌더링만으로 저장 요청을 만들지 않게 한다.
- 순수 함수 테스트로 미입력, 명시적 `0`, 양수의 표시를 고정하고 기존 좌우 교환·세트 카드 테스트를 유지한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/score-keypad.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #68 Stage 1: 세부 점수 기본 0 표시 복원
```

Stage 보고서 `mydocs/working/task_68_stage1.md`를 위 소스·테스트와 같은 커밋에 포함한다.

## Stage 2 — 입력·저장 경계 회귀 검증

### 산출물

신규:

- `mydocs/working/task_68_stage2.md`

수정:

- Stage 1 이후 직접 관련 테스트에서 확인된 수용 기준 위반을 고치는 최소 소스·테스트 파일만 수정

### 변경 내용

- 미입력 점수의 직접 수정 모달이 빈 값으로 열리고, 명시적으로 입력한 `0`이 `undefined`와 구분되는 기존 키패드 문자열 변환을 확인한다.
- 미입력 상태에서 `+`와 `-` 요청이 기존 도메인 정책의 `(currentScore ?? 0) + delta` 경로를 사용하며, 표시값 자체가 요청 payload로 전달되지 않는지 확인한다.
- 빈 값 적용의 명시적 삭제, 마지막 입력 삭제의 드래프트 clear, 명시적 `0` 저장과 Realtime draft·clear 복원을 관련 기존 테스트로 검증한다.
- 실패가 발견되면 수용 기준에 직접 필요한 최소 보정만 수행한다. 서버·도메인·Realtime 계약이 이미 통과하면 해당 파일은 수정하지 않고 검증 결과만 Stage 보고서에 기록한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/score-keypad.test.ts tests/match-score-sync-model.test.ts tests/room-match-input.test.ts tests/room-scoring.test.ts tests/room-match-draft-decision.test.ts tests/room-application-service.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #68 Stage 2: 점수 입력과 저장 경계 회귀 검증
```

검증만으로 통과한 파일은 불필요하게 수정하지 않는다. Stage 보고서 `mydocs/working/task_68_stage2.md`에는 실행 결과와 수정 여부를 기록해 단독 또는 직접 보정 파일과 함께 커밋한다.

## Stage 3 — 통합·브라우저 검증

### 산출물

신규:

- `mydocs/working/task_68_stage3.md`

수정:

- Stage 1~2 통합 검증에서 발견되어 수용 기준 충족에 직접 필요한 테스트 또는 소스 파일만 최소 보정

### 변경 내용

- 전체 테스트, lint와 Next.js 프로덕션 빌드로 Stage 1~2 변경을 통합 검증한다.
- 로컬 애플리케이션 환경이 준비되어 있으면 세부 점수 입력 화면에서 최초 `0` 표시, 직접 수정 모달의 빈 값, 명시적 `0`, 증감, 삭제, 새로고침·재접속을 확인한다.
- 데스크톱과 모바일 viewport에서 점수 `0`이 잘리지 않고 접근 가능한지 확인한다. 검증을 위해 시작한 로컬 서버는 완료 후 종료한다.
- 로컬 Supabase나 환경 변수가 준비되지 않아 수동 검증을 실행할 수 없으면 자동 검증과 미실행 사유를 Stage 보고서에 분리하고, 수동 검증을 통과한 것으로 기록하지 않는다.

### 검증

```powershell
pnpm test
pnpm lint
pnpm build
git diff --check
git status --short
```

수동 시나리오:

1. 저장된 드래프트가 없는 세부 점수 입력 화면에서 양쪽이 `0`으로 보인다.
2. 점수 버튼을 열면 직접 수정 모달의 편집값은 빈 상태다.
3. `0`을 직접 입력해 적용하면 명시적 `0`으로 유지된다.
4. 미입력 상태에서 증감 버튼을 사용하면 `0`을 기준으로 계산된다.
5. 삭제, 새로고침과 Realtime 갱신 뒤에도 화면 표시와 저장 상태가 일치한다.

### 커밋

```text
Task #68 Stage 3: 세부 점수 표시 통합 회귀 검증
```

Stage 보고서 `mydocs/working/task_68_stage3.md`를 검증 중 필요한 직접 보정과 같은 커밋에 포함한다.

## 검증

- 각 Stage 검증은 단계 보고서 작성 전에 실행하고, 실패하면 같은 Stage에서 원인을 해결한다.
- Stage 1 코드 변경 전에 현재 Next.js 버전의 로컬 가이드를 읽는다. 가이드를 읽을 수 없는 상태에서는 구현을 시작하지 않는다.
- `git diff --check`는 모든 Stage에서 경고 없이 통과해야 한다.
- 각 Stage의 보고서와 소스·테스트는 하나의 Stage 커밋으로 묶는다.
- Stage 3 보고서 승인 뒤에만 `task-final-report` 절차로 최종 보고서, 오늘할일 완료 처리, 게시 브랜치와 PR을 진행한다.

## 커밋

- Stage 1: 표시 변환·세부 점수 화면·단위 테스트와 `task_68_stage1.md`
- Stage 2: 입력·저장 경계 검증·직접 보정과 `task_68_stage2.md`
- Stage 3: 통합·수동 검증·직접 보정과 `task_68_stage3.md`
- 모든 Stage 커밋은 `Task #68 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 화면 표시와 모달 원본값 분리가 검증·승인된 뒤에만 진행한다.
- Stage 3은 Stage 2의 입력·저장·Realtime 계약 회귀 검증이 승인된 뒤에만 진행한다.
- 최종 보고서와 PR은 Stage 3의 검증 및 단계 보고서가 승인된 뒤에만 진행한다.

## 위험과 대응

- **표시값 저장 오염**: 렌더링용 `0`을 원본 상태로 쓰면 빈 화면 진입만으로 드래프트 의미가 바뀔 수 있다. 표시 변환은 렌더링과 접근성 이름에서만 사용한다.
- **모달 초기값 오염**: 표시값을 `openKeypad`에 재사용하면 빈 모달 요구가 깨진다. 모달은 계속 원본 선택적 점수를 기준으로 초기화한다.
- **증감 기준 회귀**: UI 표시와 서버 delta 기준이 달라질 수 있다. 기존 `(currentScore ?? 0)` 도메인 경로를 회귀 테스트로 확인한다.
- **접근성 불일치**: 시각적으로 `0`이지만 접근성 이름이 “없음”이면 사용자 경험이 달라진다. 하나의 표시 변환 결과를 두 곳에서 사용한다.
- **수동 검증 환경 부재**: 로컬 Supabase 또는 환경 변수가 없으면 브라우저 시나리오를 실행할 수 없다. 자동 검증과 한계를 분리해 보고하고 환경을 임의로 생성하지 않는다.

## 승인 요청 사항

- Stage 1에서 표시 변환 순수 함수와 `ScoreSide` 렌더링·접근성 이름만 변경하고 모달·저장 입력은 원본 선택적 값을 유지하는 방식
- Stage 2에서 기존 입력·저장·Realtime 계약을 우선 검증하고 실패가 확인된 경우에만 최소 보정하는 범위
- Stage 3에서 전체 자동 검증과 가능한 브라우저 시나리오를 수행하는 방식
- 각 Stage 보고서를 해당 Stage 소스·테스트와 같은 커밋에 포함하고 승인 전 다음 Stage로 진행하지 않는 순서
