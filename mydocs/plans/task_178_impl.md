# Task #178 구현계획서 — 레퍼런스 경기판 점수 배열 구현

수행계획서: [`task_178.md`](task_178.md)
GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 전용 점수판 레퍼런스 계약 고정 | `mydocs/working/task_178_stage1.md` | 현재 동작 baseline, Next.js 16.2.10 문서, 레퍼런스 배열·비율 경계 |
| 2 | 중앙 소형 세트판과 좌우 대형 포인트판 구현 | `match-read-only-screen.tsx`, UI 테스트, `task_178_stage2.md` | DOM 순서·비율·접근성, 입력 화면·fullscreen·fallback 회귀 |
| 3 | 반응형·테마·상태 통합 검증 | 승인 범위 내 최소 보정, `task_178_stage3.md` | 전체 test·lint·build, 실제 viewport·테마·zoom·서버 종료 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 실제 산출물 경로가 일치한다. 제품·사용자·API·아키텍처 공식 문서는 변경하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `task_178.md`, `task_178_impl.md` | OK | 내부 계획 산출물 |
| 단계 보고서 | `mydocs/working/` | `task_178_stage1.md`~`task_178_stage3.md` | OK | 각 단계 소스·검증과 함께 커밋 |
| 최종 결과 보고서 | `mydocs/report/` | `task_178_report.md` | OK | 모든 Stage 승인 후 작성 |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 사용자 기능·외부 계약 변경 없음 |

## Stage 1 — 전용 점수판 레퍼런스 계약 고정

### 산출물

신규:

- `mydocs/working/task_178_stage1.md`

수정:

- 없음

### 변경 내용

- `match-input-client.tsx`의 `scoreboardActive` 진입과 `MatchReadOnlyScreen` 전달값을 기록한다.
- `MatchReadOnlyScreen`이 입력 점수판, 보기 접근, 완료 경기에서 공유되고 `scoreboardScore ?? setScore` fallback을 사용하는 현재 계약을 기록한다.
- `MatchScoreboardToolbar`의 입력 복귀·뒤로가기·fullscreen 진입/해제와 safe-area 계약을 기록한다.
- 기준 DOM을 `toolbar → score board → lower set summary`로, 범위 밖 입력 DOM을 `ScoreSide`, keypad, ±1, 좌우·서브 교체, 다음 세트로 고정한다.
- 레퍼런스 이미지에서 확인한 `포인트 A | 세트 A | 세트 B | 포인트 B` 순서와 GEWO 규격의 대형 9×15cm·소형 5.5×10cm 차이를 구현 경계로 기록한다.
- 세트 카드의 상한을 포인트 카드 대비 폭 55~62%, 높이 60~70%, 숫자 45~60%로 고정한다.
- 현재 worktree에 `node_modules`가 없으므로 lockfile을 변경하지 않는 `pnpm install --frozen-lockfile`로 의존성을 복원한다.
- 복원된 `node_modules/next/dist/docs/`에서 Next.js 16.2.10의 Client Component 구성과 CSS 관련 문서를 검색해 관련 문서를 전문 확인한다. 확인한 실제 경로와 적용 판단을 단계 보고서에 남긴다.
- 제품 소스·테스트·공식 문서는 수정하지 않는다.

### 검증

```bash
pnpm install --frozen-lockfile
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm lint
git diff --check
```

- 설치 후 `pnpm-lock.yaml`과 `package.json`이 변경되지 않았는지 확인한다.
- `match-read-only-screen.tsx`, `match-input-client.tsx`, `match-score-controls.tsx`가 Stage 1에서 변경되지 않았는지 확인한다.
- 검증 통과 후 `task-stage-report`로 Stage 1 보고서를 작성하고 같은 커밋에 포함한다.

### 커밋

```text
Task #178 Stage 1: 점수판 레퍼런스 계약 고정
```

## Stage 2 — 중앙 소형 세트판과 좌우 대형 포인트판 구현

### 산출물

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/ui/detailed-score-ux.test.ts`
- 변경이 실제로 필요할 때만 `tests/ui/room-access-ui.test.ts`
- 변경이 실제로 필요할 때만 `tests/ui/scoreboard-fullscreen.test.ts`

명시적 무변경:

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts`

신규:

- `mydocs/working/task_178_stage2.md`

### 변경 내용

- `ReadOnlyMatchResult`의 현재 3열 `point | center | point` 구조를 `point A | set A | set B | point B` 네 카드 구조로 교체한다.
- `setWinsForDisplay(sets, scoringRule, swapped)` 결과를 중앙의 독립된 왼쪽·오른쪽 세트 숫자 카드에 연결한다.
- `scoreboardScore ?? setScore`의 포인트 선택과 완료 경기 fallback은 변경하지 않는다.
- 좌우 포인트 카드는 같은 폭·높이·숫자 크기를 사용하고 가용 공간의 주 면적을 차지하게 한다.
- 각 중앙 세트 카드는 포인트 카드 폭의 55~62%, 높이의 60~70% 범위 안에서 상단 정렬하고 숫자는 포인트 숫자의 45~60%로 제한한다.
- 네 카드 면에는 숫자만 표시한다. 포인트·세트 구분과 선수명은 `aria-label`, screen reader text, 카드 위 선수 정보 행으로 제공한다.
- 선수 A 정보는 `point A + set A`, 선수 B 정보는 `set B + point B` 영역에 맞춰 정렬하고 현재 서브는 visible text와 비색상 표식을 함께 사용한다.
- 현재 세트, 세트별 결과, `targetPoints`·`winBy`는 카드 아래의 낮은 정보 rail에 배치한다. 중앙 세트 카드 사이에는 콜론·badge·설명문을 넣지 않는다.
- Stage 2에서는 카드 배열 확인을 위해 얇은 접힘선을 사용했으나, Stage 4 사용자 피드백에 따라 최종 결과에서는 제거한다.
- 기존 semantic token과 Pretendard/`font-mono` 역할만 사용하며 새 전역 token·font·UI dependency를 추가하지 않는다.
- toolbar, safe-area, 입력 복귀, 뒤로가기, fullscreen disabled·active 상태를 유지한다.
- `tests/ui/detailed-score-ux.test.ts`는 네 카드의 DOM 순서, 중앙 세트 카드 쌍, 숫자-only 면, 비율 class·style 경계, 편집 control 부재를 확인하도록 갱신한다.
- 기존 입력 화면 파일을 수정하지 않았는지 diff로 확인한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm lint
git diff --exit-code 5d0658df...HEAD -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
```

수동 구조 확인:

- DOM과 시각 순서가 `포인트 A | 세트 A | 세트 B | 포인트 B`인지 확인한다.
- 중앙 세트 카드 각각이 포인트 카드와 동급 면적으로 커지지 않는지 확인한다.
- 카드 면에 숫자 외 `포인트`, `세트`, 콜론, 설명 badge가 나타나지 않는지 확인한다.
- 점수 미입력, 일반 진행, 10:10, 연장, 세트 전환, 좌우 교체, 서브 교체, 보기 접근, 완료 fallback에서 올바른 숫자·선수·서브가 표시되는지 확인한다.
- `match-score-controls.tsx`와 원래 입력 화면의 조작·배치가 변경되지 않았는지 확인한다.
- 검증 통과 후 `task-stage-report`로 Stage 2 보고서를 작성하고 소스·테스트와 같은 커밋에 포함한다.

### 커밋

```text
Task #178 Stage 2: 경기판 카드 배열 구현
```

## Stage 3 — 반응형·테마·상태 통합 검증

### 산출물

신규:

- `mydocs/working/task_178_stage3.md`

수정:

- Stage 2 시각·통합 검증에서 발견된 승인 범위 안의 최소 보정 파일만 수정한다.

### 변경 내용

- 320×568, 375×667, 568×320, 768px, 1024px, 1280px에서 네 카드의 한 줄 순서와 중앙 세트 축소 비율을 확인한다.
- mobile portrait에서도 세로 stack·2×2 grid로 바뀌지 않고, 낮은 landscape에서는 포인트 카드가 높이를 우선 사용하게 한다.
- light·dark·blue·mono에서 포인트·세트·서브·focus 대비를 확인하고 raw 색상 추가 없이 보정한다.
- 200% 확대, keyboard-only, focus-visible, accessible name, screen reader 읽기 순서와 reduced-motion을 확인한다.
- 입력 → 점수판 → fullscreen → 입력 복귀에서 point·set·serve와 현재 세트가 유지되는지 확인한다.
- 보기 접근·완료 경기 fallback을 확인하되 #137의 읽기 전용 진행 point 결함은 수정하지 않는다.
- 포트 10178에서 production server를 실행해 실제 화면을 확인하고 검증 후 서버를 종료한다. 포트가 점유 중이면 다른 포트로 전환하지 않는다.
- 범위 밖 수정이 필요하면 Stage 3에 흡수하지 않고 구현계획서 보정 승인을 요청한다.

### 검증

```bash
pnpm test
pnpm lint
pnpm build
pnpm start -p 10178
git diff --exit-code 5d0658df...HEAD -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
git status --short
```

브라우저 시나리오:

1. 편집 가능한 상세 점수 화면에서 `점수판으로 전환`을 누른다.
2. 좌우 대형 포인트와 중앙 소형 세트 두 장의 순서·비율·숫자-only 표현을 확인한다.
3. 실시간 점수·세트·서브 변경과 좌우 교체가 점수판에 같은 방향으로 반영되는지 확인한다.
4. fullscreen 진입·해제와 `점수 입력으로 돌아가기` 후 입력 상태가 유지되는지 확인한다.
5. 대표 viewport, 200% 확대, light·dark·blue·mono에서 잘림·겹침·page-level overflow가 없는지 확인한다.
6. keyboard로 toolbar를 탐색하고 accessible name·focus-visible·읽기 순서를 확인한다.
7. 보기 접근과 완료 경기에서 기존 set fallback이 유지되고 입력 control이 나타나지 않는지 확인한다.
8. 서버 종료 후 포트 10178의 listener가 남지 않았는지 확인하고 단계 보고서에 기록한다.

- `pnpm start -p 10178`는 `pnpm build` 성공 후 별도 프로세스로 시작하고 브라우저 검증이 끝나면 종료한다.
- 검증 통과 후 `task-stage-report`로 Stage 3 보고서를 작성하고 최소 보정과 같은 커밋에 포함한다.

### 커밋

```text
Task #178 Stage 3: 점수판 반응형 통합 검증
```

## Stage 4 — 원래 색감과 보조 정보 가시성 보정

### 산출물

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/ui/detailed-score-ux.test.ts`
- `mydocs/plans/task_178.md`
- `mydocs/plans/task_178_impl.md`

신규:

- `mydocs/feedback/task_178_feedback.md`
- `mydocs/working/task_178_stage4.md`

### 변경 내용

- `포인트 A | 세트 A | 세트 B | 포인트 B` 배열과 1:0.6:0.6:1 열 비율, 세트 카드 2/3 높이는 유지한다.
- 레퍼런스의 색상은 복제하지 않고 포인트 카드에 `card`·`foreground`, 세트 카드에 `muted`·`foreground`, 공통 경계에 `border` token을 적용해 Task #178 이전 색감으로 복원한다.
- 포인트·세트 카드 중앙의 접힘선을 삭제하고 회전축·받침대 등 다른 물리 구조도 추가하지 않는다.
- 하단 현재 세트·목표 점수·승리 점수 차와 세트별 결과의 글자 크기, 대비, 여백, 최소 높이를 한 단계 높인다.
- 입력 control, 점수·세트 계산, 실시간 동기화, fullscreen·복귀 동작은 변경하지 않는다.
- 정적 UI 테스트에서 기존 semantic 색상, 접힘선 부재와 보조 정보 가시성 class를 고정한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm test
pnpm lint
pnpm build
git diff --exit-code 5d0658df...HEAD -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
```

### 커밋

```text
Task #178 Stage 4: 원래 색감과 보조 정보 가시성 보정
```

## Stage 5 — 점수판 고정 비율과 주변 여백

### 산출물

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/ui/detailed-score-ux.test.ts`
- `mydocs/feedback/task_178_feedback.md`
- `mydocs/plans/task_178.md`
- `mydocs/plans/task_178_impl.md`

신규:

- `mydocs/working/task_178_stage5.md`

### 변경 내용

- `ReadOnlyMatchResult` section을 size container로 만들고 점수판 surface에 `aspect-ratio: 3 / 2`를 고정한다.
- surface 너비는 `min(100%, 150cqh, 72rem)`으로 산출한다. 가용 너비보다 넓어지지 않고 가용 높이보다 높아지지 않으며 큰 화면에서도 최대 폭을 넘지 않는다.
- viewport와 점수판 비율 차이에서 생긴 공간은 section의 `place-items-center` 정렬로 점수판 주변에 균등 배치한다.
- 기존 네 카드의 `1:0.6:0.6:1` 열 비율, 세트 카드 2/3 높이, semantic 색상, 접힘선 부재, 하단 정보 rail은 유지한다.
- 정적 UI 테스트에서 size container, `3:2`, 너비 산식과 viewport 전체 확장 class 제거를 고정한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm test
pnpm lint
pnpm build
git diff --exit-code 5d0658df -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
```

브라우저에서 375×667, 568×320, 768×768, 1280×720의 점수판 bounding box가 `3:2`이고 viewport 비율 차이가 주변 여백으로 나타나는지 확인한다.

### 커밋

```text
Task #178 Stage 5: 점수판 고정 비율과 주변 여백 적용
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Stage 1 시작 전에 lockfile을 유지한 의존성 복원과 설치된 Next.js 문서 확인을 완료한다.
- Stage 2에서는 자동 테스트와 함께 레퍼런스 배열·비율·숫자-only 카드 면을 수동 확인한다.
- Stage 3에서는 자동 통합 검증과 실제 브라우저 시나리오를 모두 완료한다.
- Stage 4에서는 사용자 피드백에 따른 색상·접힘선·보조 정보 계약을 자동 검증하고 전체 회귀 검증을 완료한다.
- Stage 5에서는 세로·가로·정사각형 viewport에서 점수판 surface의 고정 비율과 여백을 자동·시각 검증한다.
- 서버는 포트 10178만 사용하고 검증 후 종료 결과를 기록한다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- Stage 1: `Task #178 Stage 1: 점수판 레퍼런스 계약 고정`
- Stage 2: `Task #178 Stage 2: 경기판 카드 배열 구현`
- Stage 3: `Task #178 Stage 3: 점수판 반응형 통합 검증`
- Stage 4: `Task #178 Stage 4: 원래 색감과 보조 정보 가시성 보정`
- Stage 5: `Task #178 Stage 5: 점수판 고정 비율과 주변 여백 적용`
- 각 단계 커밋은 단계 산출물과 `mydocs/working/task_178_stage{N}.md`를 함께 묶는다.

## 단계 의존성

- Stage 1은 승인된 수행계획과 현재 동작의 기준선을 고정한다.
- Stage 2는 Stage 1의 검증·보고서 승인 후 진행한다.
- Stage 3은 Stage 2의 소스·테스트 검증과 보고서 승인 후 진행한다.
- Stage 4는 최종보고서 이후 받은 작업지시자 피드백을 승인으로 간주해 진행한다.
- Stage 5는 갱신된 최종보고서 이후 받은 작업지시자 피드백을 승인으로 간주해 진행한다.
- 최종 결과 보고서는 Stage 5 검증·보고서 완료 뒤 다시 갱신한다.

## 위험과 대응

- **중앙 세트판 과대 표현**: GEWO 규격 기반 폭·높이·숫자 비율 상한을 구현과 테스트에 함께 고정한다.
- **제품별 배열 혼합**: JOOLA Result·Butterfly Mini·STIGA Court의 중앙 세트형 배열만 기준으로 사용하고 Cornilleau 외곽 세트형 배열은 도입하지 않는다.
- **물리 구조 과잉 모사**: 접힘선을 포함한 회전축·고리·경첩·받침대·케이스를 모두 제외한다.
- **공유 렌더러 회귀**: 입력 점수판, 보기 접근, 완료 경기의 `MatchReadOnlyScreen` 호출을 targeted test와 브라우저로 모두 확인한다.
- **입력 화면 범위 누출**: `match-score-controls.tsx`를 명시적 무변경 파일로 두고 Task #178 분기 기준 commit `5d0658df`부터의 diff를 Stage 2~4에서 검사한다.
- **#137 혼입**: 진행 중 읽기 전용 point 선택 로직은 수정하지 않고 기존 test 계약을 유지한다.
- **작은 화면 과밀화**: 네 카드 순서는 유지하고 gap·padding·보조 rail만 줄여 point와 set 숫자의 상대 비율을 보존한다.
- **테마 대비 저하**: 기존 semantic token만 사용하고 네 테마에서 WCAG AA 대비를 확인한다.
- **의존성·문서 버전 불일치**: lockfile 기준으로 복원한 Next.js 16.2.10 설치본 문서만 구현 근거로 사용한다.

## 승인 요청 사항

- Stage 1~5 분할과 단계별 산출물·커밋 메시지
- Stage 2의 주 수정 파일을 `match-read-only-screen.tsx`와 `tests/ui/detailed-score-ux.test.ts`로 제한하는 방향
- `포인트 A | 세트 A | 세트 B | 포인트 B` DOM 순서와 세트 카드 폭 55~62%·높이 60~70%·숫자 45~60% 상한
- 숫자-only 카드 면, 중앙 콜론·설명 column 부재, 접힘선을 포함한 물리 구조 표현 제외 기준
- 입력 화면 파일·#137·도메인·저장·Realtime·공식 문서를 변경하지 않는 경계
- Stage 3의 실제 viewport·테마·zoom·fullscreen 검증과 포트 10178 사용·종료 절차

승인되면 Stage 1의 의존성 복원, Next.js 설치 문서 확인, baseline 검증부터 시작한다.
