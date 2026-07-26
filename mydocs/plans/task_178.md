# Task #178 수행계획서 — 세부 점수 입력의 경기용 점수판 재설계

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)

## 목적

세부 점수 입력 화면의 선수별 점수 카드를 실제 탁구 경기용 수동 점수판의 정보 구조를 닮은 하나의 통합 보드로 재설계한다. 현재 포인트를 가장 강하게, 선수명·세트 스코어·현재 세트·서브를 그다음 계층으로 보여 주어 경기 운영자가 한눈에 진행 상태를 파악하게 한다.

점수 직접 수정, ±1, 좌우 교체, 서브 교체, 세트 이동과 실시간 저장 흐름은 유지한다. 남는 공간에는 이미 계산 가능한 경기 진행 정보만 배치하고, 입력 조작이나 작은 화면의 가독성을 해치지 않게 한다.

## 배경

Task #174에서 세부 입력 화면은 큰 4:3 입력 면을 줄이고 선수별 compact card, 점수 직접 수정, 인접한 ±1 control로 정돈되었다. 그러나 현재 구조는 두 개의 일반 카드와 중앙 콜론으로 분리되어 있어 수동 탁구 점수판의 하나로 묶인 프레임, 큰 좌우 포인트 플랩, 작은 세트 표시라는 고유한 시각 언어가 약하다. 세트 선택 rail에 정보가 분산되어 있어 점수를 입력하는 순간에는 현재 세트와 누적 세트 스코어를 함께 읽기 어렵다.

시각 참고는 [JOOLA Result Compact Scoreboard](https://joola.com/products/result-compact-scoreboard)와 [Butterfly Mini Scoreboard III](https://shop.butterflyonline.com/Mini-Scoreboard-III)의 큰 포인트 카드, 작은 세트 카드, 접이식 단일 프레임 구조를 사용한다. 제품의 점수 범위나 타임아웃 표시는 TTScore 규칙으로 가져오지 않으며, 기존 `ScoringRule`, `setWinsForDisplay`, `matchServeDisplay`가 계산하는 정보만 표시한다.

`ui-styling`의 mobile-first, 44×44px touch target, focus-visible, semantic button, live region, WCAG AA 대비 지침과 `frontend-design`의 주제 고유 시각 언어·단일 signature 원칙을 적용한다. 일반 dashboard 카드, gradient, 장식 badge를 늘리는 방향은 배제한다.

## 범위

### 포함

- 세부 점수 입력 화면의 두 선수 점수 영역을 하나의 통합 점수판 프레임으로 재구성
- 현재 포인트를 최상위, 선수명·누적 세트 스코어·현재 세트·서브를 보조 계층으로 배치
- 기존 점수 직접 수정 keypad와 ±1 control을 점수판 안에서 명확한 조작 영역으로 유지
- 기존 데이터로 표현 가능한 `N세트`, 세트 스코어, 목표 점수·승리 점수 차 등 경기 진행 정보의 최소 표시
- 좌우 교체 시 선수명·포인트·세트 스코어·서브 표시가 같은 방향으로 교환되는지 검증
- 점수 미입력, 진행 중, 듀스·연장, 세트 완료 직전, 경기 완료 전환 상태 검증
- 320×568, 375×667, 568×320, 768px, 1024px, 1280px과 200% 확대에서 반응형·overflow·touch target 검증
- light·dark·blue·mono 테마, keyboard, focus-visible, accessible name, `aria-live`, reduced-motion 검증
- 관련 UI·도메인 회귀 테스트 보강

### 제외

- 탁구 점수·세트 승리 규칙, `ScoringRule`, 저장 구조, Server Action, Realtime protocol 변경
- 읽기 전용 점수판의 진행 중 포인트 표시 결함 #137 및 읽기 전용 점수판 시각 재설계
- 세트 선택 rail, 일반 현황표, 경기 목록의 레이아웃 개선
- 타임아웃, 코트 교대, 심판 정보처럼 현재 모델에 없는 경기 데이터 추가
- 새 전역 색상·서체 체계, 새 UI 라이브러리, 장식 animation 도입

## 설계 방향

- **대상과 단일 작업**: 경기 현장에서 점수를 입력하는 참가자·진행자가 현재 포인트를 즉시 수정하면서 세트 진행과 서브를 놓치지 않는 화면으로 설계한다.
- **통합 보드 구조**: 선수별 독립 card 두 개를 하나의 어두운 점수판 프레임과 좌우 숫자 플랩으로 묶는다. 중앙 구획은 장식용 콜론이 아니라 현재 세트와 누적 세트 스코어를 설명하는 실제 정보 축으로 사용한다.
- **정보 위계**: 현재 포인트 > 선수명·서브 > 세트 스코어·현재 세트 > 목표 점수·승리 점수 차 순으로 크기·대비를 낮춘다. 이미 상단 rail에 있는 세트별 상세 결과를 보드 안에서 다시 길게 반복하지 않는다.
- **대표 요소**: 큰 포인트 숫자판을 가로지르는 얇은 접힘선을 한 가지 signature로 사용해 수동 flip scoreboard를 연상시킨다. 경첩·나사·광택·gradient 같은 모사 장식은 추가하지 않는다.
- **조작 통합**: 포인트 숫자판 자체는 현재처럼 직접 수정 keypad를 여는 semantic `button`으로 유지한다. ±1은 각 선수 영역 바로 아래에 두며, 시각 크기를 조정해도 실제 target은 최소 44×44px, 인접 target 간격은 최소 8px을 유지한다.
- **서브 표현**: 현재 서브는 색상만 바꾸지 않고 짧은 visible label과 accessible text를 함께 제공한다. 서버 초기화 중·저장 오류·유효성 안내는 기존 별도 `aria-live="polite"` 영역을 유지해 점수판 전체가 매 입력마다 중복 낭독되지 않게 한다.
- **반응형**: mobile portrait에서도 좌우 선수 비교 구조를 유지하고, 이름은 truncate하되 accessible name은 보존한다. 낮은 landscape에서는 보조 문구·간격을 줄이고 포인트와 조작을 우선한다. 페이지 전체 overflow를 숨겨 문제를 덮지 않고 보드 내부 min-width·grid 축소 가능성을 검증한다.
- **색상 토큰**: light 기준 `night` #111827(프레임), `chalk` #ffffff(포인트), `score` #e9ad3f(세트 강조), `table` #14936b(서브·focus), `line` #d9e0e8(경계)의 기존 semantic token만 사용한다. 실제 구현은 raw hex가 아니라 token을 사용해 dark·blue·mono 변형을 보존한다.
- **타이포그래피**: 새 font를 추가하지 않는다. 선수명·control은 Pretendard body, 포인트·세트 숫자는 기존 `font-mono` data role을 사용하되 현재 프로젝트에서 같은 Pretendard variable font에 매핑된 계약을 유지한다.
- **자기 검토 결과**: 일반적인 양쪽 card·중앙 badge·gradient accent 초안은 탁구 종목 고유성이 약하고 입력 면적을 분절하므로 폐기한다. 단일 보드와 flip 접힘선만 개성으로 남기고 나머지는 기존 TTScore control과 token에 맞춘다.

예상 구조:

```text
┌─────────────────────────────────────────────────────┐
│  ● 서브  선수 A        2세트 · 세트 1:0      선수 B │
│       ┌─────────┐                         ┌─────────┐ │
│       │    8    │                         │    6    │ │
│       ├─────────┤                         ├─────────┤ │
│       │ 점수 수정│                         │ 점수 수정│ │
│       └─────────┘                         └─────────┘ │
│        [−1] [+1]      11점 · 2점 차        [−1] [+1] │
└─────────────────────────────────────────────────────┘
```

## 문서 위치 판단

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않는다. 이번 작업의 문서는 특정 Issue의 계획·단계 결과·최종 보고를 복원하기 위한 내부 작업 산출물이므로 `mydocs/` 표준 위치를 사용한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_178.md` 등 Task #178 산출물 | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/plans`, `mydocs/working`, `mydocs/report` | 공식 문서 루트 | 공개 제품 계약이 아니라 Issue별 계획·검증 기록이므로 `mydocs/`가 적합하다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | 해당 없음 | `README.md` 또는 별도 공식 문서 루트 | 사용자 기능·API 계약이 바뀌지 않아 공식 문서 변경이 필요 없다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_178.md`
- `mydocs/plans/task_178_impl.md`
- `mydocs/working/task_178_stage1.md`
- `mydocs/working/task_178_stage2.md`
- `mydocs/working/task_178_stage3.md`
- `mydocs/report/task_178_report.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `tests/ui/detailed-score-ux.test.ts`

수정 후보:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `tests/ui/room-access-ui.test.ts`
- `tests/domain/match/match-read-only-model.test.ts`
- `tests/match-serve-display.test.ts`

이번 task 산출물:

- `mydocs/plans/task_178.md`
- `mydocs/plans/task_178_impl.md`
- `mydocs/working/task_178_stage{N}.md`
- `mydocs/report/task_178_report.md`

## 잠정 단계

- **Stage 1 — 입력 점수판 UI 계약과 회귀 경계 고정**
  - 현재 구조, 상태별 정보 원천, 불변 입력·동기화 계약과 실제 수동 점수판에서 차용할 요소를 기록한다.
  - 설치된 Next.js 16.2.10의 관련 App Router·Client Component·CSS·접근성 가이드를 확인하고 targeted baseline test를 실행한다.
- **Stage 2 — 통합 플립 점수판과 입력 조작 구현**
  - 입력 화면을 단일 보드, 좌우 포인트 플랩, 중앙 세트 진행 축으로 재구성하고 기존 keypad·±1·서브·좌우 교체 흐름을 연결한다.
  - UI 테스트로 정보 위계, 편집 control, semantic label, 범위 제외 계약을 고정한다.
- **Stage 3 — 반응형·접근성·상태 통합 검증**
  - 대표 viewport·테마·zoom·keyboard와 점수·세트·좌우 교체·서브·완료 상태를 수동·자동 검증한다.
  - 승인 범위 안에서 발견된 최소 보정만 반영하고 전체 lint·test·build를 완료한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/domain/match/match-input-sets-model.test.ts tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts`
  - `pnpm lint`
  - `git diff --check`
- Stage 2
  - `node --env-file-if-exists=.env --test tests/domain/match/match-input-sets-model.test.ts tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/domain/match/score-keypad.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts`
  - 점수 미입력·일반 진행·10:10 듀스·연장·세트 이동·좌우 교체·서브 교체 상태의 DOM 및 조작 확인
  - `pnpm lint`
  - `git diff --check`
- Stage 3
  - `pnpm test`
  - `pnpm lint`
  - `pnpm build`
  - `git diff --check`

### 통합 검증

- 현재 점수, 선수명, 세트 진행, 서브의 우선순위가 실제 경기 점수판처럼 즉시 구분된다.
- 점수 직접 수정, ±1, 좌우 교체, 서브 교체, 다음 세트, 저장·실시간 갱신이 유지된다.
- 320×568, 375×667, 568×320, 768px, 1024px, 1280px과 200% 확대에서 핵심 정보·조작이 잘리거나 겹치지 않는다.
- light·dark·blue·mono에서 WCAG AA 대비, visible focus, 44×44px touch target, 논리적 tab order를 확인한다.
- 읽기 전용 점수판과 일반 현황 테이블에 Task #178 변경이 누출되지 않는다.
- Task #178 서버 포트는 `10178`로 고정하며 `pnpm dev -p 10178` 또는 `pnpm start -p 10178`로 확인한 뒤 서버 종료 결과를 기록한다. 포트가 점유 중이면 다른 포트로 전환하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **작은 화면의 과밀화**: 세트별 상세 결과를 보드에 복제하지 않고 현재 세트·누적 세트·규칙만 표시하며 낮은 landscape에서는 보조 계층을 축약한다.
- **조형성이 조작성을 압도**: flip 접힘선 외 장식을 제거하고 숫자판 button, ±1, focus ring, accessible name을 먼저 검증한다.
- **좌우 교체 정보 불일치**: 포인트뿐 아니라 선수명·세트 승수·서브가 동일한 `swapped` 기준을 쓰도록 기존 display helper를 재사용하고 상태 테스트를 보강한다.
- **상태 낭독 과잉**: 동적 안내는 기존 `aria-live`에만 두고 점수판 자체는 의미 있는 label을 제공하되 live region으로 만들지 않는다.
- **범위 밖 읽기 전용 점수판 변경**: 공유 model은 필요한 경우에만 재사용하고 `match-read-only-screen.tsx`는 수정 대상에서 제외하며 diff와 회귀 테스트로 확인한다.
- **테마별 대비 저하**: raw 색상 대신 semantic token을 사용하고 light·dark·blue·mono 각각에서 숫자·서브·focus 대비를 확인한다.

## 승인 요청 사항

- 두 선수 입력 card를 하나의 어두운 수동 점수판형 프레임으로 통합하는 방향
- flip 카드의 중앙 접힘선을 유일한 대표 시각 요소로 사용하고 장식 효과를 늘리지 않는 방향
- 현재 포인트 > 선수명·서브 > 누적 세트·현재 세트 > 목표 점수·승리 점수 차의 정보 위계
- 기존 keypad·±1·좌우·서브·세트 이동·실시간 동기화 계약을 유지하고 모델에 없는 정보는 추가하지 않는 범위
- 읽기 전용 점수판 #137, 일반 현황표, 도메인 규칙과 공식 문서를 제외하는 범위
- Stage 1~3의 산출물·검증 범위와 Task #178 고정 포트 `10178`

승인되면 `task_178_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
