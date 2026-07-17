# Task #62 구현계획서

수행계획서: [`task_62.md`](task_62.md)
GitHub Issue: [#62](https://github.com/kdm1jkm/ttscore/issues/62)
작업지시자 피드백: [`../feedback/task_62_feedback.md`](../feedback/task_62_feedback.md)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | route 기반과 실시간 코드 구조화 | `_room`, `_live`, 단일 소비 공통 UI 정리 | route·realtime 테스트, lint |
| 2 | 운영과 경기 목록 코드 구조화 | `_controls`, `_matches`, 경기 행 표현 통합 | 운영·경기 표시 테스트, lint |
| 3 | 현황표와 점수 입력 정리 및 통합 검증 | `_matrix`, 점수 입력 공개 표면 정리 | 루트 구조, lint, 테스트, build |

## 최종 탐색 구조

`src/app/r/[roomCode]`를 에디터에서 열면 route 진입 파일과 다섯 기능 영역만 보이게 한다. Next.js private folder를 사용해 URL 구조에는 영향을 주지 않으며, 추가 하위 폴더와 barrel `index.ts`는 만들지 않는다.

```text
src/app/r/[roomCode]/
├── page.tsx
├── [...roomRest]/
├── [tab]/
├── m/
├── _room/       # route 조합, 탭, 헤더, 공유와 공통 화면
├── _live/       # 실시간 상태, store, port와 Supabase adapter
├── _controls/   # 경기 설정, 참가자 관리와 실행 제어
├── _matches/    # 경기 목록, 표시, 세트 편집과 공용 match 계산
└── _matrix/     # 현황표, 순위, matrix cell과 집계
```

루트의 직접 파일은 현재 47개에서 `page.tsx` 1개로 줄어든다. route 디렉터리 `[...roomRest]`, `[tab]`, `m`은 URL 구조이므로 그대로 유지한다.

## 감사 결과와 유지 기준

- `src/app`, `src/components`, `src/lib`의 TypeScript/TSX 파일 100개와 테스트 56개의 import 관계를 조사했다.
- `innerWidth`, `matchMedia`, `ResizeObserver`, `clientWidth` 등 JS 기반 크기 판정은 없다. 낮은 화면 높이 대응은 점수 입력의 CSS media variant이며 유지한다.
- `json.ts`, `type-guards.ts`, `score-values.ts`, 점수 입력 모델과 matrix 계산 모듈은 도메인 또는 테스트 경계로 사용되므로 유지한다.
- realtime port·store·state와 fullscreen/wake-lock은 외부 API·생명주기 경계로 유지하되 `_live`에서 함께 탐색할 수 있게 한다.
- `room-controls.tsx`의 작은 하위 컴포넌트는 큰 상위 파일의 책임을 나누므로 통합하지 않고 `_controls`에서 함께 찾게 한다.
- 소스 import가 없는 `src/components/ui/card.tsx`는 삭제한다.
- 한 소비자만 가진 `alert.tsx`, `segmented-control.tsx`, `room-match-member-pair.tsx`, `room-match-set-mini-cards.tsx`는 실제 소비 파일로 통합한다.

## 착수 전 게이트

- 현재 worktree에는 `node_modules/next/dist/docs/`가 없다. Stage 1 소스 수정 전에 `pnpm install --frozen-lockfile`로 잠금파일 그대로 의존성을 준비한다.
- 설치 후 Next.js 16 번들 문서의 project structure/private folders, Server/Client Components와 CSS 가이드를 읽는다.
- 공식 Next.js 문서상 `_folder`는 라우팅에서 제외되며 UI 로직 분리와 에디터 정렬·그룹화에 사용하는 구조다.
- 번들 문서 확인 결과 현재 계획과 충돌하면 소스를 수정하지 않고 계획 변경 승인을 요청한다.

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 제품 문서는 변경하지 않고 Issue #62 작업 산출물만 `mydocs/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| Task #62 계획·피드백·단계·최종 보고 | `mydocs/plans/`, `mydocs/feedback/`, `mydocs/working/`, `mydocs/report/` | `task_62*` 작업 산출물 | OK | 사용자 공개 문서가 아닌 내부 승인·판단 기록이다. |

## Stage 1 — route 기반과 실시간 코드 구조화

### 산출물

신규:

- `src/app/r/[roomCode]/_room/`
- `src/app/r/[roomCode]/_live/`
- `mydocs/working/task_62_stage1.md`

이동:

- `_room`: `room-client.tsx`, `room-member-label.tsx`, `room-page-header.tsx`, `room-page.tsx`, `room-share-qr-modal.tsx`, `room-share.tsx`, `room-status-view.tsx`, `room-tabs.ts`, `room-view-sections.tsx`, `room-view-switchers.tsx`, `use-room-sort-preferences.ts`
- `_live`: `room-live-model.ts`, `room-live-state.ts`, `room-live-store.ts`, `room-realtime-port.ts`, `supabase-room-realtime.ts`

수정:

- 이동 파일의 소비자와 관련 테스트 import
- `src/components/ttscore/app-chrome.tsx`

삭제:

- `src/components/ui/card.tsx`
- `src/components/ui/alert.tsx`
- `src/components/ui/segmented-control.tsx`

### 변경 내용

- route 조합·공유 화면과 실시간 상태를 각각 `_room`, `_live`로 이동하고 모든 import를 실제 파일 경로로 갱신한다.
- `Alert`의 유일한 소비자인 `Notice`에 role과 사용 스타일을 직접 적용한다.
- 경기방 전용 segmented control을 `_room/room-view-switchers.tsx`의 비공개 컴포넌트로 통합한다.
- import가 없는 `card.tsx`를 삭제한다.
- 홈 화면은 감사 결과 불필요한 경계가 없어 수정하지 않는다.

### 검증

```bash
rg -n "components/ui/(card|alert|segmented-control)" src tests
pnpm lint
pnpm test
git diff --check
```

- 검색은 빈 출력이어야 한다.
- `/r/{roomCode}`, `/r/{roomCode}/{tab}`, 잘못된 하위 경로, 실시간 갱신과 탭·정렬 switcher를 확인한다.

### 커밋

```text
Task #62 Stage 1: route 기반과 실시간 코드 구조화
```

## Stage 2 — 운영과 경기 목록 코드 구조화

### 산출물

신규:

- `src/app/r/[roomCode]/_controls/`
- `src/app/r/[roomCode]/_matches/`
- `mydocs/working/task_62_stage2.md`

이동:

- `_controls`: `number-keypad-field.tsx`, `room-add-member-form.tsx`, `room-complete-dialog.tsx`, `room-controls.tsx`, `room-match-format-control.tsx`, `room-participants-control.tsx`, `room-run-controls.tsx`, `room-schedule-picker.tsx`, `use-room-schedule-variant.ts`
- `_matches`: `match-set-editing.ts`, `room-match-display.ts`, `room-match-row.tsx`, `room-match-set-editor.tsx`, `room-match-summary.ts`, `room-match-table.tsx`, `room-match-utils.ts`, `room-matches.tsx`, `set-score-label.ts`, `use-match-set-editor.ts`

통합 후 삭제:

- `room-match-member-pair.tsx`
- `room-match-set-mini-cards.tsx`

수정:

- 이동 파일의 소비자와 관련 테스트 import

### 변경 내용

- 경기 설정·참가자 관리 코드를 `_controls`, 경기 목록·표시·세트 편집 코드를 `_matches`로 이동한다.
- `MatchRow`만 사용하는 참가자 쌍과 세트 mini-card 컴포넌트를 `_matches/room-match-row.tsx`의 비공개 컴포넌트로 통합한다.
- `matchDisplay`, `setScoreDisplay`, `RoomMemberLabel`과 기존 JSX·class·ARIA는 유지한다.
- 데이터 반복과 modal 책임을 가진 table·list·editor 경계는 유지하며 barrel export를 만들지 않는다.

### 검증

```bash
rg -n "room-match-(member-pair|set-mini-cards)" src tests
pnpm lint
pnpm test
git diff --check
```

- 검색은 빈 출력이어야 한다.
- 참가자 추가·삭제·정렬, 경기 설정·시작·종료, 경기 목록·세트 수정과 진행·보기 링크를 확인한다.

### 커밋

```text
Task #62 Stage 2: 운영과 경기 목록 코드 구조화
```

## Stage 3 — 현황표와 점수 입력 정리 및 통합 검증

### 산출물

신규:

- `src/app/r/[roomCode]/_matrix/`
- `mydocs/working/task_62_stage3.md`

이동:

- `_matrix`: `room-aggregate-cells.tsx`, `room-aggregate-ranking.ts`, `room-matrix-aggregates.ts`, `room-matrix-cell-display.ts`, `room-matrix-cell-tone.ts`, `room-matrix-cell.tsx`, `room-matrix-summary.tsx`, `room-matrix-view-data.ts`, `room-matrix.tsx`

수정:

- 이동 파일의 소비자와 관련 테스트 import
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`

### 변경 내용

- 현황표·순위·cell·집계 코드를 `_matrix`로 이동한다.
- `matchInputGuidance`의 작은 순수 계산에서 수동 `useMemo`를 제거한다. 프로젝트의 `reactCompiler: true` 설정을 사용한다.
- 한 소비자만 가진 안내 JSX를 `match-input-client.tsx`에 직접 두고, 외부 import가 없는 `ScoreStepButtons`를 비공개 함수로 바꾼다.
- 테스트 경계인 draft·validation·sets·sync 모델과 CSS 높이 media variant는 유지한다.
- `[roomCode]` 루트에 `page.tsx` 외 직접 파일이 남지 않았는지 검증한다.

### 검증

```bash
Get-ChildItem -LiteralPath 'src/app/r/[roomCode]' -File
rg -n --glob '*.{ts,tsx,js,jsx,css}' "innerWidth|outerWidth|matchMedia|ResizeObserver|screen\.width|clientWidth|offsetWidth|addEventListener\(['\"]resize" src
rg -n "MatchInputGuidance|export function ScoreStepButtons" src tests
pnpm lint
pnpm test
pnpm build
git diff --check
```

- 첫 명령은 `page.tsx` 하나만 출력해야 하고 두 검색은 빈 출력이어야 한다.
- 현황표·순위, 상세 점수·승자 전용 입력, 읽기 전용 화면을 모바일·태블릿·데스크톱 폭과 520px 이하 높이에서 확인한다.

### 커밋

```text
Task #62 Stage 3: 현황표와 점수 입력 정리 및 통합 검증
```

## 검증

- 각 Stage에서 이동 전후 파일 수와 import 잔여 참조를 확인한다.
- 파일 이동 외에는 기존 JSX, class, ARIA, 데이터 흐름을 유지한다.
- 계획에 없는 private folder, 하위 폴더 또는 barrel export를 추가하지 않는다.
- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행하며 실패 상태를 완료로 처리하지 않는다.
- 문서 위치나 폴더 분류를 바꿔야 하면 소스 수정 전에 계획 변경 승인을 받는다.

## 커밋

- 단계 산출물과 `mydocs/working/task_62_stage{N}.md`를 함께 커밋한다.
- 커밋 메시지는 계획된 `Task #62 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 1은 Next.js 16 번들 문서 확인 후 시작한다.
- Stage 2는 Stage 1 검증·보고서 승인 후 진행한다.
- Stage 3은 Stage 2 검증·보고서 승인 후 진행한다.

## 위험과 대응

- **대량 경로 변경**: Stage를 세 기능 묶음으로 나누고 각 단계에서 테스트 import까지 함께 갱신한다.
- **폴더 과세분화**: private folder를 5개로 고정하고 추가 하위 폴더와 barrel export를 만들지 않는다.
- **App Router 경로 오인**: underscore private folder를 사용하고 Next.js 16 번들 문서를 확인한 뒤 수정한다.
- **이동과 로직 변경 혼합**: 각 Stage에서 이동을 먼저 수행하고 계획된 최소 통합·정리 외 로직은 바꾸지 않는다.

## 승인 요청 사항

- `[roomCode]` 루트의 직접 파일을 47개에서 `page.tsx` 1개로 줄이는 최종 탐색 구조
- `_room`, `_live`, `_controls`, `_matches`, `_matrix` 5개 private folder의 파일 분류
- barrel export와 추가 하위 폴더를 만들지 않는 단순화 원칙
- 기존 삭제·통합 후보를 새 구조화 Stage에 함께 반영하는 범위
- 3개 Stage의 이동 범위, 검증 명령과 커밋 메시지
