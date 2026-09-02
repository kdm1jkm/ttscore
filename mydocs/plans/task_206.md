# Task #206 수행계획서

GitHub Issue: [#206](https://github.com/kdm1jkm/ttscore/issues/206)

## 목적

세부점수 입력 화면을 조회 전용 점수판과 같은 `포인트 | 세트 | 세트 | 포인트` 시각 문법으로 재구성해 경기 중 점수와 세트 진행을 한눈에 파악할 수 있게 한다. 입력 전용 조작은 명확한 접근성 의미와 충분한 터치 크기를 유지하고, 조회 전용 화면에는 입력 기능이 노출되지 않도록 경계를 보존한다.

메인 화면에는 자동 선수명 `선수 1`, `선수 2`로 일반 2인 경기방을 즉시 만드는 버튼을 추가한다. 별도 Server Action이 기존 생성 rate limit과 `createRoom()`을 재사용하며, 결과는 일반 생성 화면에서 같은 기본값으로 만든 방과 저장 구조·대진·접근 코드·리다이렉트가 같아야 한다.

## 배경

현재 상세점수 라우트는 `MatchInputClient`에서 입력·조회 전용·로컬 점수판 모드를 분기하고 동일한 점수·세트·서브·Realtime 상태를 공유한다. 그러나 입력 화면은 두 개의 `ScoreSide` 카드와 별도 조작 패널을 사용하고, 조회 전용 화면은 point-set-set-point 보드와 세트 요약을 사용해 같은 경기의 두 표면이 시각적으로 단절되어 있다.

메인 화면의 기존 `만들기` CTA는 `/create`로 이동할 뿐이며, 이름과 설정 입력 없이 즉시 1:1 경기방을 만드는 경로는 없다. Issue #206과 현재 스레드의 승인 범위에 따라 UI/UX 개선과 즉시 생성 기능을 한 task에서 구현하고 PR 게시까지 진행한다.

## 범위

### 포함

- 상세점수 입력 화면의 point-set-set-point 보드 구조
- editable/read-only가 공유하는 route-local 시각 primitive와 분리된 semantic wrapper
- 점수 수정, `-1/+1`, 세트 선택, 좌우·서브 교체, 점수판 전환, 다음 세트 조작
- 서브·저장·검증 상태의 텍스트 및 ARIA 접근성
- 320px 모바일, 짧은 가로 화면, 태블릿, 데스크톱 반응형 레이아웃
- 메인 화면 `1:1 경기 바로 만들기` 버튼과 pending/error 상태
- 자동 선수명과 기존 기본 설정을 조립하는 별도 `createOneOnOneRoomAction`
- 기존 생성 rate limit, `createRoom()`, `/r/{editCode}` 리다이렉트 재사용
- RED→GREEN 테스트, 전체 검증, 실제 브라우저·시각 QA

### 제외

- 별도 Room 종류, API route, 저장 필드, schema 또는 migration
- 점수 계산, Realtime protocol, 접근 권한 모델 변경
- winner-only 입력 화면 변경
- 숫자 키패드 Dialog 전면 재구축
- 일반 `/create` 생성 흐름 변경
- 전체 사이트 디자인 개편 또는 무관한 컴포넌트 정리

## 설계 방향

- `scoreboardPointScore`, `setWinsForDisplay`, `matchInputDisplay`, `matchServeDisplay`, `useMatchInputSets`, `useMatchScoreSync`를 점수·세트·좌우·서브·저장의 진실 원천으로 유지한다.
- 조회 화면의 선수 헤더, 포인트 카드 frame, 세트 카드, 규칙·세트 요약을 route-local 공통 표현 계층으로 추출한다. 편집 handler는 editable wrapper에만 존재하게 해 조회 화면에 유입되지 않도록 한다.
- 입력 화면의 카드 순서는 `1fr | 0.6fr | 0.6fr | 1fr`을 유지한다. 외곽 `3:2` 비율은 조회 화면에만 유지하고 입력 화면은 조작 공간과 세로 스크롤을 허용한다.
- 활성 세트는 `aria-current="step"`으로 표현하고 전체 점수판을 live region으로 만들지 않는다. 운영 상태만 단일 polite live region으로 알린다.
- 정상 조작 target은 최소 44px을 유지하고 짧은 화면에서도 target 축소 대신 scroll을 사용한다.
- `createOneOnOneRoomAction`은 사용자 FormData를 신뢰하지 않고 서버에서 `선수 1`, `선수 2`, skill level 10, FT2, 세부 점수, 핸디 없음, schedule variant 0, shuffle off인 typed 입력을 구성한다.
- 1:1 preset은 query나 저장 데이터에 mode로 남기지 않는다. 성공 결과는 `league` phase, 참가자 2명, scheduled match 1개, edit/view access code 2개인 일반 방이다.
- 생성 Action은 기존 `checkRoomCreateRateLimit()`을 먼저 실행하고 저장 실패를 기존 생성 실패 메시지로 반환하며 성공 시 edit code로 redirect한다.
- 사용자 동작은 TDD로 변경하고 Tailwind 문자열보다 machine-consumed 상태와 실제 브라우저 결과를 우선 검증한다.

## 문서 위치 판단

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않는다. 기존 `globals.css`, shadcn 기반 UI primitive, `app-chrome.tsx`가 제공하는 디자인 시스템을 그대로 사용하며 새 토큰이나 공식 디자인 문서를 만들지 않는다. 이번 문서는 Hyper-Waterfall 작업 추적 산출물이므로 `mydocs/plans`, `mydocs/working`, `mydocs/report`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| Task 계획·단계·최종 보고서 | 작업 산출물 | 내부 작업자 | `mydocs/` | 공식 문서 루트 | 제품 사용법이 아니라 Issue #206의 실행·검증 기록이다. |

## 예상 변경 파일

신규:

- `src/app/r/[roomCode]/m/[matchIndex]/match-scoreboard-surface.tsx`
- `src/app/_actions/room/one-on-one-room.ts`
- `mydocs/plans/task_206.md`
- `mydocs/plans/task_206_impl.md`
- `mydocs/working/task_206_stage1.md`
- `mydocs/working/task_206_stage2.md`
- `mydocs/working/task_206_stage3.md`
- `mydocs/report/task_206_report.md`

수정:

- `src/app/_home/new-room-form.tsx`
- `src/app/_actions/room/actions.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/app/create/flow.test.ts`
- `tests/domain/room/room-application-service.test.ts`
- `tests/ui/detailed-score-ux.test.ts`
- `tests/ui/room-access-ui.test.ts`

이번 task 산출물:

- `mydocs/plans/task_206.md`
- `mydocs/plans/task_206_impl.md`
- `mydocs/working/task_206_stage1.md`
- `mydocs/working/task_206_stage2.md`
- `mydocs/working/task_206_stage3.md`
- `mydocs/report/task_206_report.md`

## 잠정 단계

- **Stage 1 — 점수 입력 UI와 즉시 1:1 생성 구현**
  - 기존 동작 characterization을 고정한다.
  - SC1~SC3 실패 테스트를 먼저 캡처하고 최소 구현으로 GREEN을 만든다.
  - 변경 파일 diagnostics와 관련 테스트·lint를 통과한다.
- **Stage 2 — 통합·보안·브라우저 검증**
  - 전체 test와 build를 실행한다.
  - task 전용 포트 `10206`의 production 서버에서 실제 1:1 생성과 상세점수 입력을 사용한다.
  - Server Action의 rate limit·실패·중복 생성 경계를 검토한다.
- **Stage 3 — 시각 QA·병렬 검토·게시 준비**
  - 320x568, 768x900, 1024x520, 1280x720 및 200% 확대·키보드·테마를 검증한다.
  - review-work 병렬 검토의 blocking finding을 모두 해소한다.
  - 최종 검증·보고서·publish branch·PR 본문을 준비한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/app/create/flow.test.ts tests/domain/room/room-application-service.test.ts`
  - `pnpm lint`
  - 변경 TypeScript/TSX 파일 LSP diagnostics
  - `git diff --check`
- Stage 2
  - `pnpm test`
  - `pnpm build`
  - `pnpm start -p 10206`
  - Playwright/Chromium SC1~SC3 실제 사용
  - security review checklist
- Stage 3
  - visual-qa 다중 viewport·키보드·확대·테마 검증
  - review-work 병렬 검토에서 blocking finding 0
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `git diff --check`

### 통합 검증

- 메인 버튼 클릭이 `/create`를 거치지 않고 `/r/{editCode}`로 이동한다.
- 생성된 방에 `선수 1`, `선수 2`와 scheduled match 1개가 표시된다.
- 상세점수 입력과 조회 전용 화면이 같은 카드 순서를 사용하면서 edit control 경계는 분리된다.
- 정상 입력, save failure, rate limit, view access, room completion, 일반 `/create` 회귀를 검증한다.
- page-level 가로 overflow가 없고 모든 핵심 control이 viewport에서 조작 가능하다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **조회 화면에 편집 handler 유입**: 시각 frame만 공유하고 editable/read-only wrapper를 분리하며 조회 DOM의 edit control 0개를 검증한다.
- **포인트와 세트 승수 혼동**: 기존 `scoreboardPointScore`와 `setWinsForDisplay`만 사용하고 JSX에서 재계산하지 않는다.
- **짧은 화면 clipping**: 입력 보드에 조회용 고정 aspect ratio를 적용하지 않고 target 크기를 유지한 세로 scroll을 허용한다.
- **1:1이 별도 도메인으로 고착**: Action 내부 typed preset으로만 표현하고 Room document와 API에는 mode를 추가하지 않는다.
- **중복 생성**: pending 동안 버튼을 비활성화하고 기존 create rate limit을 재사용한다.
- **Action 실패 은폐**: 저장 예외를 기존 생성 실패 메시지로 반환하고 live region에 노출한다.

## 승인 요청 사항

- 조회 전용 시각 primitive 공유와 editable semantic wrapper 분리
- 자동 선수명 `선수 1`, `선수 2`와 별도 즉시 생성 Server Action
- 3개 Stage 분할, task 전용 포트 `10206`, 자동·브라우저·시각 QA 범위
- 현재 스레드의 “PR 올리는 것까지 승인” 지시를 수행계획서, 구현계획서, 각 Stage, 최종 보고서, publish branch push, Open PR 생성의 명시 승인으로 적용

승인된 범위를 `task_206_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지로 구체화한다.
