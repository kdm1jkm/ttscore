# Task #50 구현계획서 — 핵심 화면의 단순하고 일관된 UI 개선

수행계획서: [`task_50.md`](task_50.md)
GitHub Issue: [#50](https://github.com/kdm1jkm/ttscore/issues/50)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 공통 UI와 홈 화면 정돈 | 공통 토큰·컴포넌트, 홈 생성 흐름, Stage 1 보고서 | 홈 반응형·포커스 수동 확인, 폼·컴포넌트 경계 테스트, lint |
| 2 | 경기방 운영 화면 정돈 | 헤더·탭·설정·참가자·현황표·경기표, Stage 2 보고서 | 편집·읽기 전용 화면과 표 반응형 확인, 관련 UI·표 테스트 |
| 3 | 점수 입력 정돈과 통합 검증 | 점수 입력·읽기 전용 경기 화면, Stage 3 보고서 | 점수 입력 시나리오, 전체 test·lint·build, 핵심 흐름 수동 확인 |

## 디자인 기준

### 대상과 한 가지 역할

- 대상 제품은 계정 없이 링크로 공유하는 탁구 경기 운영 도구이며, 주 사용자는 경기장에서 휴대전화로 참가자·경기·점수를 빠르게 다루는 운영자와 선수다.
- 화면의 한 가지 역할은 사용자가 현재 경기 상태와 다음 조작을 즉시 파악하게 하는 것이다.

### 토큰과 타입 역할

- 색상은 기존 토큰을 유지한다: `page #f6f7f9`, `panel #ffffff`, `border #d9e0e8`, `text #111827`, `muted #667085`, `court green #14936b`.
- 새 그라데이션이나 장식색을 만들지 않는다. 코트 그린은 주요 실행, 활성 선택, 포커스처럼 의미가 있는 상태에만 쓴다.
- Pretendard를 제목·본문·조작 레이블에 사용하고, 고정폭 글꼴은 점수·순번·집계 숫자에만 제한한다. Issue #31에서 확정된 폰트 로딩 구조는 변경하지 않는다.
- 둥근 모서리는 기존 `--radius` 체계를 유지하되, 중첩된 카드마다 그림자와 배경을 반복하지 않는다.

### 레이아웃 개념

```text
홈                 경기방                    점수 입력
TTScore             방 이름        주요 동작   세트 선택       보조 동작
짧은 설명           보기 · 정렬 · 공유          선수 A   :   선수 B
────────            ─────────────             큰 점수       큰 점수
방 이름             현황표 / 경기표             -  +           -  +
방 만들기
```

- 홈은 생성이라는 단일 목적을 중심으로 읽히는 짧은 흐름을 만든다.
- 경기방은 제목, 보기·정렬, 콘텐츠 순서로 정돈하고 설정과 보조 동작은 같은 위계로 경쟁하지 않게 한다.
- 점수 입력은 선수명과 점수를 가장 강하게 두고 세트·전체화면·교체 같은 보조 제어를 한 단계 낮춘다.

### 서명 요소와 자기 검토

- 서명 요소는 활성 상태에 사용하는 얇은 코트 그린 기준선과 숫자 중심의 스코어 표현이다. 장식이 아니라 현재 선택과 결과를 빠르게 읽게 하는 기능적 표식으로만 사용한다.
- 첫 시안에서 흔한 카드형 대시보드, 큰 그림자, 다중 배경색, 과도한 pill을 제외한다. 이 제품의 구체적인 특성은 카드 장식이 아니라 경기표의 선, 순번, 점수와 승패 상태에서 드러나게 한다.
- 의도적인 시각적 선택은 불필요한 컨테이너를 제거하고 여백과 1px 구분선만으로 구조를 유지하는 것이다. 정보 경계가 흐려지면 컨테이너를 되돌리기보다 제목·간격·선의 우선순위를 먼저 보정한다.
- 애니메이션은 새로 추가하지 않으며, 기존 전환 효과도 상태 인지에 필요한 범위인지 검토한다.

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 제품·사용자·API 문서는 만들거나 수정하지 않고, 코드·테스트와 내부 작업 산출물만 변경한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_50.md`, `mydocs/plans/task_50_impl.md` | OK | 이슈 범위와 Stage를 승인받는 내부 산출물이다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_50_stage{N}.md` | OK | Stage별 변경과 검증 근거를 남긴다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_50_report.md` | OK | 최종 결과와 검증 한계를 보관한다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | UI 구현 변경이며 공개 문서 변경 범위가 아니다. |

## Stage 1 — 공통 UI와 홈 화면 정돈

### 산출물

신규:

- `mydocs/working/task_50_stage1.md`

수정 후보:

- `src/app/globals.css`
- `src/components/ttscore/app-chrome.tsx`
- `src/components/ui/button.tsx`
- `src/components/ui/input.tsx`
- `src/components/ui/card.tsx`
- `src/components/ui/alert.tsx`
- `src/components/ui/segmented-control.tsx`
- `src/app/page.tsx`
- `src/app/new-room-form.tsx`

### 변경 내용

- 현재 화면을 구현 전 기준으로 확인하고 홈을 320px, 768px, 1280px에서 기록한다. 수동 확인 환경을 만들기 전에 Next.js 16의 관련 로컬 문서를 읽는다.
- 공통 컴포넌트에서 반복되는 그림자, 과한 배경 전환과 중첩 테두리를 줄이고, 기본·outline·ghost·destructive 상태의 구분은 테두리·색·포커스로 단순화한다.
- 홈은 브랜드 설명과 경기방 생성 폼을 하나의 짧은 읽기 흐름으로 정돈한다. 입력과 제출이 유일한 주요 동작으로 보이게 하고, 별도 장식 영역은 만들지 않는다.
- 오류, disabled, pending, 키보드 포커스가 색상 하나에만 의존하지 않는지 확인한다.
- 공통 컴포넌트 변경은 Stage 1에 필요한 최소 범위로 제한하고, 실제 사용하지 않는 변형이나 새 추상화는 추가하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-form.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

- 홈을 320px, 768px, 1280px에서 확인하고 입력·제출·오류·pending·키보드 포커스 상태를 비교한다.
- 공통 버튼과 입력의 기본·hover·focus·disabled 상태를 확인한다.

### 커밋

```text
Task #50 Stage 1: 공통 UI와 홈 화면 정돈
```

## Stage 2 — 경기방 운영 화면 정돈

### 산출물

신규:

- `mydocs/working/task_50_stage2.md`

수정 후보:

- `src/app/r/[roomCode]/room-page.tsx`
- `src/app/r/[roomCode]/room-client.tsx`
- `src/app/r/[roomCode]/room-page-header.tsx`
- `src/app/r/[roomCode]/room-view-switchers.tsx`
- `src/app/r/[roomCode]/room-controls.tsx`
- `src/app/r/[roomCode]/room-participants-control.tsx`
- `src/app/r/[roomCode]/room-view-sections.tsx`
- `src/app/r/[roomCode]/room-status-view.tsx`
- `src/app/r/[roomCode]/room-matches.tsx`
- `src/app/r/[roomCode]/room-match-table.tsx`
- `src/app/r/[roomCode]/room-matrix.tsx`
- `src/app/r/[roomCode]/room-matrix-summary.tsx`

### 변경 내용

- 준비 화면은 데스크톱에서 `경기 설정 | 참가자 관리` 2영역으로 배치하고, 대진 설정과 경기 시작은 두 영역 아래의 다음 작업으로 둔다. 모바일에서는 `경기 설정 → 참가자 → 대진 설정 → 경기 시작` 순서의 단일 열로 재배치한다.
- 진행 화면 헤더는 첫째 줄에 방 식별 정보와 핵심 운영 동작, 둘째 줄에 현황·경기 탭과 정렬, 공유·전체화면을 둔다. 작은 화면에서는 각 묶음을 줄 단위로 재배치하고 조작 순서를 유지한다.
- 설정 설명·참가자 관리·경기 시작 동작이 동일한 강조도로 경쟁하지 않게 하고, 경기 시작은 준비 흐름 마지막의 명확한 primary 동작으로 유지한다.
- 참가자 표, 경기표, 현황표는 배경과 sticky 셀 경계를 단순화하되, 좁은 화면의 가로 스크롤과 행·열 식별은 유지한다.
- 현황표와 경기표는 밀집 제어 영역과 분리해 가능한 콘텐츠 폭을 넓게 사용하고, 작은 화면에서는 정보를 숨기지 않고 고정 셀과 가로 스크롤을 사용한다.
- 읽기 전용 안내와 종료 안내는 조작 가능한 화면과 혼동되지 않게 한 번만 명확하게 표시한다.
- 편집·읽기 전용 권한 분기와 기존 링크·정렬·전체화면 동작은 변경하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts tests/room-tabs.test.ts tests/room-matrix-view-data.test.ts tests/room-matrix-cell-display.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

- 설정·진행·종료 상태와 편집·읽기 전용 링크를 각각 모바일·데스크톱 폭에서 확인한다.
- 참가자 0명, 소수, 표가 화면보다 넓은 경우에 현황표·경기표의 sticky 셀과 가로 스크롤을 확인한다.
- 탭, 정렬, 공유, 전체화면, 경기 시작·종료 동작의 표시 순서와 포커스를 확인한다.

### 커밋

```text
Task #50 Stage 2: 경기방 운영 화면 정돈
```

## Stage 3 — 점수 입력 정돈과 통합 검증

### 산출물

신규:

- `mydocs/working/task_50_stage3.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `mydocs/orders/20260717.md`
- Stage 1~2에서 발견된 UI 회귀를 해결하는 최소 파일

### 변경 내용

- 선수명·현재 점수를 가장 강하게 유지하고, 세트 선택·좌우 교체·뒤로·전체화면을 상단 보조 제어 묶음으로 정돈한다.
- 각 선수의 이름·점수·증감 버튼을 하나의 세로 묶음으로 배치해 점수와 조작 사이의 불필요한 빈 공간을 없애고, 좌우 대응 관계를 유지한다.
- 활성 세트와 저장 오류는 색상뿐 아니라 테두리·텍스트 위계로 구분한다. 비활성 세트와 빈 점수는 과도한 배경 차이를 줄인다.
- 점수 카드와 증감 버튼의 중첩 그림자를 제거하고, 휴대전화 가로·세로 및 낮은 화면 높이에서도 터치 영역과 점수 가독성을 유지한다.
- 읽기 전용 경기 결과 화면도 입력 화면과 같은 간격·점수 위계를 사용하되 조작 가능해 보이지 않게 한다.
- 핵심 흐름의 변경 전후 화면을 같은 viewport에서 비교하고, 기능 회귀와 시각적 복잡성 감소를 함께 검토한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/match-input-sets-model.test.ts tests/match-score-sync-model.test.ts tests/room-match-display.test.ts tests/room-access-ui.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

- 점수 없음·입력 중·세트 확정·경기 종료·저장 오류·읽기 전용 상태를 확인한다.
- 320px 세로 화면, 휴대전화 가로 화면, 데스크톱에서 선수명·점수·세트·증감 버튼의 겹침과 터치 영역을 확인한다.
- 홈에서 방 생성, 참가자 관리, 경기 시작, 점수 입력, 현황·경기 보기의 기존 흐름을 통합 확인한다.

### 커밋

```text
Task #50 Stage 3: 점수 입력 정돈과 통합 검증
```

## 검증

- 각 Stage의 자동·수동 검증은 단계 보고서 작성 전에 실행하고, 실패하면 단계 완료로 처리하지 않는다.
- 수동 검증은 변경 전후 동일 viewport를 사용하며, 화면 캡처는 검토 근거로만 사용하고 제품 자산으로 커밋하지 않는다.
- 공통 컴포넌트 변경 후에는 해당 Stage 화면뿐 아니라 홈·경기방·점수 입력의 기본 상태를 함께 확인한다.
- 동작이나 데이터 모델 변경이 필요해지면 UI 범위를 넘는 것으로 보고 구현을 멈추고 계획 변경 승인을 받는다.

## 커밋

- Stage 1: `Task #50 Stage 1: 공통 UI와 홈 화면 정돈`
- Stage 2: `Task #50 Stage 2: 경기방 운영 화면 정돈`
- Stage 3: `Task #50 Stage 3: 점수 입력 정돈과 통합 검증`
- 최종 보고와 PR 게시는 Stage 3 승인 뒤 `task-final-report` 절차에서 별도 수행한다.

## 단계 의존성

- Stage 2는 Stage 1에서 공통 토큰·버튼·입력·패널의 기준이 확정되고 검증·보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2에서 편집·읽기 전용 경기방 화면과 표 반응형 검증이 통과하고 보고서가 승인된 뒤 진행한다.
- 최종 보고와 PR 게시 절차는 Stage 3의 통합 검증과 승인 뒤에만 진행한다.

## 위험과 대응

- **공통 컴포넌트 파급**: 버튼·입력·카드 변경은 모든 화면에 영향을 준다. 사용처를 검색하고 각 Stage 수동 검증에서 세 핵심 화면을 함께 확인한다.
- **단순화로 인한 경계 약화**: 그림자와 배경을 줄일 때 클릭 가능 영역이나 표 경계가 흐려질 수 있다. 포커스, 1px 선, 텍스트 위계 중 하나 이상으로 의미를 유지한다.
- **작은 화면의 정보 손실**: 현황표와 점수 화면은 정보를 숨기기보다 기존 스크롤·고정 셀을 유지하고 간격과 글자 크기를 단계적으로 조정한다.
- **폰트 작업 중복**: Issue #31에서 완료된 Pretendard 로딩 파일과 매핑은 수정하지 않는다. 타입 역할은 기존 클래스 사용 범위만 정돈한다.
- **기능 변경 혼입**: 도메인·서버·실시간 모듈은 변경하지 않고, 관련 테스트로 UI 구조 변경이 기존 권한·점수 흐름을 보존하는지 확인한다.

## 승인 요청 사항

- 기존 팔레트와 폰트를 유지하고 그림자·중첩 카드·중복 강조를 줄이는 디자인 기준을 승인해 주십시오.
- 활성 상태의 얇은 코트 그린 기준선과 숫자 중심 스코어 표현을 기능적 서명 요소로 사용하는 방향을 승인해 주십시오.
- 공통 UI·홈, 경기방 운영, 점수 입력·통합 검증의 3개 Stage와 각 산출물·검증·커밋 메시지를 승인해 주십시오.
