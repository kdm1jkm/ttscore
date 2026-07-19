# Task #120 구현계획서 — 경기방 만들기 설정 화면의 레이아웃·대진 안내·UI 계층 정돈

수행계획서: [task_120.md](task_120.md)
GitHub Issue: [#120](https://github.com/kdm1jkm/ttscore/issues/120)

## 재작성 기준

이번 구현계획서는 ui-styling 스킬의 shadcn/ui·Radix·Tailwind 원칙을 기준으로 다시 작성한다.

- 새 컴포넌트 라이브러리나 의존성은 추가하지 않고 현재 저장소의 Button, Input, Label, ChoiceGroup, Panel, PanelBody, SectionHeading, Notice를 조합한다.
- Tailwind 모바일 우선 클래스와 현재 제품의 620px·960px 레이아웃 경계를 사용한다. 새 breakpoint를 늘리기보다 기존 경계를 정리하고 경계 전후를 검증한다.
- 색상과 상태는 raw 색상보다 background, foreground, muted, accent, border, ring, destructive 같은 semantic token을 사용한다.
- form은 semantic HTML과 기존 Radix 기반 컴포넌트를 사용하고, Label·fieldset·legend·aria-describedby·aria-live·focus-visible 계약을 보존한다.
- 시각적 통일은 새 장식보다 spacing scale, border, typography, surface, control state를 반복 가능한 규칙으로 맞추는 방식으로 구현한다.
- 주요 조작은 모바일에서 최소 44px 터치 영역과 논리적인 Tab 순서를 갖게 하며, 작은 표 관리 버튼은 정보 밀도와 터치 편의를 함께 검증한다.

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 설정 화면 UI 계약과 대진 상태 고정 | semantic form 계약, 대진 선택 조건 테스트, 안내 문구 보정, Stage 1 보고서 | draft·form·URL 경계, 참가자 수별 schedule variant, 접근성 이름 확인 |
| 2 | 모바일 우선 레이아웃과 시각 계층 구현 | /create 페이지·설정 폼 반응형 스타일, Stage 2 보고서 | 320·375·620·768·960·1280px 레이아웃과 주요 터치 영역 확인 |
| 3 | 선택 컨트롤 상태와 공통 대진 UI 정합성 보완 | ChoiceGroup·schedule picker 상태·접근성 보정, Stage 3 보고서 | 키보드·focus-visible·명도 대비·light/dark·기존 경기방 회귀 확인 |
| 4 | 통합 시나리오와 최종 UI 검증 | Stage 4 보고서와 최종 검증 | 전체 test·lint·build, viewport·zoom·테마 수동 검증, clean 상태 |

## 화면 UI 사양

### 대상과 화면의 한 가지 역할

- 대상은 경기 직전에 휴대전화나 작은 노트북으로 참가자와 대진을 빠르게 확정하는 탁구 경기 운영자다.
- 화면의 한 가지 역할은 사용자가 입력할 경기 설정, 관리할 참가자, 마지막에 실행할 경기 시작을 한 번에 이해하게 하는 것이다.
- 정보의 순서는 경기 준비 → 경기 설정·참가자 관리 → 대진 설정 → 안내·경기 시작으로 고정한다.

### 컴포넌트 조합

| UI 역할 | 사용할 기존 구성 | 계획 |
|---|---|---|
| 화면 외곽 | Shell, Panel, PanelBody | 페이지 폭과 세로 여백을 유지하고 내부는 min-w-0으로 수축 가능하게 한다. |
| 상위 제목 | Eyebrow, h1, SectionHeading | 제목·설명·상태 meta의 수준을 분리하고 중복 heading을 만들지 않는다. |
| 텍스트 입력 | Label, Input | 모든 입력에 명시적 label을 연결하고 placeholder를 label 대신 사용하지 않는다. |
| 선택 입력 | ChoiceGroup, fieldset, legend | 라디오 선택과 버튼 선택의 semantic group, 현재 값, disabled 상태를 유지한다. |
| 숫자 입력 | NumberKeypadField | compact/dense 변형을 사용하되 모바일 주요 입력은 최소 터치 영역을 확인한다. |
| 참가자 목록 | semantic table, Button | 표 헤더와 행 순서를 유지하고 긴 이름은 시각적으로 줄이되 accessible name은 보존한다. |
| 피드백 | Notice, aria-live 문단 | 안내·검증 오류·pending 상태를 색상만으로 구분하지 않는다. |
| 실행 | Button default/outline/destructive | 경기 시작을 유일한 primary action으로 두고 메인 이동은 보조 action으로 둔다. |

새 shadcn 컴포넌트 설치는 하지 않는다. 반복되는 className이 생겨도 먼저 기존 컴포넌트의 className 조합으로 해결하고, 두 화면 이상에서 의미가 완전히 같을 때만 공통 변형을 검토한다.

### 토큰·타이포그래피·상태

- 기존 globals.css의 semantic token을 사용한다. 기본 페이지는 background, surface는 card, 보조 영역은 muted, 주요 선택과 실행은 primary/accent, 경계는 border, 오류는 destructive, 포커스는 ring으로 표현한다.
- 기존 제품 색상인 페이지 #f6f7f9, 패널 #ffffff, 보조 패널 #f1f4f7, 선 #d9e0e8, 본문 #111827, 보조 텍스트 #667085, 코트 그린 #14936b는 토큰의 기준으로만 기록하고 컴포넌트에 hex 값을 직접 넣지 않는다.
- light·dark와 data-theme blue·mono에서 동일 semantic token이 충분한 대비를 유지하는지 확인한다. 테마별 새 예외색은 추가하지 않는다.
- Pretendard는 제목·본문·label에 유지하고, 순번·경기 순서·참가자 수처럼 정렬이 중요한 값에만 기존 mono 역할을 사용한다.
- 일반 본문은 text-sm 또는 text-base, label은 현재 text-[13px] 계열, section heading은 현재 16~17px 수준을 기준으로 하되 같은 계층에는 같은 크기·weight를 적용한다.
- normal, hover, active, focus-visible, disabled, invalid/error 상태를 구분한다. primary 색상 하나만으로 상태를 전달하지 않고 border·text·ring·aria 상태를 함께 사용한다.
- 기존 transition-colors는 유지할 수 있지만 새 motion을 추가하지 않고 reduced motion에서 불필요한 transition을 줄인다.

### 반응형·공간·터치 사양

- base는 한 열과 전체 폭으로 시작하고, 620px에서는 참가자 추가 폼 내부 열만 정돈하며, 960px에서 경기 설정과 참가자 관리를 2열로 전환한다.
- 960px 2열은 임의의 0.82fr/1.18fr 비율보다 균형 잡힌 시작선과 동일한 gutter를 우선한다. 한 열의 입력 폭이 다른 열의 제목이나 참가자 수를 압도하지 않게 한다.
- 모든 grid 직계 자식에 min-w-0을 적용하고, 표처럼 콘텐츠가 넓은 영역만 overflow-x-auto와 명시적 min-width를 사용한다. 문서 전체를 가로 스크롤시키는 overflow-hidden은 사용하지 않는다.
- 기본 gap은 Tailwind spacing scale의 2, 3, 4, 6을 우선 사용하고, 1px border와 padding의 관계를 모든 section에서 동일하게 한다. 임의 픽셀 값은 기존 breakpoint·제품 토큰과 직접 연결될 때만 사용한다.
- 경기 시작·메인 이동·참가자 추가처럼 빈번한 조작은 최소 h-11 또는 이에 준하는 터치 영역을 확인한다. 표의 위·아래·삭제 아이콘은 한 그룹 안에서 손가락으로 구분 가능하고 focus ring이 잘리지 않는지 별도 확인한다.
- 정확한 검증 폭은 320px, 375px, 620px, 768px, 960px, 1280px다. 브라우저 확대 200%에서도 주요 입력과 action이 식별 가능해야 한다.

### 레이아웃 구조

데스크톱:

    경기방 만들기
    경기방을 설정하세요
    설명

    경기 준비                                      미생성
    ─────────────────────────────────────────────────
    경기 설정                         참가자 관리
    입력·선택 묶음                    추가·목록·관리
    ─────────────────────────────────────────────────
    대진 설정
    경기 순서                         참가자 셔플
    ─────────────────────────────────────────────────
    미생성 안내
    메인으로                                      경기 시작

모바일:

    경기방 만들기
    경기방을 설정하세요
    설명
    경기 준비
    경기 설정
    참가자 관리
    대진 설정
    미생성 안내
    메인으로                         경기 시작

- 경기 준비는 상위 section heading이고, 하위 네 영역은 같은 heading·border·spacing 규칙을 사용한다.
- 데스크톱에서는 경기 설정과 참가자 관리를 같은 시작선의 두 열로 두며, 대진 설정은 그 아래의 다음 결정으로 둔다.
- 모바일에서는 DOM 순서와 시각 순서를 경기 설정 → 참가자 관리 → 대진 설정 → 안내·경기 시작으로 맞춘다.
- 시그니처는 경기 준비의 얇은 primary 기준선과 실제 선택 상태의 border/ring이다. 다중 카드, 큰 그림자, gradient, 과도한 badge는 추가하지 않는다.

## 문서 위치 확인

수행계획서의 문서 위치 판단과 실제 Stage 산출물 경로를 일치시킨다. 제품 공식 문서는 변경하지 않고 코드·테스트와 Hyper-Waterfall 작업 산출물만 다룬다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | mydocs/plans/ | mydocs/plans/task_120.md, mydocs/plans/task_120_impl.md | OK | 내부 계획 산출물 |
| 단계 보고서 | mydocs/working/ | mydocs/working/task_120_stage{N}.md | OK | 단계 소스·검증과 함께 커밋 |
| 최종 결과 보고 | mydocs/report/ | mydocs/report/task_120_report.md | OK | 모든 Stage 승인 후 작성 |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 이번 task의 공식 문서 변경 없음 |

## Stage 1 — 설정 화면 UI 계약과 대진 상태 고정

### 산출물

수정:

- src/app/create/create-room-setup.tsx
- tests/create-room-flow.test.ts
- tests/tournament.test.ts

신규:

- mydocs/working/task_120_stage1.md

### 변경 내용

- 구현 전에 node_modules/next/dist/docs/의 현재 Next.js 16 관련 문서를 읽고 Client Component, Server Action form, Tailwind responsive class 적용 규칙을 확인한다.
- generateRoundRobinVariants의 실제 결과를 기준으로 참가자 수 0~6명의 선택지 수를 테스트한다. 3~4명은 선택지가 하나이고 5명부터 복수 선택지가 생기는 계약을 고정한다.
- /create의 기존 “3명 이상” 안내를 참가자 5명부터 여러 경기 순서를 비교할 수 있다는 사용자 문구로 보정한다. 선택지가 표시되는 상태에서는 같은 의미의 보조 문구를 중복 표시하지 않는다.
- create-room-flow 테스트에 draft·form action·미생성 URL·방 코드·공유·실시간 경계를 유지하는 계약과 새 안내 문구 계약을 추가한다.
- form 접근성 계약을 확인한다. Label과 Input의 연결, fieldset/legend, 오류 aria-live, 버튼 accessible name, 기존 aria-pressed를 유지한다.
- Stage 1에서는 레이아웃 전면 변경이나 전역 UI 컴포넌트 변경을 하지 않는다. 이후 Stage의 스타일 변경으로도 보존해야 할 동작 계약을 먼저 고정한다.

### 검증

node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/tournament.test.ts
pnpm lint
git diff --check

- 기존 create flow와 대진 도메인 테스트가 통과한다.
- 참가자 수별 선택지 계약이 실제 구현과 일치한다.
- /create에서 방 코드·공유·실시간 경계가 변하지 않는다.
- Stage 1 검증이 통과한 뒤 task-stage-report로 보고서를 작성한다.

### 커밋

Task #120 Stage 1: 대진 상태와 설정 화면 UI 계약 고정

## Stage 2 — 모바일 우선 레이아웃과 시각 계층 구현

### 산출물

수정:

- src/app/create/page.tsx
- src/app/create/create-room-setup.tsx
- tests/create-room-flow.test.ts

신규:

- mydocs/working/task_120_stage2.md

### 변경 내용

- page의 상단 소개와 Panel 사이의 width·padding·vertical gap을 일관되게 정리하고, 작은 화면에서도 h1·설명·Panel이 viewport를 넘지 않게 한다.
- create-room-setup의 경기 준비, 경기 설정, 참가자 관리, 대진 설정을 semantic section과 동일한 heading·border·padding·gap 규칙으로 묶는다.
- base는 한 열, min-[960px]에서 2열로 전환하는 mobile-first grid를 사용한다. 경기 설정과 참가자 관리의 수직 시작선·gutter·내부 max-width를 맞춘다.
- 참가자 추가 폼은 min-w-0과 gap을 적용하고, 핸디 on/off에 따라 열 수만 바꾼다. 이름 입력은 shrink 가능하게 하고, 추가 버튼은 별도 조작 영역으로 유지한다.
- 참가자 표는 semantic table을 유지한다. 모바일에서 표가 화면보다 넓을 때만 표 wrapper가 가로 스크롤하고, 문서 본문은 가로 스크롤하지 않게 한다.
- 긴 이름은 text-ellipsis/truncate로 행을 보존하되 title 또는 accessible name으로 전체 이름을 전달한다. 위·아래·삭제 버튼은 aria-label과 focus-visible ring을 유지한다.
- 대진 설정을 상위 2열 아래의 다음 결정 영역으로 분리하고 경기 순서·셔플 ChoiceGroup의 폭·label·보조 설명 수준을 맞춘다.
- Notice·오류·하단 action은 마지막 확인 영역으로 배치한다. 경기 시작은 default Button, 메인 이동은 outline Button으로 유지하고 pending·disabled·invalid 상태를 의미적으로 표현한다.
- 전역 globals.css, Button, Input을 변경하지 않고 page/setup의 className 조합으로 먼저 해결한다. 공통 변경이 꼭 필요하면 Stage 3에서 사용처를 확인한 후 별도 승인 대상으로 둔다.

### 검증

node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check

- 320px, 375px, 620px, 768px, 960px, 1280px에서 overflow·겹침·잘린 주요 조작부가 없다.
- 참가자 0~6명, 핸디 on/off, 긴 참가자 이름, 대진 선택지 없음·있음 상태를 확인한다.
- 주요 action과 참가자 관리 조작의 모바일 터치 영역, 키보드 Tab 순서, focus-visible ring을 확인한다.
- 브라우저 확대 200%에서 label·input·error·action 관계가 유지되는지 확인한다.
- Stage 2 검증이 통과한 뒤 task-stage-report로 보고서를 작성한다.

### 커밋

Task #120 Stage 2: /create 모바일 우선 레이아웃 정돈

## Stage 3 — 선택 컨트롤 상태와 공통 대진 UI 정합성 보완

### 산출물

수정 후보:

- src/app/create/create-room-setup.tsx
- src/app/r/[roomCode]/_controls/room-schedule-picker.tsx
- tests/create-room-flow.test.ts
- tests/room-access-ui.test.ts 또는 대진 선택 UI 관련 기존 테스트

신규:

- mydocs/working/task_120_stage3.md

### 변경 내용

- 경기 순서 선택과 참가자 셔플 ChoiceGroup이 동일한 label·보조 설명·surface·border·선택 상태의 시각 위계를 사용하도록 맞춘다.
- schedule picker는 실제 button과 aria-pressed를 유지하고, focus-visible ring·선택 대비·hover 상태를 semantic token으로 표현한다. 선택지가 하나인 상태는 버튼 목록보다 안내 text가 우선이다.
- create 화면 전용 차이는 로컬 wrapper로 해결한다. room-schedule-picker 공통 스타일을 수정해야 할 때만 기존 /r/[roomCode] 설정 화면에도 동일 기준을 적용하고 테스트를 추가한다.
- 번호 기준 설명은 내부 함수명이 아니라 사용자가 경기 순서를 판단할 수 있는 말로 유지한다. 안내·선택지·셔플의 표시 순서와 DOM 순서를 모바일·데스크톱에서 일치시킨다.
- disabled, pending, invalid, selected 상태에서 색상만으로 의미를 전달하지 않도록 text·border·ring·aria 상태를 함께 사용한다. muted text와 primary foreground의 명도 대비를 light/dark에서 확인한다.
- 동작 변경은 schedule variant 선택과 draft.scheduleVariant 반영으로 한정한다. 대진 생성 알고리즘, 셔플 의미, 서버 제출 구조는 변경하지 않는다.

### 검증

node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/tournament.test.ts tests/room-access-ui.test.ts
pnpm lint
git diff --check

- 선택지가 하나일 때 안내 문구와 실제 비선택 상태가 일치한다.
- 선택지가 여러 개일 때 각 버튼의 선택 상태, keyboard focus, draft 반영이 일치한다.
- 기존 경기방 대진 설정의 accessible name·aria-pressed·focus-visible 상태가 회귀하지 않는다.
- light, dark, data-theme blue, data-theme mono에서 주요 text·border·primary 상태의 대비를 확인한다.
- Stage 3 검증이 통과한 뒤 task-stage-report로 보고서를 작성한다.

### 커밋

Task #120 Stage 3: 대진 선택 컨트롤 상태 정합성 보완

## Stage 4 — 통합 시나리오와 최종 UI 검증

### 산출물

신규:

- mydocs/working/task_120_stage4.md

수정:

- 앞 단계 검증에서 발견된 승인 범위 안의 최소 보정 파일만 수정한다.
- 범위 밖의 전역 컴포넌트·토큰·도메인 변경이 필요하면 Stage 4를 완료하지 않고 계획 보정 승인을 요청한다.

### 변경 내용

- /create 진입, 방 이름 초기값, 경기 설정, 참가자 추가·삭제·이동, 핸디, 대진·셔플, 경기 시작 pending·오류·성공을 통합 확인한다.
- 320px·375px·620px·768px·960px·1280px에서 화면을 확인하고 레이아웃·계층·overflow·focus·touch target 근거를 단계 보고서에 기록한다.
- light·dark와 data-theme blue·mono에서 surface·border·muted·primary·destructive 상태를 확인한다.
- 브라우저 확대 200%, 키보드 전용 탐색, reduced motion 환경에서 핵심 흐름이 이해 가능하고 조작 가능한지 확인한다.
- 기존 /r/[roomCode] 경기방의 대진 설정과 경기 시작 이후 흐름에 공통 picker 회귀가 없는지 확인한다.
- Issue #120 검증 포트 10120을 사용한 개발·운영 서버가 실행됐다면 검증 후 반드시 종료한다.

### 검증

pnpm lint
pnpm test
pnpm build
git diff --check
git status --short

수동 시나리오:

1. 홈에서 /create로 진입하고 방 이름 초기값과 제목·설명이 유지되는지 확인한다.
2. 경기 설정을 바꾸고 참가자 0~6명을 추가·삭제·이동하며 각 viewport에서 layout을 확인한다.
3. 핸디 on/off, 긴 이름, 참가자 표 관리 버튼, 세부 점수 선택의 label·focus·touch target을 확인한다.
4. 0~4명에서 대진 안내를, 5명 이상에서 복수 대진 선택지와 선택 상태를 확인한다.
5. light·dark·blue·mono 테마와 200% zoom에서 대비·overflow·focus를 확인한다.
6. 선택한 schedule variant와 셔플 설정이 draft 제출에 유지되는지 확인한다.
7. 경기 시작 pending·오류·성공 상태에서 하단 action의 계층·aria-live·disabled 상태를 확인한다.

- 전체 자동 검증과 수동 시나리오가 모두 통과해야 Stage 4를 완료한다.
- 실패한 검증은 성공으로 기록하지 않고 같은 Stage 안에서 회복하거나 계획 보정 승인을 요청한다.

### 커밋

Task #120 Stage 4: 통합 UI 검증과 최종 정리

## 검증 공통 규칙

- 각 Stage의 검증 명령은 해당 Stage 보고서 작성 전에 실행한다.
- 각 Stage 완료 시 task-stage-report 절차로 보고서를 작성하고 해당 Stage 소스와 같은 커밋에 포함한다.
- Stage 승인 없이 다음 Stage의 소스 수정·검증을 시작하지 않는다.
- 구현계획서 범위를 벗어난 전역 디자인 토큰, 도메인·서버 계약, 공식 문서 변경이 필요하면 작업지시자에게 보정 승인을 요청한다.
- 모든 Stage 승인 후 최종 결과 보고와 PR 게시 절차는 task-final-report로 진행한다.
- 로컬 서버는 검증 후 종료하고 실행 상태로 남겨 두지 않는다.

타스크 검증 서버를 실행할 경우 Issue #120의 계산 포트인 10120을 사용한다.

- pnpm dev -p 10120
- pnpm start -p 10120

## 커밋

- Stage 1: Task #120 Stage 1: 대진 상태와 설정 화면 UI 계약 고정
- Stage 2: Task #120 Stage 2: /create 모바일 우선 레이아웃 정돈
- Stage 3: Task #120 Stage 3: 대진 선택 컨트롤 상태 정합성 보완
- Stage 4: Task #120 Stage 4: 통합 UI 검증과 최종 정리
- 최종 보고와 PR 게시는 Stage 4 승인 뒤 task-final-report 절차에서 별도 수행한다.

## 단계 의존성

- Stage 2는 Stage 1의 대진 상태·문구·semantic form 계약과 Stage 1 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 반응형 layout·터치 영역 검증과 Stage 2 보고서가 승인된 뒤 진행한다.
- Stage 4는 Stage 3의 컨트롤 상태·접근성·테마 검증과 Stage 3 보고서가 승인된 뒤 진행한다.
- 최종 결과 보고와 PR 게시 절차는 Stage 4 보고서 승인 뒤에만 진행한다.

## 위험과 대응

- **공통 대진 picker 파급**: /r/[roomCode]에서 사용하는 컴포넌트는 create 화면만 보고 변경하지 않는다. 공통 변경 시 기존 경기방 테스트와 수동 확인을 함께 통과시킨다.
- **반응형 조합 증가**: 참가자 수·핸디·긴 이름·viewport·theme 조합이 많으므로 대표 상태를 Stage 2와 Stage 4에 고정하고 핵심 계약은 자동 테스트로 보완한다.
- **접근성 회귀**: className 조정으로 focus ring·label 연결·aria 상태가 사라지지 않도록 semantic source contract와 키보드 수동 검증을 함께 둔다.
- **명도 대비 저하**: muted와 primary의 opacity 조합을 light/dark·blue/mono에서 확인하고, raw 색상 추가 대신 semantic token을 조정한다.
- **디자인 과잉**: 새 팔레트·카드·그림자·애니메이션을 추가하지 않고 기존 토큰·spacing·border·focus state로 계층을 만든다.
- **기능 변경 혼입**: draft, form action, 서버 저장, 대진 알고리즘을 변경하지 않으며, 변경이 필요해지면 구현을 멈추고 계획 보정 승인을 요청한다.

## 승인 요청 사항

- ui-styling 기준의 기존 Button·Input·Label·ChoiceGroup 조합과 Tailwind mobile-first·semantic token·접근성 검증 방향
- Stage 1~4의 순서, 산출물, 검증 명령, 커밋 메시지
- 대진 알고리즘과 서버 생성 계약은 보존하고, 실제 scheduleOptions 결과에 맞춰 안내·선택 UI만 정합화하는 범위
- light·dark·blue·mono 테마, 200% zoom, keyboard navigation, touch target 검증을 포함하는 범위
- 각 Stage 보고서 승인 후 다음 Stage로 진행하는 방식

수정된 구현계획서가 승인되면 Stage 1 구현을 시작한다.
