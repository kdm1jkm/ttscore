# Task #176 수행계획서 — 모바일 현황 테이블의 복귀 후 너비 불일치 수정

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)

## 목적

모바일 경기방에서 현황 화면을 직접 열거나 새로고침했을 때와 세부 입력 화면에서 돌아왔을 때 현황 테이블의 너비와 좌우 여백이 달라지는 결함을 수정한다.

대표 모바일 portrait·landscape 화면에서 진입 경로와 관계없이 경기방 바깥 여백은 유지하고, 넓은 현황표만 자체 가로 스크롤 영역 안에서 동작하도록 너비 책임을 일관화한다. 테이블 데이터, 경기 기능, 데스크톱 시각 디자인은 변경하지 않는다.

## 배경

현재 경기방 바깥 너비와 모바일 좌우 여백은 `RoomPageView`의 `Shell`이 담당한다. 현황표인 `RoundRobinMatrix`는 상위 grid·panel 안에서 `min-w-0` 계약을 거쳐 `w-0 min-w-full max-w-full overflow-x-auto`인 자체 스크롤 컨테이너를 사용하고, 내부 table은 참가자 수에 따라 CSS 변수 기반 최소 너비를 가진다.

세부 점수 입력 화면은 viewport 전체를 덮는 `fixed inset-0` 레이아웃이며 돌아가기 동작은 우선 `window.history.back()`을 사용한다. 따라서 직접 진입·새로고침과 세부 입력 복귀 사이에서 `Shell` → panel → tab content → matrix scroll container의 계산 너비, 문서 가로 overflow, 브라우저 복원 상태를 비교해야 원인을 확정할 수 있다.

사용자가 지정한 `ui-styling` 기준 중 모바일 우선 반응형, 일관된 spacing, 제한된 내부 overflow, 200% 확대와 keyboard 접근성 원칙을 적용한다. 새 시각 체계나 컴포넌트 라이브러리는 도입하지 않는다.

## 범위

### 포함

- 모바일에서 현황 직접 진입, 세부 입력 진입 후 돌아가기, 새로고침 경로의 레이아웃 상태 비교
- 경기방 `Shell`, panel, 현황 tab content, matrix scroll container의 계산 너비·최소 너비·최대 너비·좌우 여백 책임 확인
- 세부 입력의 fixed viewport와 history 복귀가 현황 레이아웃 또는 문서 scroll 상태에 미치는 영향 확인
- 원인이 확인된 레이어의 최소 Tailwind class 또는 복귀 처리 수정
- 현황표 내부 가로 스크롤과 sticky 선수 열, 기존 table semantics 유지
- 320px·375px·390px portrait, 620px/621px 경계, 대표 휴대전화 landscape, 768px에서 직접 진입·복귀·새로고침 회귀 검증
- 관련 컴포넌트 테스트와 수동 브라우저 검증

### 제외

- 데스크톱 현황 테이블 주변 여백의 시각 디자인 개선
- 현황표를 카드 목록 등 다른 정보 구조로 재설계
- 테이블 데이터 구조, 정렬, 순위, 점수 입력·저장, Realtime 계약 변경
- 경기방 header, 경기 목록, 세부 입력 화면의 일반 UI 재설계
- 전역 `body` overflow 차단으로 증상을 숨기는 변경
- 새 UI 의존성, 새 breakpoint, 새 디자인 토큰 도입

## 설계 방향

- 먼저 동일한 방·참가자 데이터와 viewport에서 직접 진입, 세부 입력 복귀, 새로고침 후 `Shell`, panel body, tab content, matrix wrapper, table의 bounding box와 문서 scroll width를 비교해 최초로 달라지는 레이어를 찾는다.
- 모바일 좌우 여백의 단일 책임은 경기방 `Shell`에 둔다. 하위 panel과 tab content는 부모의 content box를 넘기지 않고, 넓은 matrix table만 자신이 소유한 `overflow-x-auto` 영역에서 스크롤한다.
- base class를 모바일 계약으로 두고 필요한 큰 화면 보정만 breakpoint에 둔다. 620px/621px 기존 경계 양쪽을 확인하며 경로별 class 분기나 임의 viewport 보정값은 추가하지 않는다.
- `min-w-0`, `w-full`/`max-w-full`, grid 자식의 intrinsic minimum, table의 CSS 변수 최소 너비가 어느 레이어에 필요한지 실제 계산값을 근거로 최소 변경한다. 문서 전체 overflow를 숨기거나 table의 내용 너비를 강제로 축소하지 않는다.
- `history.back()`은 사용자의 이전 화면 복귀 의미를 유지한다. 브라우저 복원 상태가 원인인 경우에도 불필요하게 모든 복귀를 `router.push()`로 바꾸지 않고, 레이아웃 또는 스크롤 상태의 생명주기를 직접 수정한다.
- semantic `table`, sticky 선수 열, keyboard focus, 최소 44px 입력 target, 200% 확대 사용성을 보존한다. 시각 변경은 기존 semantic token과 spacing scale 안에서 처리한다.
- Next.js 파일을 수정하기 전에 `node_modules/next/dist/docs/`에서 현재 Next.js 16.2.10의 App Router navigation 및 Client Component 관련 문서를 확인한다.

## 문서 위치 판단

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않는다. 이번 task의 문서는 결함 수정의 승인·단계·검증 근거를 남기는 Hyper-Waterfall 내부 작업 산출물뿐이다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_176.md`, `task_176_impl.md` | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/plans/` | 공식 문서 루트 | 구현 전 범위와 레이아웃 계약을 승인받기 위한 내부 계획이다. |
| `mydocs/working/task_176_stage{N}.md` | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/working/` | 공식 문서 루트 | 단계별 원인, 변경, 검증 근거를 기록한다. |
| `mydocs/report/task_176_report.md` | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/report/` | 공식 문서 루트 | 최종 수용 기준과 PR 근거를 기록한다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | 해당 없음 | 해당 없음 | 사용자 기능·공식 계약을 바꾸지 않는 국소 UI 결함 수정이다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_176.md`
- `mydocs/plans/task_176_impl.md`
- `mydocs/working/task_176_stage1.md` ~ `mydocs/working/task_176_stage3.md`
- `mydocs/report/task_176_report.md`
- 필요 시 경로별 모바일 너비 계약을 검증하는 `tests/ui/` 테스트 파일

수정 후보:

- `src/app/r/[roomCode]/_room/room-page.tsx`
- `src/app/r/[roomCode]/_room/room-client.tsx`
- `src/app/r/[roomCode]/_room/room-view-sections.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- 복귀 경로가 원인으로 확인될 때만 `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- 복귀 경로가 원인으로 확인될 때만 `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- 관련 기존 `tests/ui/` 테스트

이번 task 산출물:

- `mydocs/plans/task_176.md`
- `mydocs/plans/task_176_impl.md`
- `mydocs/working/task_176_stage{N}.md`
- `mydocs/report/task_176_report.md`

실제 소스 변경 파일은 Stage 1에서 최초로 너비 계약이 달라지는 레이어와 복귀 상태 원인을 확인한 뒤 좁힌다.

## 잠정 단계

- **Stage 1 — 경로별 재현과 너비 계약 확정**
  - 동일 fixture와 viewport에서 현황 직접 진입, 세부 입력 복귀, 새로고침을 재현한다.
  - `Shell`부터 matrix table까지 bounding box, computed width/min-width/max-width, 문서와 내부 컨테이너 scroll width를 비교한다.
  - portrait·landscape와 620px/621px 경계에서 최초 차이 레이어와 브라우저 복원 상태를 확인한다.
  - 현재 Next.js 로컬 문서와 기존 테스트 계약을 읽고 구현계획서에 최소 수정 파일·검증 시나리오를 고정한다.
- **Stage 2 — 최소 수정과 표적 회귀 방어**
  - 승인된 원인에 따라 바깥 gutter와 내부 table overflow의 소유권을 일관화한다.
  - 직접 진입·복귀·새로고침에서 같은 layout box를 갖는 관찰 가능한 계약을 테스트로 보강한다.
  - table semantics, sticky 열, 내부 가로 스크롤, 점수 입력 복귀 의미가 유지되는지 표적 검증한다.
- **Stage 3 — 모바일 통합 검증과 최소 보정**
  - 대표 모바일 portrait·landscape, 620px/621px, 768px, 200% 확대에서 세 경로를 비교한다.
  - 내용 잘림, 문서 가로 스크롤, 바깥 여백 소실, 내부 table 스크롤 회귀가 없는지 확인한다.
  - 전체 lint·test·build와 production 서버 검증을 수행하고 서버 종료 결과를 기록한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 현재 Next.js App Router navigation·Client Component 로컬 문서 확인
  - 직접 진입 → 세부 입력 → 돌아가기 → 새로고침 시나리오의 요소별 geometry 및 scroll width 비교
  - 320px·375px·390px portrait, 대표 landscape, 620px/621px, 768px 확인
  - 관련 기존 UI·room·match 테스트 확인
  - `git diff --check`
- Stage 2
  - 경로별 모바일 너비 계약을 방어하는 관련 컴포넌트 테스트
  - matrix 자체 가로 스크롤, sticky 선수 열, keyboard focus와 돌아가기 동작 확인
  - `pnpm lint`
  - 관련 표적 `pnpm test` 범위
  - `git diff --check`
- Stage 3
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `pnpm start -p 10176` 또는 `pnpm local:final -- 176`으로 production 흐름 검증 후 앱과 로컬 Supabase 종료 확인
  - `git diff --check`

### 통합 검증

- 모바일에서 직접 현황 진입, 세부 입력 복귀, 새로고침 후 경기방 바깥 좌우 여백과 matrix wrapper 너비가 같다.
- 320px·375px·390px portrait, 대표 landscape, 620px/621px, 768px에서 문서 전체 가로 스크롤이나 내용 잘림이 없다.
- 참가자가 많아 table 최소 너비가 viewport를 넘을 때 matrix 내부 가로 스크롤은 유지되고 바깥 gutter는 사라지지 않는다.
- 세부 입력의 점수 저장·돌아가기 의미와 현황표의 sticky 선수 열·접근 가능한 table 구조가 유지된다.
- Task #176의 개발·운영 검증 서버는 계산 포트 `10176`을 사용하며, 점유 중이면 임의의 다른 포트로 바꾸지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **브라우저 복원 상태 오판**: class 문자열만 비교하지 않고 실제 geometry, document scroll width, 내부 scroll 위치를 경로별로 기록해 레이아웃과 복원 상태를 구분한다.
- **문서 overflow 은폐**: 전역 `overflow-x-hidden`을 적용하지 않고 최초로 너비가 확장되는 레이어에서 계약을 수정한다.
- **matrix 사용성 저하**: table 최소 너비를 무조건 viewport에 맞추지 않고 내부 스크롤과 sticky 열을 유지한다.
- **공통 shell 회귀**: `Shell` 수정이 필요하면 모든 사용처를 확인하고 경기방 밖 화면의 너비 계약도 표적 검증한다.
- **복귀 동작 회귀**: navigation 변경은 원인으로 확인된 경우에만 수행하고 detailed·winner-only 입력 모두에서 이전 화면 복귀와 fallback을 확인한다.
- **breakpoint 경계 회귀**: 기존 620px/621px 양쪽과 landscape를 별도로 확인해 경계에서 gutter 또는 table 폭이 튀지 않게 한다.
- **검증 서버 잔류**: 포트 `10176`을 사용한 앱과 local Supabase를 검증 후 종료하고 종료 결과를 단계 보고서에 기록한다.

## 승인 요청 사항

- 경로별 geometry 측정으로 원인을 먼저 확정하고 최초 차이 레이어만 수정하는 방향
- 경기방 `Shell`이 모바일 바깥 gutter를, matrix wrapper가 넓은 table의 내부 가로 스크롤을 소유하는 레이아웃 계약
- `history.back()` 의미는 유지하고 복귀 경로가 원인으로 확인된 경우에만 navigation 파일을 수정하는 제한
- 데스크톱 시각 개선, 데이터·점수·Realtime 계약, 전역 overflow 우회, 새 의존성을 제외하는 범위
- 재현·계약 확정 → 최소 수정·회귀 방어 → 모바일 통합 검증의 3단계 구성
- 제품 공식 문서를 변경하지 않고 작업 산출물만 `mydocs/`에 기록하는 문서 위치 판단

승인되면 `task_176_impl.md`에서 원인별 수정 지점, 단계별 산출물, 표적 검증 명령과 커밋 메시지를 구체화한다.
