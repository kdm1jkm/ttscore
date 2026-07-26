# Task #174 수행계획서 — 경기방 설정 외 나머지 화면의 UIUX 일괄 정돈

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)

## 목적

Task #120에서 확립한 모바일 우선 레이아웃, 명확한 정보 계층, 기존 semantic token과 공통 UI 구성 규칙 안에서 홈, 경기방 현황·경기 목록, 세부 점수 입력을 필요한 깊이만큼 정돈한다.

홈에서는 일반 사용자의 경기방 만들기 흐름을 우선하고 행사·대회 생성은 고급 운영 메뉴로 감춘다. 경기방 설정은 중복 안내만 줄이고, 현황·경기는 기존 의도를 존중하는 가벼운 시각 보정으로 제한한다. 가장 시급한 세부 점수 화면은 입력과 점수판의 서로 다른 사용 목적이 레이아웃 자체로 드러나도록 집중 재설계한다. 경기 생성, 점수 저장, 실시간 동기화와 공유 계약은 유지한다.

## 배경

Task #120은 `/create` 화면에서 기존 TTScore 토큰과 `Shell`, `Panel`, `SectionHeading`, form control을 조합해 모바일 단일 흐름, 제한적인 데이터 영역 가로 스크롤, 명확한 실행 동작, 접근 가능한 입력 상태를 정리했다. Issue #174는 이 기준이 적용되지 않았거나 화면별 차이가 남은 주요 경로를 한 작업으로 점검하고 정돈하는 후속 작업이다.

작업지시자의 요청에 따라 이전 로컬 `local/task174` 이력은 폐기했다. 새 브랜치는 `git fetch origin` 직후의 `origin/main` 커밋 `5bf99d8892e646085a0f87a8d58ba117576f386f`에서 다시 생성했으며, 이전 로컬 Task #174 산출물을 작업 기준으로 사용하지 않는다.

UI UX Pro Max 재검색은 고급 기능의 progressive disclosure, fixed 요소 간 겹침 방지, 44px 이상 touch target, breakpoint별 실제 검증을 우선 권고했다. 이를 홈 고급 운영 메뉴와 세부입력 제어 배치에 적용한다. 함께 제안된 새 팔레트·서체·과장된 대형 타이포그래피·단계별 설명 증가는 기존 브랜드와 작업지시자의 간결성 요구에 맞지 않아 채택하지 않는다.

## 범위

### 포함

- 홈 화면: `src/app/page.tsx`, `src/app/new-room-form.tsx`, `src/app/resource-launcher.tsx`
- 홈의 경기방 만들기를 기본 흐름으로 유지하고 행사·대회 생성은 필요한 사용자만 진입하는 고급 운영 메뉴로 이동
- 홈의 행사·대회 진입 문구를 사용자 관점으로 다듬고 현재 개발 중임을 짧게 표시
- `/create` 설정 화면의 중복된 방 번호·공유 링크 안내를 하나의 간결한 메시지로 정리
- 경기방 공통 shell과 header는 현황·경기 경량 정돈에 필요한 범위에서만 조정: `src/app/r/[roomCode]/_room/**`
- 경기방 현황표·요약·순위와 경기 목록: `src/app/r/[roomCode]/_matrix/**`, `src/app/r/[roomCode]/_matches/**`
- 상세 점수 입력과 점수판의 집중 재설계: `src/app/r/[roomCode]/m/[matchIndex]/**`
- 승자 선택 입력은 공통 요소 변경에 따른 정합성과 회귀만 확인
- 필요한 범위의 `src/components/ttscore/**`, 기존 `src/components/ui/**`, `src/app/globals.css` 공통 UI 표현
- 320px·375px·768px·1024px·1280px viewport와 휴대전화 landscape, 200% 확대, 긴 이름·많은 참가자·긴 경기명 상태
- light·dark와 기존 추가 테마, keyboard, focus-visible, reduced-motion, accessible name·label·aria-live·alert·disabled·read-only 상태
- 관찰 가능한 UI·동작 계약을 보존하거나 보강하는 관련 테스트

### 제외

- `/create` 경기방 설정 화면의 레이아웃·control 재개편. 중복 안내 문구 정리 외에는 변경하지 않는다.
- 생성된 경기방의 참가자·경기 방식·핸디·대진·시작·완료 설정 재개편
- 이벤트·대회 콘솔 내부 UI와 업무 흐름. 홈의 고급 진입과 개발 중 문구만 변경한다.
- 대진 생성 알고리즘, 점수 계산, Server Action 의미, 저장 모델, Realtime protocol 변경
- 새 제품 기능, 새 라우트, 새 데이터 모델, 새 외부 UI 라이브러리 도입
- 전역 브랜드·색상·폰트 체계의 대규모 교체
- UI 정돈과 직접 관련 없는 도메인 로직·데이터 접근 구조 리팩터링

## 설계 방향

- 주 사용자는 홈에서 경기방을 만들고 경기 현장에서 현황을 보거나 점수를 입력하는 진행자·참가자로 둔다. 행사·대회 생성은 일반 흐름이 아니라 목적을 알고 찾아가는 고급 운영 기능으로 취급한다.
- 기존 TTScore semantic token, Pretendard, `Shell`, `Panel`, `PanelBody`, `SectionHeading`, `Notice`, 기존 form control을 우선 재사용한다. raw 색상이나 화면별 임의 shadow·radius·spacing을 늘리지 않는다.
- 홈의 고급 운영 기능은 progressive disclosure를 사용해 기본 경기방 만들기 흐름에서 시각적으로 물러나게 한다. 내부 문구는 `운영 단위`, `독립 생성`, `연결 불변`, `자식 대회` 같은 구현 중심 표현을 사용자 행동 중심의 짧은 문장으로 바꾼다.
- 설정 화면은 새 설명을 추가하지 않는다. 방 번호와 공유 링크 생성 시점을 반복하는 두 안내 중 필요한 정보만 한 번 남긴다.
- 현황과 경기 목록은 기존 표·matrix 구조, 정보 밀도, 사용 순서를 유지한다. spacing, 정렬, surface, 상태 대비처럼 가벼운 시각 보정만 수행하고 새로운 카드 구조나 설명 영역을 만들지 않는다.
- 세부 점수 화면은 입력과 점수판을 서로 다른 작업 면으로 설계한다. 입력 화면은 숫자 입력 칸을 현재보다 작고 조밀하게 만들되 touch target은 유지하고, 점수 조작·세트 이동·화면 전환 버튼을 목적에 따라 명확한 위치에 배치한다. 점수판은 편집 control이 중심이 되지 않는 실제 탁구 점수판형 선수·점수·서브·세트 레이아웃으로 구성한다. 화면에는 `read/write` 같은 내부 개념을 노출하지 않는다.
- 탁구 점수판처럼 선수명·현재 점수·세트·서브가 빠르게 스캔되는 구조를 세부입력의 고유한 시각 방향으로 삼는다. 코트의 기준선을 연상시키는 얇은 구분선은 정보 구조를 설명할 때만 제한적으로 사용하고, gradient·과도한 badge·pill·장식 animation은 추가하지 않는다.
- 모바일은 핵심 콘텐츠와 실행 동작을 먼저 배치하는 단일 흐름에서 시작한다. 구조상 넓은 표·매트릭스만 자체 scroll container를 사용하며 문서 전체 overflow를 숨겨 문제를 덮지 않는다.
- 화면당 핵심 primary action 하나를 중심으로 두고 secondary·destructive·disabled·read-only를 시각과 의미로 함께 구분한다. 주요 조작은 44×44px 이상, 인접 target은 8px 이상 간격을 확보한다.
- 필요한 상태와 오류는 색상에만 의존하지 않고 적절한 semantics로 전달하되, UX 개선을 이유로 상시 설명문·도움말·badge를 늘리지 않는다. 기존 문구는 짧고 사용자 행동 중심으로 다듬고 새 문구는 회복 행동이나 필수 상태 전달에만 추가한다.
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
- `src/app/r/[roomCode]/m/[matchIndex]/**`
- `src/app/create/page.tsx`
- 필요한 경우 중복 안내 제거에 한해 `src/app/create/create-room-setup.tsx`
- 필요한 범위의 `src/components/ttscore/**`, `src/components/ui/**`, `src/app/globals.css`
- 기존 home·create·room·match UI 계약 테스트

이번 task 산출물:

- `mydocs/plans/task_174.md`
- `mydocs/plans/task_174_impl.md`
- `mydocs/working/task_174_stage{N}.md`
- `mydocs/report/task_174_report.md`

예상 변경 파일은 Stage 1의 route별 계약 감사에서 실제 사용처와 회귀 범위를 확인해 좁힌다. 공통 exported symbol을 수정할 때는 모든 소비 위치를 확인한다.

## 잠정 단계

- **Stage 1 — 대상 화면 UX 감사와 구현 사양 확정**
  - `/`, `/create`, `/r/[roomCode]`, `/r/[roomCode]/matches`, `/r/[roomCode]/m/[matchIndex]`의 현재 구조와 상태를 감사한다.
  - 홈 고급 운영 메뉴의 disclosure 방식, 설정 중복 문구의 단일 기준, 현황·경기 경량 보정 범위, 세부입력과 점수판의 화면별 control 배치·반응형 사양을 구현계획서에 고정한다.
  - 행사·대회 콘솔이 변경 범위에 들어오지 않는지 파일·테스트 경계를 고정한다.
  - 관련 기존 테스트와 대표 로컬 시나리오를 연결해 동작 보존 경계를 고정한다.
- **Stage 2 — 홈 고급 운영 메뉴와 설정 문구 정돈**
  - **홈 `/` 구현**: 경기방 만들기를 기본 흐름으로 유지하고 행사·대회 생성은 접힌 고급 운영 메뉴로 이동한다. 고급 메뉴를 연 사용자에게만 입력을 보여 주며, 개발 중 상태를 짧게 표시한다.
  - **홈 문구 구현**: 개발 내부 용어를 제거하고 행사·대회를 만들려는 사용자가 이해할 수 있는 짧은 명칭과 동작 문구로 교체한다. 추가 설명문으로 기능을 정당화하지 않는다.
  - **설정 `/create` 구현**: 상단과 제출부에 중복된 방 번호·공유 링크 안내를 하나로 합치고 나머지 설정 UI·동작은 유지한다.
  - 기본 상태에서 고급 운영 입력이 노출되지 않는지, keyboard로 열고 닫을 수 있는지, 설정 문구가 한 번만 전달되는지 검증한다.
- **Stage 3 — 현황·경기 화면 경량 정돈**
  - **경기방 현황 `/r/[roomCode]` 구현**: 기존 선수·순위 전환, 요약, matrix 구조와 의도를 유지하면서 spacing, 정렬, surface, 상태 대비와 긴 이름 overflow를 가볍게 다듬는다.
  - **경기 목록 `/r/[roomCode]/matches` 구현**: 기존 표 구조와 정보 순서를 유지하면서 경기 번호·선수·상태·세트 결과·입력 동작의 정렬과 모바일 가독성을 가볍게 다듬는다.
  - 공통 shell/header는 두 화면의 시각 정합성에 필요한 최소 범위만 수정한다. 새 안내 영역이나 대규모 navigation 재구성은 하지 않는다.
  - 긴 이름, 많은 참가자, 완료·진행·대기 상태에서 원래 동작과 정보 밀도가 유지되는지 검증한다.
- **Stage 4 — 세부 점수 입력·점수판 집중 재설계**
  - **점수 입력 화면 구현**: 숫자 입력 칸의 시각 크기와 밀도를 줄이고 선수명·세트·점수 조작·서브·좌우 교체·다음 세트·점수판 전환의 배치를 각 동작의 목적에 맞게 재구성한다. 데스크톱과 낮은 landscape 높이에서 control이 겹치지 않게 한다.
  - **점수판 화면 구현**: 편집 도구 중심 구성을 제거하고 실제 탁구 점수판처럼 양 선수, 큰 현재 점수, 세트 스코어, 서브 상태가 한눈에 읽히는 전용 레이아웃으로 재구성한다. 입력 화면으로 돌아가는 동작은 명확하되 점수판의 시각 중심을 방해하지 않게 배치한다.
  - 입력과 점수판의 차이는 레이아웃과 control 밀도로 전달하고 `읽기`, `쓰기`, `모드` 같은 내부 설명은 화면에 추가하지 않는다.
  - 승자 선택 입력은 공통 상단·세트 요소 변경에 따른 회귀만 보정한다.
  - portrait·landscape·desktop·fullscreen에서 겹침, safe-area, touch target, 입력 저장·화면 전환·실시간 반영을 검증한다.
- **Stage 5 — 전체 화면 통합 UI 검증**
  - **홈·설정·현황·경기**를 지정 viewport·테마·키보드·200% 확대·reduced-motion 조건에서 확인하고 승인 범위를 넘지 않는 최소 보정만 수행한다.
  - **세부 점수 입력·점수판**을 portrait·landscape·desktop·fullscreen 조건에서 확인하고 control 겹침, touch target, safe-area와 점수 가독성을 보정한다.
  - 행사·대회 콘솔 소스가 변경되지 않았는지 확인하고 홈의 고급 진입·개발 중 문구만 smoke test한다.
  - 화면마다 불필요한 설명문·badge·장식이 추가되지 않았는지 별도 검토한다.
  - 전체 자동 검증과 로컬 사용자 시나리오를 완료한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 현재 Next.js 로컬 문서와 route별 컴포넌트·테스트 계약 확인
  - 관련 exported symbol 소비 위치와 대표 fixture 확인
  - `pnpm lint`
  - `git diff --check`
- Stage 2
  - 홈 기본·고급 운영 메뉴, 행사·대회 개발 중 문구, `/create` 중복 안내 제거 관련 테스트
  - 320px·375px·768px·1024px·1280px에서 홈 disclosure와 설정 문구 확인
  - `pnpm lint`
  - `git diff --check`
- Stage 3
  - 경기방 현황·경기 목록 관련 room UI 테스트
  - 긴 이름·많은 참가자·완료/진행/대기 상태와 표 내부 overflow 확인
  - `pnpm lint`, `git diff --check`
- Stage 4
  - 상세 점수 입력 저장, 점수판 전환·복귀, fullscreen, 승자 선택 입력 회귀 smoke test
  - portrait·landscape·desktop에서 숫자 입력 밀도, control 겹침, 점수판 가독성 확인
  - 관련 match 테스트, `pnpm lint`, `git diff --check`
- Stage 5
  - `pnpm test`
  - `pnpm lint`
  - `pnpm build`
  - `git diff --check`

### 통합 검증

- `/`, `/create`, `/r/[roomCode]`, `/r/[roomCode]/matches`, `/r/[roomCode]/m/[matchIndex]`의 핵심 동작을 대표 fixture 또는 로컬 시나리오로 확인한다.
- 320px·375px·768px·1024px·1280px와 휴대전화 landscape에서 문서 가로 overflow, 조작부 겹침, sticky/fixed 영역 가림이 없는지 확인한다.
- light·dark와 기존 추가 테마, keyboard, 200% 확대, reduced-motion에서 대비·focus·읽기 순서·조작 가능성을 확인한다.
- `/create`는 중복 안내 정리 외 Task #120 UI·설정·생성 동작이 유지되는지 확인한다.
- `/e/[eventCode]`, `/c/[competitionCode]`는 콘솔 소스 무변경을 확인하고 홈에서 고급 메뉴를 통한 진입·개발 중 상태만 확인한다.
- Task #174의 개발·운영 검증 서버는 계산 포트 `10174`에서 `pnpm dev -p 10174` 또는 `pnpm start -p 10174`로 실행하며, 검증 후 종료 결과를 기록한다. 포트가 점유 중이면 다른 포트로 전환하지 않는다.
- 기존 경기 생성, 경기 시작·완료, 점수 입력 저장, 공유 링크와 실시간 상태 계약이 회귀하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **세부입력 재배치 회귀**: 입력·점수판 공통 요소를 기계적으로 공유하지 않고 각 화면의 목적에 맞는 배치를 유지하며 저장·전환·fullscreen을 직접 검증한다.
- **공통 컴포넌트 회귀**: exported symbol 수정 전 모든 사용처를 확인하고 `/create`를 포함한 기존 소비 화면을 함께 검증한다.
- **데이터 밀도 손실**: 모바일에서 모든 표를 card로 바꾸지 않고 비교가 중요한 표·매트릭스는 semantic structure와 제한적 내부 scroll을 유지한다.
- **장식 위주의 재작업**: 기존 토큰·서체·공통 chrome을 기준으로 하고 새 팔레트·의존성·과도한 그림자·pill·animation을 도입하지 않는다.
- **설명문 과잉**: 새 설명으로 UX를 보완하지 않고 구조·배치·짧은 동작 문구를 우선하며, Stage 5에서 추가 문구를 별도 검토한다.
- **행사·대회 범위 누출**: 홈 진입 컴포넌트 외 event·competition 콘솔 파일을 수정하지 않고 diff로 확인한다.

## 승인 요청 사항

- 이전 로컬 Task #174 이력을 폐기하고 `origin/main`에서 다시 시작한 기준
- 홈의 행사·대회 생성을 고급 운영 메뉴로 숨기고 개발 중 상태와 사용자 관점 문구만 보강하는 범위
- `/create`는 중복 안내 문구만 정리하고 설정 UI는 유지하는 범위
- 현황·경기는 기존 의도를 존중하는 경량 시각 정돈으로 제한하는 범위
- 세부 점수 입력은 control 배치와 입력 밀도를 재설계하고 점수판은 실제 점수판형 레이아웃으로 집중 구현하는 방향
- 행사·대회 콘솔은 변경하지 않고 불필요한 설명문을 추가하지 않는 제외 범위
- 감사 → 홈·설정 → 현황·경기 → 세부입력·점수판 → 통합 검증의 5단계 구성
- 제품 공식 문서와 도메인·Server Action·Realtime 의미를 변경하지 않는 제외 범위

승인되면 `task_174_impl.md`에서 route별 산출물, 대표 fixture, 검증 명령, 단계별 커밋 메시지를 구체화한다.
