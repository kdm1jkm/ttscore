# Task #62 구현계획서

수행계획서: [`task_62.md`](task_62.md)
GitHub Issue: [#62](https://github.com/kdm1jkm/ttscore/issues/62)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 공통 프런트엔드 경계 단순화 | 미사용 UI 삭제, 단일 소비 공통 표현을 실제 사용처로 통합 | 참조 재검색, lint, 전체 테스트 |
| 2 | 경기 목록 표현 파일 통합 | 경기 행 전용 참가자·세트 표현을 `room-match-row.tsx`로 통합 | 참조 재검색, 경기 표시 테스트, lint |
| 3 | 점수 입력 단순화와 통합 검증 | 불필요한 메모이제이션·공개 export 정리, 전체 회귀 검증 | viewport 패턴 재검색, lint, 테스트, build |

## 감사 결과와 변경 기준

- `src/app`, `src/components`, `src/lib`의 TypeScript/TSX 파일 100개와 import 관계를 조사했다. 테스트는 56개이며, 소스 import가 없는 비-route 파일은 `src/components/ui/card.tsx` 하나다.
- 클라이언트 진입점은 7개다. `innerWidth`, `matchMedia`, `ResizeObserver`, `clientWidth` 등 JS 기반 크기 판정은 없고, 점수 입력의 낮은 화면 높이 대응은 Tailwind CSS media variant로만 구현되어 있다. 이 CSS 분기는 유지한다.
- `json.ts`, `type-guards.ts`, `score-values.ts`, `id-index.ts`처럼 짧은 파일은 도메인 코드와 테스트에서 함께 사용되므로 유지한다.
- 점수 입력 draft·validation·sets·sync 모델과 matrix 계산 모듈은 독립 테스트 경계이므로 파일 크기와 무관하게 유지한다.
- realtime port·store·state, fullscreen/wake-lock, copy fallback은 외부 API와 생명주기 경계를 캡슐화하므로 유지한다.
- `room-controls.tsx`의 schedule·format·handicap 하위 컴포넌트는 상위 파일이 이미 크고 책임 분리가 읽기 비용을 낮추므로 유지한다.
- 변경은 미사용 파일 1개, 한 소비자만 가진 표현 전용 파일 4개, 불필요한 메모이제이션과 외부 사용이 없는 export로 제한한다.

## 착수 전 게이트

- 현재 worktree에는 `node_modules/next/dist/docs/`가 없다. Stage 1 소스 수정 전에 `pnpm install --frozen-lockfile`로 잠금파일 그대로 의존성을 준비한다.
- 설치 후 `node_modules/next/dist/docs/`에서 Server/Client Components와 CSS 관련 가이드를 찾아 읽고, 현재 계획이 Next.js 16 경계를 바꾸지 않는지 확인한다.
- 가이드 확인 결과 현재 계획과 충돌하면 소스를 수정하지 않고 구현계획서 변경 승인을 요청한다.

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 제품 문서는 변경하지 않고 Issue #62 작업 산출물만 `mydocs/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| Task #62 계획·단계·최종 보고 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | `mydocs/plans/task_62_impl.md`, `mydocs/working/task_62_stage{N}.md`, `mydocs/report/task_62_report.md` | OK | 사용자 공개 문서가 아닌 내부 작업 기록이다. |

## Stage 1 — 공통 프런트엔드 경계 단순화

### 산출물

신규:

- `mydocs/working/task_62_stage1.md`

수정:

- `src/components/ttscore/app-chrome.tsx`
- `src/app/r/[roomCode]/room-view-switchers.tsx`

삭제:

- `src/components/ui/card.tsx`
- `src/components/ui/alert.tsx`
- `src/components/ui/segmented-control.tsx`

### 변경 내용

- import가 전혀 없는 `card.tsx`를 삭제한다.
- `Alert`의 유일한 소비자인 `Notice`에 접근성 role과 실제 사용 스타일을 직접 적용하고, 사용하지 않는 destructive variant와 `alert.tsx`를 삭제한다.
- 경기방 전용으로만 사용하는 `SegmentedControl`과 `SegmentedControlItem`을 `room-view-switchers.tsx`의 비공개 컴포넌트로 옮기고 공용 UI 파일을 삭제한다.
- 홈 화면과 나머지 공통 UI는 감사 결과 불필요한 경계나 JS 크기 판정이 없어 수정하지 않는다.

### 검증

```bash
rg -n "components/ui/(card|alert|segmented-control)" src tests
pnpm lint
pnpm test
git diff --check
```

- 첫 번째 검색은 빈 출력이어야 한다.
- 홈 생성 화면과 경기방 탭·정렬 switcher의 role, 키보드 포커스와 active 상태를 수동 확인한다.

### 커밋

```text
Task #62 Stage 1: 공통 프런트엔드 경계 단순화
```

## Stage 2 — 경기 목록 표현 파일 통합

### 산출물

신규:

- `mydocs/working/task_62_stage2.md`

수정:

- `src/app/r/[roomCode]/room-match-row.tsx`

삭제:

- `src/app/r/[roomCode]/room-match-member-pair.tsx`
- `src/app/r/[roomCode]/room-match-set-mini-cards.tsx`

### 변경 내용

- `MatchRow`에서만 사용하는 `MatchMemberPair`, `MatchSetMiniCards`와 내부 `MatchSetMiniCard`를 같은 파일의 비공개 컴포넌트로 옮긴다.
- 표시 계산은 기존 `matchDisplay`, `setScoreDisplay`, `RoomMemberLabel`을 그대로 재사용하고 JSX 구조·class·접근성 label을 변경하지 않는다.
- `room-match-table.tsx`와 상위 경기 목록 경계는 데이터 반복과 편집 modal 책임을 분리하므로 유지한다.

### 검증

```bash
rg -n "room-match-(member-pair|set-mini-cards)" src tests
pnpm lint
pnpm test
git diff --check
```

- 첫 번째 검색은 빈 출력이어야 한다.
- 경기 목록에서 참가자 이름, 세트 점수, 수정 버튼과 진행·보기 링크를 편집·읽기 모드에서 확인한다.

### 커밋

```text
Task #62 Stage 2: 경기 목록 표현 파일 통합
```

## Stage 3 — 점수 입력 단순화와 통합 검증

### 산출물

신규:

- `mydocs/working/task_62_stage3.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`

### 변경 내용

- `matchInputGuidance` 결과에 대한 수동 `useMemo`를 제거하고 렌더 중 직접 계산한다. 입력 세트 수가 작고 순수 계산이며 React Compiler 구성과 중복되는 메모이제이션을 소유하지 않는다.
- `MatchInputClient`에서만 사용하는 안내 문구 JSX를 호출부에 직접 두고 `match-input-layout.tsx`에서는 두 화면이 공유하는 `MatchSetStrip`만 공개한다.
- 외부 import가 없는 `ScoreStepButtons`를 파일 내부 함수로 바꿔 불필요한 공개 표면을 줄인다.
- 테스트 경계인 draft·validation·sets·sync 모델과 CSS 높이 media variant는 유지한다.
- 전체 재검색과 통합 검증으로 감사 범위에 JS 크기 판정, 잔여 import와 동작 회귀가 없는지 확인한다.

### 검증

```bash
rg -n --glob '*.{ts,tsx,js,jsx,css}' "innerWidth|outerWidth|matchMedia|ResizeObserver|screen\.width|clientWidth|offsetWidth|addEventListener\(['\"]resize" src
rg -n "MatchInputGuidance|export function ScoreStepButtons" src tests
pnpm lint
pnpm test
pnpm build
git diff --check
```

- 앞의 두 검색은 빈 출력이어야 한다.
- 상세 점수와 승자 전용 입력에서 점수 증감, 세트 전환, 좌우 교체, 전체화면, 돌아가기와 읽기 전용 화면을 확인한다.
- 모바일·태블릿·데스크톱 폭과 520px 이하 높이에서 기존 레이아웃 결과를 확인한다.

### 커밋

```text
Task #62 Stage 3: 점수 입력 단순화와 통합 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 파일 통합 시 기존 JSX, class, ARIA와 데이터 흐름은 그대로 유지한다.
- `pnpm lint`, `pnpm test`, `pnpm build`의 실제 결과를 Stage 3 보고서에 기록한다.
- 계획에 없는 파일 통합이 필요하면 소스를 수정하기 전에 구현계획서를 갱신하고 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 계획 변경 승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_62_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 계획된 `Task #62 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 1은 Next.js 로컬 가이드 확인 후 시작한다.
- Stage 2는 Stage 1 검증·보고서 승인 후 진행한다.
- Stage 3은 Stage 2 검증·보고서 승인 후 진행한다.

## 위험과 대응

- **공용처럼 보이는 UI 삭제**: 현재 import와 테스트 참조가 없는지 각 Stage에서 재검색하고, 실제 소비자가 있는 파일은 삭제하지 않는다.
- **파일 통합 중 UI 회귀**: 로직과 class를 바꾸지 않고 동일 파일로 이동한 뒤 핵심 화면을 수동 확인한다.
- **메모이제이션 제거의 렌더 비용**: 계산 대상은 최대 경기 세트 수의 작은 배열이다. 검증 중 문제가 확인되면 기존 구현을 유지한다.
- **Next.js 로컬 문서 부재**: 의존성을 잠금파일대로 준비하고 공식 번들 문서를 읽기 전에는 소스 수정을 시작하지 않는다.

## 승인 요청 사항

- 감사 결과 유지 대상으로 분류한 작은 도메인·테스트·생명주기 모듈을 건드리지 않는 범위
- Stage 1에서 미사용 및 단일 소비 UI 파일 3개를 삭제·통합하는 변경
- Stage 2에서 경기 행 전용 표현 파일 2개를 `room-match-row.tsx`로 통합하는 변경
- Stage 3에서 점수 입력의 수동 메모이제이션과 불필요한 공개 표면만 정리하는 변경
- 각 Stage 검증 명령과 커밋 메시지
