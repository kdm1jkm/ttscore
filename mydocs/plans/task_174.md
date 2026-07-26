# Task #174 수행계획서 — 경기방 설정 외 나머지 화면의 UIUX 일괄 정돈

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)

## 목적

Task #120에서 `/create` 화면에 적용한 모바일 우선 레이아웃, 명확한 정보 계층, 기존 semantic token과 공통 UI 구성 규칙을 TTScore의 나머지 주요 화면에 일관되게 확장한다.

홈, 경기방 현황·경기 목록·운영 설정, 상세 점수·승자 선택 입력, 이벤트·대회 콘솔을 각 화면의 실제 역할에 맞게 정돈한다. 경기 생성, 점수 저장, 실시간 동기화, 공유, 이벤트·대회 저장 계약은 유지하면서 작은 휴대전화부터 데스크톱까지 주요 상태와 조작이 빠르게 읽히고 안전하게 사용되도록 한다.

## 배경

Task #120은 `/create` 화면에서 기존 TTScore 토큰과 `Shell`, `Panel`, `SectionHeading`, form control을 조합해 모바일 단일 흐름, 제한적인 데이터 영역 가로 스크롤, 명확한 실행 동작, 접근 가능한 입력 상태를 정리했다. Issue #174는 이 기준이 적용되지 않았거나 화면별 차이가 남은 주요 경로를 한 작업으로 점검하고 정돈하는 후속 작업이다.

작업지시자의 요청에 따라 이전 로컬 `local/task174` 이력은 폐기했다. 새 브랜치는 `git fetch origin` 직후의 `origin/main` 커밋 `5bf99d8892e646085a0f87a8d58ba117576f386f`에서 다시 생성했으며, 이전 로컬 Task #174 산출물을 작업 기준으로 사용하지 않는다.

UI UX Pro Max 검색은 실시간 운영 화면에 대해 상태 가독성, 모바일 표 처리, 44px 이상 터치 영역, 비동기 feedback, 체계적인 z-index, reduced-motion을 우선 권고했다. 함께 제안된 네온 적·청 팔레트, Fira 계열 서체, 과장된 대형 타이포그래피는 기존 브랜드 체계 유지와 전역 교체 제외 조건에 맞지 않아 채택하지 않는다.

## 범위

### 포함

- 홈 화면: `src/app/page.tsx`, `src/app/new-room-form.tsx`, `src/app/resource-launcher.tsx`
- 경기방 공통 shell, header, 공유, 접근·실시간 상태, 화면 전환: `src/app/r/[roomCode]/_room/**`
- 경기방 현황표·요약·순위와 경기 목록: `src/app/r/[roomCode]/_matrix/**`, `src/app/r/[roomCode]/_matches/**`
- 생성된 경기방의 준비·운영 control: `src/app/r/[roomCode]/_controls/**`
- 상세 점수 입력과 승자 선택 입력: `src/app/r/[roomCode]/m/[matchIndex]/**`
- 이벤트·대회 콘솔: `src/app/e/[eventCode]/page.tsx`, `src/app/event-console.tsx`, `src/app/c/[competitionCode]/page.tsx`, `src/app/competition-console.tsx`
- 필요한 범위의 `src/components/ttscore/**`, 기존 `src/components/ui/**`, `src/app/globals.css` 공통 UI 표현
- 320px·375px·768px·1024px·1280px viewport와 휴대전화 landscape, 200% 확대, 긴 이름·많은 참가자·긴 경기명 상태
- light·dark와 기존 추가 테마, keyboard, focus-visible, reduced-motion, accessible name·label·aria-live·alert·disabled·read-only 상태
- 관찰 가능한 UI·동작 계약을 보존하거나 보강하는 관련 테스트

### 제외

- Task #120의 `/create` 경기방 설정 화면 재개편. 공통 컴포넌트 변경에 따른 회귀만 확인한다.
- 대진 생성 알고리즘, 점수 계산, Server Action 의미, 저장 모델, Realtime protocol 변경
- 새 제품 기능, 새 라우트, 새 데이터 모델, 새 외부 UI 라이브러리 도입
- 전역 브랜드·색상·폰트 체계의 대규모 교체
- 이벤트·대회 DSL 구조와 업무 흐름 자체의 재설계
- UI 정돈과 직접 관련 없는 도메인 로직·데이터 접근 구조 리팩터링

## 설계 방향

- 주 사용자는 경기 현장에서 휴대전화나 태블릿으로 방을 운영하고 점수를 입력하는 진행자·참가자로 둔다. 홈은 진입, 경기방은 현황 파악, 경기 목록은 다음 입력 선택, 점수 화면은 한 경기 저장, 콘솔은 한 문서 편집·확인을 각각 주 역할로 둔다.
- 기존 TTScore semantic token, Pretendard, `Shell`, `Panel`, `PanelBody`, `SectionHeading`, `Notice`, 기존 form control을 우선 재사용한다. raw 색상이나 화면별 임의 shadow·radius·spacing을 늘리지 않는다.
- 탁구 점수판처럼 상태·선수명·점수·다음 행동이 빠르게 스캔되는 구조를 고유한 시각 방향으로 삼는다. 코트의 기준선을 연상시키는 얇은 구분선은 정보 구조를 설명할 때만 제한적으로 사용하고, gradient·과도한 badge·pill·장식 animation은 추가하지 않는다.
- 모바일은 핵심 콘텐츠와 실행 동작을 먼저 배치하는 단일 흐름에서 시작한다. 구조상 넓은 표·매트릭스만 자체 scroll container를 사용하며 문서 전체 overflow를 숨겨 문제를 덮지 않는다.
- 화면당 핵심 primary action 하나를 중심으로 두고 secondary·destructive·disabled·read-only를 시각과 의미로 함께 구분한다. 주요 조작은 44×44px 이상, 인접 target은 8px 이상 간격을 확보한다.
- 실시간 갱신, pending submit, stale revision, empty, error 상태는 색상에만 의존하지 않고 문구와 `aria-live`, `role="alert"`, `aria-current`, `aria-pressed`, native `disabled` 등 상태에 맞는 semantics로 전달한다.
- micro-interaction은 원인과 결과를 설명하는 150~300ms 범위의 색상·opacity 변화로 제한하고 `prefers-reduced-motion`을 존중한다. 레이아웃을 흔들거나 조작을 막는 animation은 사용하지 않는다.
- 공통 패턴은 둘 이상의 화면에서 역할과 상태가 실제로 같을 때만 공통 컴포넌트나 variant로 올린다. 화면별 역할 차이는 억지로 하나의 card 구조에 맞추지 않는다.
- Next.js 파일을 수정하기 전에 `node_modules/next/dist/docs/`의 현재 App Router, Server/Client Component, form action 관련 문서를 확인한다.

## 문서 위치 판단

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않는다. 이번 task에서 만드는 문서는 Hyper-Waterfall 내부 작업 산출물뿐이며 기존 위치 규칙을 따른다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_174.md`, `task_174_impl.md` | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/plans/` | 공식 문서 루트 | 구현 전 범위·단계 승인을 위한 내부 계획이다. |
| `mydocs/working/task_174_stage{N}.md` | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/working/` | 공식 문서 루트 | 단계별 변경과 검증 근거를 기록한다. |
| `mydocs/report/task_174_report.md` | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/report/` | 공식 문서 루트 | 승인된 전체 결과와 PR 근거를 기록한다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | 해당 없음 | 해당 없음 | UI 계약은 코드와 테스트로 유지하며 공식 문서 변경이 필요하지 않다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_174.md`
- `mydocs/plans/task_174_impl.md`
- `mydocs/working/task_174_stage1.md` ~ `mydocs/working/task_174_stage5.md`
- `mydocs/report/task_174_report.md`
- 화면별 관찰 가능한 UI 계약을 보강하는 데 필요한 테스트 파일

수정 후보:

- `src/app/page.tsx`
- `src/app/new-room-form.tsx`
- `src/app/resource-launcher.tsx`
- `src/app/r/[roomCode]/_room/**`
- `src/app/r/[roomCode]/_matrix/**`
- `src/app/r/[roomCode]/_matches/**`
- `src/app/r/[roomCode]/_controls/**`
- `src/app/r/[roomCode]/m/[matchIndex]/**`
- `src/app/e/[eventCode]/page.tsx`
- `src/app/event-console.tsx`
- `src/app/c/[competitionCode]/page.tsx`
- `src/app/competition-console.tsx`
- 필요한 범위의 `src/components/ttscore/**`, `src/components/ui/**`, `src/app/globals.css`
- 기존 room·match·event·competition UI 계약 테스트

이번 task 산출물:

- `mydocs/plans/task_174.md`
- `mydocs/plans/task_174_impl.md`
- `mydocs/working/task_174_stage{N}.md`
- `mydocs/report/task_174_report.md`

예상 변경 파일은 Stage 1의 route별 계약 감사에서 실제 사용처와 회귀 범위를 확인해 좁힌다. 공통 exported symbol을 수정할 때는 모든 소비 위치를 확인한다.

## 잠정 단계

- **Stage 1 — 화면별 UI 계약 감사와 구현 사양 확정**
  - `/`, `/r/[roomCode]`, `/r/[roomCode]/matches`, `/r/[roomCode]/m/[matchIndex]`, `/e/[eventCode]`, `/c/[competitionCode]`별 현재 구조와 상태를 감사한다.
  - 각 화면에서 변경할 컴포넌트, 유지할 동작 계약, 구현할 반응형 구조, primary action, 상태 feedback, overflow, touch, 접근성 사양을 구현계획서에 화면별로 고정한다.
  - 관련 기존 테스트와 대표 로컬 시나리오를 연결해 동작 보존 경계를 고정한다.
- **Stage 2 — 홈·경기방 현황·경기 목록 정돈**
  - **홈 `/` 구현**: TTScore 소개, 경기방 만들기 form, 이벤트·대회 진입의 정보 우선순위를 다시 구성하고 경기방 만들기를 유일한 primary action으로 정돈한다. 모바일에서 label·input·pending/error·버튼 순서와 폭을 고정한다.
  - **경기방 공통 shell/header 구현**: `/r/[roomCode]` 하위 화면의 방 이름, 접근 권한, 실시간 상태, 공유, 설정, 화면 navigation을 동일한 chrome으로 정돈하고 좁은 화면에서 제목과 조작이 충돌하지 않게 재배치한다.
  - **경기방 현황 `/r/[roomCode]` 구현**: 선수·순위 전환, 요약, matrix의 읽기 순서와 상태 표현을 정돈한다. 긴 선수명과 많은 참가자는 문서가 아니라 matrix 내부에서만 안전하게 overflow를 처리한다.
  - **경기 목록 `/r/[roomCode]/matches` 구현**: 경기 번호·선수·진행 상태·세트 결과·입력 동작의 열 우선순위를 정리하고, 모바일에서도 다음에 입력할 경기와 완료·진행·대기 상태가 문구로 구분되게 구현한다.
  - 홈 진입, 긴 이름, 많은 참가자, 완료·진행·대기 상태와 문서 overflow를 화면별로 검증한다.
- **Stage 3 — 운영 control·점수 입력 정돈**
  - **경기방 운영 설정 구현**: `/r/[roomCode]`의 참가자 관리, 경기 방식, 상세 점수, 핸디, 대진, 셔플, 경기 시작·완료 control을 section·field·helper·action 계층으로 재구성한다. 현재 phase에 따른 disabled·destructive·pending 상태를 의미와 시각으로 함께 표현한다.
  - **상세 점수 입력 `/r/[roomCode]/m/[matchIndex]` 구현**: 선수명, 현재 세트, 점수 조작, 서브·좌우 교체, 저장·다음 세트 동작의 우선순위를 정돈하고 휴대전화 portrait·landscape·fullscreen에서 44px 이상 조작 영역과 safe-area를 보장한다.
  - **승자 선택 입력 `/r/[roomCode]/m/[matchIndex]` 구현**: 세트별 승자 target과 현재 결과, 저장·다음 세트, read-only 상태를 상세 점수 입력과 같은 어휘·feedback 규칙으로 구현한다.
  - 두 입력 방식의 pending, stale/error 회복, read-only, 저장 후 이동·실시간 반영 계약을 각각 검증한다.
- **Stage 4 — 이벤트·대회 콘솔 정돈**
  - **이벤트 콘솔 `/e/[eventCode]` 구현**: 이벤트 제목과 edit/view access, 이름 편집, 연결된 대회 목록, 대회 생성 동작을 intro·section·status·action 계층으로 정돈한다. 모바일에서 편집 form과 연결 항목이 문서 폭을 넘지 않게 구현한다.
  - **대회 콘솔 `/c/[competitionCode]` 구현**: 대회 제목과 edit/view access, DSL·참가자·실행 설정, 저장, runtime 결과 영역을 작업 순서대로 재구성한다. 긴 DSL·참가자 목록은 해당 편집 영역 안에서만 overflow를 처리한다.
  - 두 콘솔의 pending, stale revision, validation/error, read-only와 저장·연결 계약을 같은 상태 feedback 규칙으로 구현하고 검증한다.
- **Stage 5 — 전체 화면 통합 UI 검증**
  - **홈·경기방 shell·현황·경기 목록**을 지정 viewport·테마·키보드·200% 확대·reduced-motion 조건에서 확인하고 page-level overflow와 action hierarchy를 최소 보정한다.
  - **운영 설정·상세 점수·승자 선택 입력**을 portrait·landscape·fullscreen 조건에서 확인하고 touch target, safe-area, pending·read-only 표현을 최소 보정한다.
  - **이벤트·대회 콘솔**을 edit/view·pending·stale/error와 긴 편집 데이터 조건에서 확인하고 form 폭·상태 회복 경로를 최소 보정한다.
  - `/create`는 공통 UI 변경에 따른 Task #120 레이아웃과 경기방 생성 진입 회귀만 확인한다.
  - 전체 자동 검증과 로컬 사용자 시나리오를 완료한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 현재 Next.js 로컬 문서와 route별 컴포넌트·테스트 계약 확인
  - 관련 exported symbol 소비 위치와 대표 fixture 확인
  - `pnpm lint`
  - `git diff --check`
- Stage 2
  - 홈 진입, `/create` 이동, 경기방 현황·경기 목록 관련 테스트
  - 320px·375px·768px·1024px·1280px에서 긴 이름·많은 참가자·완료/진행/대기 상태 확인
  - `pnpm lint`
  - `git diff --check`
- Stage 3
  - 상세 점수 입력과 승자 선택 입력 각각의 저장 smoke test
  - 운영 control의 pending·disabled·destructive·read-only 상태 확인
  - 관련 room·match 테스트, `pnpm lint`, `git diff --check`
- Stage 4
  - 이벤트·대회 콘솔의 edit/view access, pending, stale revision/error와 저장 회복 경로 확인
  - 관련 event·competition 테스트, `pnpm lint`, `git diff --check`
- Stage 5
  - `pnpm test`
  - `pnpm lint`
  - `pnpm build`
  - `git diff --check`

### 통합 검증

- `/`, `/r/[roomCode]`, `/r/[roomCode]/matches`, `/r/[roomCode]/m/[matchIndex]`, `/e/[eventCode]`, `/c/[competitionCode]`의 핵심 동작을 대표 fixture 또는 로컬 시나리오로 확인한다.
- 320px·375px·768px·1024px·1280px와 휴대전화 landscape에서 문서 가로 overflow, 조작부 겹침, sticky/fixed 영역 가림이 없는지 확인한다.
- light·dark와 기존 추가 테마, keyboard, 200% 확대, reduced-motion에서 대비·focus·읽기 순서·조작 가능성을 확인한다.
- `/create`는 공통 구성요소 변경에 따른 Task #120 UI·생성 진입 회귀만 확인한다.
- Task #174의 개발·운영 검증 서버는 계산 포트 `10174`에서 `pnpm dev -p 10174` 또는 `pnpm start -p 10174`로 실행하며, 검증 후 종료 결과를 기록한다. 포트가 점유 중이면 다른 포트로 전환하지 않는다.
- 기존 경기 생성, 경기 시작·완료, 점수 입력 저장, 공유 링크, 실시간 상태, 이벤트·대회 저장 계약이 회귀하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **넓은 화면 범위**: 공통 스타일을 일괄 덮지 않고 화면 역할별 stage에서 실제 상태와 viewport를 검증한다.
- **공통 컴포넌트 회귀**: exported symbol 수정 전 모든 사용처를 확인하고 `/create`를 포함한 기존 소비 화면을 함께 검증한다.
- **데이터 밀도 손실**: 모바일에서 모든 표를 card로 바꾸지 않고 비교가 중요한 표·매트릭스는 semantic structure와 제한적 내부 scroll을 유지한다.
- **장식 위주의 재작업**: 기존 토큰·서체·공통 chrome을 기준으로 하고 새 팔레트·의존성·과도한 그림자·pill·animation을 도입하지 않는다.
- **실시간·외부 상태 재현 한계**: 기존 fixture와 UI 계약 테스트를 우선 사용하고 로컬에서 재현하지 못한 네트워크 상태는 성공으로 기록하지 않는다.
- **대형 콘솔 변경 위험**: 상태·동작 로직은 유지하고 UI section 단위로 변경하며 관련 form·revision·realtime 테스트를 단계별로 실행한다.

## 승인 요청 사항

- 이전 로컬 Task #174 이력을 폐기하고 `origin/main`에서 다시 시작한 기준
- Task #120의 `/create`를 시각·상호작용 기준으로 삼되 `/create` 자체는 재개편하지 않는 범위
- 기존 TTScore token·Pretendard·공통 chrome을 유지하고 접근성·touch·반응형·상태 feedback을 우선하는 설계 방향
- 홈 → 경기방 현황·목록 → 운영·점수 → 이벤트·대회 콘솔 → 통합 검증의 5단계 구성
- 제품 공식 문서와 도메인·Server Action·Realtime 의미를 변경하지 않는 제외 범위

승인되면 `task_174_impl.md`에서 route별 산출물, 대표 fixture, 검증 명령, 단계별 커밋 메시지를 구체화한다.
