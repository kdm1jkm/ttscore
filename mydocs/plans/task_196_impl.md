# 구현계획서 — Task #196

수행계획서: [`task_196.md`](task_196.md)
GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)

> 2026-07-30 게시 전 리뷰에서 작업지시자가 “Tailwind 직접 계층과 실제 UI 계층의 강제 분리” 요구를 해제했다. Stage 6의 최종 결과는 route-local Tailwind 공존 배치, 실제 재사용 primitive만 `src/components/ui`에 유지, UI mirror 제거로 보정했으며 자세한 근거와 검증은 Stage 6·최종 보고서에 기록한다.

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 구조 계약과 이동 지도 확정 | `docs/architecture.md`, 구조 inventory, 아키텍처 테스트 | Next.js 공식 가이드 대조, 구조 경계 테스트, lint |
| 2 | 순수 도메인과 범용 라이브러리 재편 | `src/domain/{room,match,competition,event}`, 정리된 `src/lib` | domain/lib 단위 테스트, 순환·의존 방향 검사, lint |
| 3 | 서버와 Server Action 재편 | `src/server/{room,competition,event,data}`, `src/app/_actions` | application service·data 경계 테스트, server-only 검사, lint |
| 4 | 대형 비-UI 모듈 책임 분해 | Room service, Competition DSL/service, Room codec 모듈 | CAS·codec·DSL targeted 테스트, 전체 test |
| 5 | 테스트 구조와 UI 기준선 확정 | 책임별 `tests/**`, 최종 구조 검사, UI 기준 화면 기록 | 테스트 수집 동등성, coverage, 비-UI 전체 회귀, 기준 화면 확인 |
| 6 | Tailwind 표현 계층과 실제 UI 계층 전면 분리 | `src/components/ui`, `src/components/ttscore`, route-local UI | Tailwind 소유권 AST 검사, UI 회귀, lint·test·build, 시각 비교 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 아키텍처 문서 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 1에서 목표 구조를, 후속 Stage에서 실제 경로 예시를 확인·보정한다. |
| 공식 테스트 문서 | 필요할 때만 `docs/testing.md` | 필요할 때만 `docs/testing.md` | OK | Stage 5에서 테스트 실행 계약이 바뀌는 경우에만 수정한다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_196_impl.md` | OK | 승인된 수행계획을 6개 Stage로 구체화한다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_196_stage{N}.md` | OK | 각 Stage 코드·검증과 함께 커밋한다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_196_report.md` | OK | Stage 6 승인 뒤 통합 검증 결과를 기록한다. |

## 공통 변경 원칙

- 모든 파일 이동은 `git diff --summary`와 rename 판정을 확인해 내용 변경과 구분한다.
- 한 Stage에서 이동과 내용 변경이 모두 필요하면 먼저 경로를 옮기고 import를 복구한 뒤, 책임 분해를 별도 diff 덩어리로 검토한다.
- 디렉터리 안에서는 소유 리소스 접두사를 제거하되 `document`, `events`, `types`처럼 책임이 불분명해지지 않는 이름을 사용한다.
- `index.ts` barrel은 만들지 않고 소비자가 실제 소유 모듈을 직접 import한다.
- 기존 `.ts` 확장자 import 정책을 보존하고 TypeScript·Node·Next.js 해석 결과를 단계마다 확인한다.
- 현재 Node 테스트 실행을 위한 루트 wrapper는 Stage 5에서 수집 동등성이 입증되기 전까지 유지한다.
- Stage 1 시작 전 `node_modules/next/dist/docs/`에서 App Router project organization, private folders, Server/Client Component와 CSS 관련 현재 버전 문서를 읽고 경로 판단에 반영한다.
- 새 의존성은 추가하지 않는다.

## Stage 1 — 구조 계약과 이동 지도 확정

### 산출물

신규:

- `mydocs/working/task_196_stage1.md`
- 구조 경계 테스트에 필요한 최소 fixture 또는 helper(기존 테스트 안에서 표현하기 어려운 경우만)

수정:

- `docs/architecture.md`
- `tests/architecture/architecture-boundaries.test.ts`
- `tests/architecture/client-component-boundaries.test.ts`
- 필요 시 해당 루트 test wrapper의 import 경로

### 변경 내용

- 현재 `src` 전체를 다음 기준으로 inventory한다.
  - 파일별 현재 경로, 책임, 주요 소비자, client/server/pure 경계
  - 같은 디렉터리에서 3개 이상 반복되는 접두사 군집
  - 300줄 이상 파일의 독립 변경 이유와 분해 후보
  - `src/lib` 파일의 실제 소비 범위와 제품 리소스 소유 여부
  - UI 파일의 `use client`, Tailwind `className`, 인라인 `style`, 전역 CSS 의존 현황
- inventory를 기준으로 목표 이동 지도를 Stage 1 보고서에 기록한다. 애매한 소유권은 이름만 보고 임의 이동하지 않고 기존 도메인 용어와 소비자를 근거로 결정한다.
- `docs/architecture.md`에 다음 최종 계약을 반영한다.
  - 기존 최상위 계층의 의존 방향 유지
  - `domain`, `server`, `_actions` 안의 리소스 중심 하위 디렉터리
  - route-local 우선 배치와 공유 승격 조건
  - `components/ui` 표현 계층과 `components/ttscore` 제품 의미 UI 계층
  - 정적/동적 폴더 대신 Server Component, `*-client`, `*-view`, `use-*`, `*-model` 파일 경계
  - barrel, 미래용 추상화, 단일 구현 factory 금지
- 아키텍처 테스트를 새 하위 디렉터리에서도 동일하게 동작하도록 보강하되, 아직 존재하지 않는 최종 UI 구조를 거짓으로 통과시키는 allowlist는 추가하지 않는다.
- UI Tailwind 소유권 검사는 Stage 6에서 활성화할 정확한 AST 규칙과 허용 위치를 Stage 1 보고서에 명시한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

- 공식 Next.js 문서의 확인 경로와 적용 판단을 Stage 1 보고서에 기록한다.
- 이동 지도에 현재 source 파일이 누락되거나 둘 이상의 목표 경로에 중복되지 않았는지 수동 검토한다.

### 커밋

```text
Task #196 Stage 1: 구조 계약과 이동 지도 확정
```

## Stage 2 — 순수 도메인과 범용 라이브러리 재편

### 산출물

신규/이동:

- `src/domain/room/**`
- `src/domain/match/**`
- `src/domain/competition/**`
- `src/domain/event/**`
- 필요 시 `src/domain/resource/**`의 실제 공유 계약
- Stage 1에서 소유권이 확정된 route-local 또는 shared UI 모델 경로
- `mydocs/working/task_196_stage2.md`

수정/삭제:

- 기존 `src/domain/room-*.ts`, `competition-*.ts`, `event-*.ts`, `tournament-*.ts`, `table-tennis-serve.ts`
- `src/lib/match-format-values.ts`
- `src/lib/match-formats.ts`
- `src/lib/room-share-url.ts`
- `src/lib/room-sort-modes.ts`
- `src/lib/room-view-preferences.ts`
- `src/lib/score-keypad.ts`
- `src/lib/score-values.ts`
- `src/lib/theme-preferences.ts`
- `src/lib/use-scoreboard-fullscreen.ts`
- 관련 source와 test import

### 변경 내용

- `src/domain`을 다음 책임으로 재편한다.
  - `room`: 경기방 aggregate, document/codec 계약, access, events, member, room-owned match/schedule 정책
  - `match`: 경기 형식, 점수, 세트, 서브와 결과 검증처럼 경기방 외부에서도 의미가 완결되는 탁구 경기 규칙
  - `competition`: Competition document, tree, room plan, advancement와 DSL
  - `event`: Event document, types, competition realtime 계약
  - `resource`: 실제로 Room/Event/Competition이 함께 소비하는 ownership 같은 계약만 유지
- 현재 `tournament.ts`가 제공하는 facade re-export를 제거하고 match 규칙과 room-owned schedule/single-elimination 책임을 실제 모듈로 분리한다. 소비자는 필요한 모듈을 직접 import한다.
- `MatchFormat`의 진실 원천을 `src/lib`에서 match domain으로 옮긴다. 화면용 label/options는 Stage 6의 표현 또는 제품 UI 계층으로 옮기고 domain에 UI 문자열을 넣지 않는다.
- `src/lib`는 JSON, 숫자, UUID, 타입 guard, ID index, clipboard, class merge처럼 제품 리소스와 무관한 코드만 유지한다.
- route-local 선호·공유 UI 모델은 Stage 1 이동 지도에 지정된 최종 UI 경로로 이동하되 JSX/Tailwind 내용은 Stage 6까지 변경하지 않는다.
- 이동 과정에서 공개 타입 shape, 함수 반환값과 에러 문구를 변경하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/domain/match/*.test.ts tests/domain/room/*.test.ts
node --env-file-if-exists=.env --test tests/competition-*.test.ts tests/event-*.test.ts tests/table-tennis-serve.test.ts tests/room-tournament.test.ts
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

- 실제 shell glob 수집이 누락되면 현재 package script가 사용하는 명시적 파일 목록 방식으로 같은 테스트를 실행하고 보고서에 기록한다.
- `rg --files src/domain src/lib` 결과에서 승인된 이동 지도와 다른 평면 접두사 군집 또는 제품 전용 lib 파일이 남지 않았는지 확인한다.

### 커밋

```text
Task #196 Stage 2: 도메인과 범용 라이브러리 계층 재편
```

## Stage 3 — 서버와 Server Action 재편

### 산출물

신규/이동:

- `src/server/room/**`
- `src/server/competition/**`
- `src/server/event/**`
- `src/server/data/supabase/**`
- `src/server/data/realtime/**`
- `src/server/data/rate-limit/**`
- `src/app/_actions/room/**`
- `src/app/_actions/competition/**`
- `src/app/_actions/event/**`
- `src/app/_actions/shared/**`
- `mydocs/working/task_196_stage3.md`

수정/삭제:

- 기존 `src/server/room-*.ts`, `competition-*.ts`, `event-*.ts`, `rooms.ts`, `competitions.ts`, `events.ts`
- 기존 `src/server/data/*.ts` 평면 파일
- 기존 `src/app/actions/**`
- 관련 source와 test import

### 변경 내용

- application service, document store port, snapshot projector와 composition root를 Room/Event/Competition 디렉터리에 모은다.
- 기존 `rooms.ts`, `events.ts`, `competitions.ts`의 조합 책임은 각 리소스의 `composition.ts`로 명시하고, 소비자는 필요한 조합 모듈을 직접 import한다.
- `src/server/data/supabase.ts`의 Room/Event/Competition store 구현을 `data/supabase` 아래 리소스별 파일로 이동하고 admin client·공통 오류 변환만 공유한다.
- Realtime publisher/broadcast와 rate-limit 구현도 기술 경계 아래에서 책임별 파일로 묶는다. 공유 helper는 실제 소비자가 둘 이상일 때만 둔다.
- Server Action은 `_actions/{room,competition,event,shared}`로 이동하고 디렉터리 문맥과 중복되는 접두사를 제거한다.
- `use server`, `server-only`, action 입력 검증, rate limit, application service 호출 순서와 공개 action signature를 보존한다.
- 이 Stage에서는 service 내부 유스케이스 분해나 동작 변경을 하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/event-application-service.test.ts tests/competition-application-service.test.ts
node --env-file-if-exists=.env --test tests/integration/supabase/*.test.ts tests/http/*.test.ts
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

- `src/server/data` 런타임 모듈의 `server-only` 표시와 client 값 그래프의 server 진입이 없는지 확인한다.
- Server Action을 문자열로 읽는 기존 UI 테스트의 대상 경로도 함께 갱신하고 테스트 의미를 유지한다.

### 커밋

```text
Task #196 Stage 3: 서버와 Server Action 리소스 계층화
```

## Stage 4 — 대형 비-UI 모듈 책임 분해

### 산출물

신규/수정:

- `src/server/room/**`의 Room 생성·mutation·match draft 관련 책임 모듈
- `src/server/competition/**`의 DSL 실행·runtime advancement 관련 책임 모듈
- `src/domain/competition/dsl/**`의 parse, semantic validation, graph expansion, IR compile 모듈
- `src/domain/room/**`의 최신 codec, legacy decode, 확장 필드 merge 관련 책임 모듈
- 관련 단위 테스트
- `mydocs/working/task_196_stage4.md`

### 변경 내용

- `RoomApplicationService`는 store·publisher를 조합하고 유스케이스 transaction을 시작하는 역할을 유지한다. 다음 중 독립 입력·출력과 테스트가 있는 순수 로직만 별도 모듈로 옮긴다.
  - room/competition-owned room 생성 문서 조립
  - member/settings/schedule mutation에 공통되는 문서 변환
  - match draft 저장 결정과 초기 server/handicap seed 처리
  - elimination advancement와 match replacement
- CAS 재시도, authoritative/provisional publish 순서와 저장 성공 후 broadcast 실패 의미는 기존 application service 경계에 유지한다. 이를 숨기기 위한 새 interface나 factory는 만들지 않는다.
- Competition DSL compiler를 parse/budget, semantic validation, template/graph expansion, IR 생성 책임으로 분리한다. 공개 `parseCompetitionDslDraft`, `compileCompetitionDsl`, canonical output은 기존 진입 모듈 또는 직접 소유 모듈에서 동일하게 제공한다.
- Competition application service는 문서 저장 transaction과 runtime progression을 구분하되, 단순 전달 class나 facade는 추가하지 않는다.
- Room codec는 최신 encode/decode, legacy version projection, unknown extension merge의 테스트 가능한 경계를 분리한다. 이전 저장 형식 읽기와 최신 형식 쓰기 계약은 변경하지 않는다.
- 300줄 이상이라는 이유만으로 응집된 파일을 강제 분해하지 않는다. 분해하지 않은 후보와 근거도 Stage 보고서에 남긴다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/domain/room/room-document.test.ts tests/domain/room/room-application-service.test.ts tests/domain/room/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/competition-dsl-compiler.test.ts tests/competition-dsl-semantic.test.ts tests/competition-application-service.test.ts tests/competition-advancement.test.ts
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts
pnpm lint
pnpm test
git diff --check
```

- codec canonical fixture, DSL compiled IR과 application service 주요 mutation의 전후 결과를 기존 테스트로 비교한다.
- import graph에 새 순환이 없고 공개 API를 보존하기 위한 barrel 또는 전달 전용 모듈이 생기지 않았는지 확인한다.

### 커밋

```text
Task #196 Stage 4: 대형 비-UI 모듈 책임 분해
```

## Stage 5 — 테스트 구조와 UI 기준선 확정

### 산출물

신규/이동:

- `tests/app/**`
- `tests/domain/{room,match,competition,event}/**`
- `tests/server/{room,competition,event}/**`
- 기존 `tests/architecture`, `tests/http`, `tests/integration`, `tests/deployment`, `tests/ui`의 책임이 명확한 최종 배치
- `mydocs/working/task_196_stage5.md`

수정/삭제:

- 테스트 source 경로와 fixture import
- 수집 호환용 루트 wrapper
- 필요 시 `package.json`
- 테스트 실행 계약이 실제로 바뀌는 경우에만 `docs/testing.md`

### 변경 내용

- source 소유권과 테스트 위치를 대응시켜 사람이 구현 파일에서 관련 테스트를 예측할 수 있게 한다.
- 기존 루트의 competition/event/room/match 테스트를 책임 디렉터리로 이동한다. UI source 문자열 검사 테스트는 `tests/ui`, 계층 규칙은 `tests/architecture`, 실제 외부 환경 검증은 `tests/integration`에 유지한다.
- 현재 1줄 wrapper가 Node test glob 수집을 보완하는지 baseline과 이동 후 test 목록·개수를 비교한다.
  - wrapper 없이 같은 테스트가 수집되면 wrapper를 제거한다.
  - 누락되면 wrapper를 유지하거나 기존 의존성 안에서 가장 단순한 package script로 명시한다.
- 테스트 전용 store/fixture는 가장 가까운 공통 테스트 디렉터리에 두고 제품 source로 승격하지 않는다.
- Stage 6 전 UI 기준선을 확보한다.
  - 주요 route별 현재 desktop/mobile/theme 화면과 핵심 접근성 구조를 확인한다.
  - 비교에 필요한 viewport, route, 상태와 실행 조건을 Stage 5 보고서에 기록한다.
  - 임시 screenshot은 작업 증거로만 사용하고 공식 제품 asset으로 커밋하지 않는다.
- 비-UI 구조 변경 전체가 UI 리팩터링 전에 안정적인지 확인한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm test:coverage
node --env-file-if-exists=.env --test tests/architecture/*.test.ts
pnpm build
git diff --check
```

- 이동 전 기록한 테스트 파일·suite 수와 이동 후 수집 결과를 비교한다.
- 필요 시 Task #196 포트 `10196`에서 `pnpm dev -p 10196`을 실행해 UI 기준 화면을 확인하고 HTTP 응답과 서버 종료를 기록한다.

### 커밋

```text
Task #196 Stage 5: 테스트 구조와 UI 기준선 확정
```

## Stage 6 — Tailwind 표현 계층과 실제 UI 계층 전면 분리

### 산출물

신규/이동/수정:

- `src/components/ui/**`: Tailwind CSS와 디자인 토큰을 직접 소유하는 표현 primitive
- `src/components/ttscore/**`: primitive만 조합하는 공유 제품 의미 UI
- `src/app/_home/**`
- `src/app/_resources/**`: 행사·대회가 실제 공유하는 client infrastructure와 공용 상태 UI
- `src/app/create/**`의 route-local UI
- `src/app/e/[eventCode]/**`의 route-local UI
- `src/app/c/[competitionCode]/**`의 route-local UI
- `src/app/r/[roomCode]/**`의 route-local UI
- `src/app/globals.css`
- UI 계층 소유권과 client entry point 아키텍처 테스트
- 기존 `tests/ui/**`
- `mydocs/working/task_196_stage6.md`

### 변경 내용

#### 6.1 UI 소유 위치와 client 경계 정리

- 홈의 `new-room-form`, `resource-launcher`를 `_home`으로, Event/Competition console을 각 route 가까이 이동한다.
- 두 route가 실제 공유하는 Realtime와 stale revision 처리는 `_resources`에 두고 route 전용 코드와 구분한다.
- 경기방의 기존 `_controls`, `_live`, `_matches`, `_matrix`, `_room`, `m/[matchIndex]` 구조는 이름만 바꾸지 않고 실제 책임과 탐색성이 유지되는지 확인한다.
- Server Component는 route 조합을, `*-client.tsx`는 브라우저 상태·이벤트 경계를, `*-view.tsx`는 props 기반 의미 표현을 담당한다.
- `room-live-model.ts`의 generic realtime state와 Room projection/reducer가 독립적으로 읽히는 경우 분리한다. UI client entry point 수는 증가시키지 않는다.

#### 6.2 Tailwind 표현 primitive 확정

- 기존 반복 패턴에서 필요한 primitive와 variant만 추출한다.
  - action/button, input/label/choice, dialog/menu
  - surface/panel/section, notice/status
  - heading/text, toolbar/navigation
  - stack/grid처럼 실제 반복되는 제한된 layout variant
  - keypad와 score control의 표현 단위
- `class-variance-authority`, `cn`, Tailwind와 기존 CSS 변수를 표현 계층 내부에서만 사용한다.
- primitive는 semantic element, focus-visible, disabled, touch target, responsive variant를 명시적 props로 제공한다.
- 단일 화면에서만 쓰이는 제품 의미를 primitive 이름으로 올리거나 자유 형식 `className` escape hatch를 공개하지 않는다.

#### 6.3 실제 UI 전환

- `src/components/ttscore/**`는 표현 primitive를 조합해 TTScore의 shell, panel, room title, notice 등 공유 제품 의미를 제공하고 Tailwind를 직접 사용하지 않는다.
- `src/app/**`는 route state, Server Action 연결, domain 의미와 접근성 구조를 담당하며 UI primitive 또는 제품 의미 UI의 `variant`, `size`, `tone`, `layout` props로만 표현한다.
- `className`, JSX `style`, 임의 CSS import를 실제 UI 계층에서 제거한다.
- Lucide icon은 `size`, `strokeWidth` 또는 표현 계층의 icon API를 사용해 Tailwind class 우회를 만들지 않는다.
- root `html`/`body`, font, theme initialization처럼 Next.js 예약 구조가 필요한 부분도 표현 계층의 전용 문서 shell/API로 감싸거나 아키텍처 문서에 승인된 최소 전역 경계로 명시한다. 문자열 상수 재수출로 규칙을 우회하지 않는다.
- DOM 의미, label, `aria-*`, focus 이동, 읽기 전용 상태와 최소 터치 크기를 유지한다.

#### 6.4 강제 규칙과 시각 검증

- TypeScript AST 기반 아키텍처 검사로 `src/components/ui/**` 밖의 JSX `className`·`style` 사용과 Tailwind/CSS 직접 import를 검출한다.
- 허용 위치는 `src/components/ui/**`, `src/app/globals.css`와 Next.js 예약 구조상 문서화된 최소 파일만 사용한다. allowlist는 파일 단위가 아니라 필요한 syntax 단위로 최소화한다.
- 기존 client component boundary, CSP, color token, theme, mobile layout, fullscreen, room/competition/event UI 테스트를 새 구조에 맞춰 갱신한다.
- Stage 5 기준과 같은 route·viewport·theme에서 화면을 비교하고 의도하지 않은 차이를 수정한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/architecture/*.test.ts tests/ui/*.test.ts
pnpm lint
pnpm test
pnpm build
pnpm dev -p 10196
pnpm verify
git diff --check
git status --short
```

- 포트 `10196`이 점유 중이면 다른 포트로 전환하지 않고 점유 상태를 해결하거나 보고한다.
- 홈, 생성, 행사, 대회, 경기방 setup/status/matches, 상세 점수, 승자 전용 입력을 desktop/mobile에서 확인한다.
- system/light/dark/blue/mono theme와 focus-visible, keyboard navigation, dialog/menu 동작을 확인한다.
- Stage 5 기준 화면과 비교해 의도하지 않은 레이아웃·색상·타이포그래피 차이가 없음을 기록한다.
- 실제 화면 확인 후 개발 서버와 필요한 로컬 Supabase가 종료되었는지 확인한다.

### 커밋

```text
Task #196 Stage 6: Tailwind 표현 계층과 실제 UI 계층 전면 분리
```

## 검증

- 각 Stage 검증은 `task-stage-report`로 단계 보고서를 작성하기 전에 실행한다.
- 실패한 검증, 수집 누락 또는 확인하지 못한 시나리오는 완료로 기록하지 않는다.
- 파일 이동 전후 공개 export, test suite 수와 핵심 fixture 결과를 비교한다.
- 각 Stage 완료 후 해당 단계 source·test·문서와 `mydocs/working/task_196_stage{N}.md`를 한 커밋에 묶는다.
- Stage 6 완료 뒤 `pnpm verify`, 포트 `10196` 실제 화면 검증과 clean working tree를 확인한 뒤 최종 결과보고서 절차로 넘어간다.

## 커밋

- 구현계획서: `Task #196: 구현계획서 작성`
- Stage 1: `Task #196 Stage 1: 구조 계약과 이동 지도 확정`
- Stage 2: `Task #196 Stage 2: 도메인과 범용 라이브러리 계층 재편`
- Stage 3: `Task #196 Stage 3: 서버와 Server Action 리소스 계층화`
- Stage 4: `Task #196 Stage 4: 대형 비-UI 모듈 책임 분해`
- Stage 5: `Task #196 Stage 5: 테스트 구조와 UI 기준선 확정`
- Stage 6: `Task #196 Stage 6: Tailwind 표현 계층과 실제 UI 계층 전면 분리`

## 단계 의존성

- Stage 2는 Stage 1의 이동 지도, 용어와 아키텍처 계약을 작업지시자가 승인한 뒤 진행한다.
- Stage 3은 Stage 2의 domain/lib 경로와 공개 계약이 검증되고 Stage 2 보고서가 승인된 뒤 진행한다.
- Stage 4는 Stage 3의 서버·action 경로가 안정화되고 Stage 3 보고서가 승인된 뒤 진행한다.
- Stage 5는 Stage 4의 비-UI 구조·동작이 전체 테스트를 통과하고 Stage 4 보고서가 승인된 뒤 진행한다.
- Stage 6은 Stage 5의 테스트 수집 동등성, 비-UI 회귀와 UI 기준선이 승인된 뒤에만 시작한다.
- UI 전면 리팩터링은 Stage 6 이전에 시작하지 않는다. 앞 단계에서 UI 관련 파일을 이동해야 import가 복구되는 경우에도 JSX 구조와 Tailwind 표현은 그대로 유지한다.
- 각 Stage 승인 없이 다음 Stage로 진행하지 않는다.

## 위험과 대응

- **한 PR의 이동량 과다**: Stage별 소유 영역을 고정하고 rename과 내용 변경을 분리해 검토한다. 단계 범위가 한 번에 검증할 수 없을 정도로 커지면 구현계획서 보정 승인을 먼저 받는다.
- **`tournament`·`competition`·`match` 용어 혼동**: Stage 1에서 제품 의미와 소비자 기준의 이동 지도를 승인받고, 저장/API 계약의 필드명은 이 task에서 임의 변경하지 않는다.
- **대형 service 분해가 전달 계층을 증가시킴**: 독립 입력·출력과 테스트가 있는 순수 책임만 추출하고 transaction orchestration은 기존 service에 남긴다.
- **테스트 이동으로 회귀 테스트가 실행되지 않음**: 이동 전후 test 파일·suite 수를 비교하고 wrapper 제거는 동일 수집이 증명된 경우에만 수행한다.
- **UI 전환 중 시각적 회귀**: Stage 5에서 동일 route·viewport·theme 기준을 먼저 남기고 Stage 6에서 같은 조건으로 비교한다.
- **표현 primitive 과잉 증가**: 반복 사용처와 variant가 확인된 primitive만 만들고 자유 형식 container와 `className` escape hatch를 제공하지 않는다.
- **Tailwind 금지 검사의 우회 또는 오탐**: JSX attribute와 CSS import를 AST로 검사하고 예약 구조의 예외는 syntax 단위로 문서화한다.
- **Client bundle 확대**: 기존 client entry point 목록을 유지하고 primitive가 server-safe한 부분에 불필요한 `use client`를 추가하지 않는다.

## 승인 요청 사항

- 위 6개 Stage의 산출물, 순서, 검증 명령과 커밋 메시지
- Stage 1에서 공식 `docs/architecture.md`를 먼저 갱신하고 이동 지도를 승인 가능한 계약으로 고정하는 방식
- Stage 2~5에서는 UI 표현을 보존하고, UI 전면 리팩터링을 마지막 Stage 6에서만 수행하는 경계
- `src/components/ui`만 Tailwind를 직접 소유하고 `src/components/ttscore`와 `src/app`은 primitive API만 사용하는 최종 UI 규칙
- 새 의존성, 미래용 추상화, barrel export, 의도적인 디자인 변경을 도입하지 않는 제약

승인 후 Stage 1만 구현·검증·보고하며, Stage 1 보고서 승인 전에는 Stage 2로 진행하지 않는다.
