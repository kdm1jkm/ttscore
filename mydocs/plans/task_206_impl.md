# Task #206 구현계획서

수행계획서: [`task_206.md`](task_206.md)
GitHub Issue: [#206](https://github.com/kdm1jkm/ttscore/issues/206)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 점수 입력 UI와 즉시 1:1 생성 | 공통 점수 보드, editable controls, Server Action, TDD | PIN, SC1~SC3 RED→GREEN, lint, diagnostics |
| 2 | 통합·보안·브라우저 검증 | 전체 검증, production browser evidence, 보안 검토 | test, build, port 10206 SC1~SC3 |
| 3 | 시각 QA·병렬 검토·게시 준비 | visual QA, review-work, 최종 검증 | viewport/theme/zoom, blocking finding 0 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 제품 공식 문서는 변경하지 않고 Hyper-Waterfall 작업 산출물만 `mydocs/`에 둔다. 새 UI token이나 공식 디자인 계약은 만들지 않고 기존 `globals.css`, shadcn primitive, `app-chrome.tsx`의 component system을 사용한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_206*.md` | OK | 작업 계획 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_206_stage{1,2,3}.md` | OK | 단계별 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_206_report.md` | OK | PR 게시 근거 |

## Stage 1 — 점수 입력 UI와 즉시 1:1 생성

### 산출물

신규:

- `src/app/r/[roomCode]/m/[matchIndex]/match-scoreboard-surface.tsx`
- `src/app/_actions/room/one-on-one-room.ts`
- `mydocs/working/task_206_stage1.md`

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

### 변경 내용

- 기존 점수 계산, 좌우 교체, 서브, 세트 선택, read-only 접근, Realtime 동기화 테스트를 변경 전 PIN GREEN으로 기록한다.
- SC1 테스트를 먼저 작성해 editable point-set-set-point 보드, 최소 44px target, `aria-current="step"`, read-only edit control 부재 계약의 RED를 확인한다.
- 조회 화면의 선수 헤더, 점수 frame, 세트 frame, 경기 meta, 세트 요약을 route-local 표현 컴포넌트로 이동한다.
- 입력 화면은 같은 카드 순서와 semantic token을 사용하되 point card만 편집 버튼으로 만들고 선수별 `-1/+1`을 제공한다.
- 입력 외곽에는 고정 `3:2` 비율을 강제하지 않고 page-level scroll과 set rail scroll 소유권을 분리한다.
- SC2 테스트를 먼저 작성해 메인 즉시 생성 버튼과 별도 Action 부재의 RED를 확인한다.
- `one-on-one-room.ts`에서 서버 전용 typed preset을 구성한다. 값은 자동 선수명 `선수 1`·`선수 2`, skill 10, FT2, detailed score, handicap disabled, variant 0, shuffle disabled다.
- `createOneOnOneRoomAction`은 기존 create rate limit을 검사하고 typed preset으로 `createRoom()`을 호출하며 edit code로 redirect한다.
- 메인 form은 `useActionState`로 pending 중 중복 제출을 막고 실패 메시지를 polite/error 상태로 표시한다.
- SC3 테스트를 먼저 작성해 rate limit, 저장 실패, 일반 `/create`, read-only 접근 회귀의 RED를 확인한 뒤 최소 실패 처리로 GREEN을 만든다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-input-sets-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/ui/room-access-ui.test.ts
node --env-file-if-exists=.env --test tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/app/create/flow.test.ts tests/domain/room/room-application-service.test.ts
pnpm lint
git diff --check
```

변경 TypeScript/TSX 파일의 LSP diagnostics 오류가 0인지 확인한다. RED와 GREEN 출력은 `.omo/evidence/score-entry-ui-and-1v1/` 및 ultrawork notepad에 기록한다.

### 커밋

```text
Task #206 Stage 1: 점수 입력 UI와 1대1 생성 개선
```

## Stage 2 — 통합·보안·브라우저 검증

### 산출물

- `mydocs/working/task_206_stage2.md`
- `.omo/evidence/score-entry-ui-and-1v1/sc1/`
- `.omo/evidence/score-entry-ui-and-1v1/sc2/`
- `.omo/evidence/score-entry-ui-and-1v1/sc3/`

### 변경 내용

- 전체 test와 production build를 실행한다.
- Server Action이 user-controlled member/settings를 받지 않는지, create rate limit이 저장 전 실행되는지, 실패가 노출되는지, 중복 제출이 차단되는지 검토한다.
- `pnpm start -p 10206`으로 production 서버를 시작하고 정확한 ready 신호를 구독한다.
- Playwright/Chromium으로 메인 1:1 버튼을 클릭해 `/create`를 거치지 않는 redirect, 자동 선수명, scheduled match 1개를 확인한다.
- 생성된 방에서 상세점수 입력으로 이동해 점수 수정, `-1/+1`, 세트 선택, 좌우·서브 교체, 점수판 전환·복귀를 사용한다.
- controlled action 실패 테스트와 일반 `/create` 진입으로 SC3 회귀를 확인한다.
- 서버·브라우저·포트·임시 파일을 모두 종료하고 cleanup receipt를 기록한다.

### 검증

```bash
pnpm test
pnpm build
pnpm start -p 10206
git diff --check
```

Playwright 시나리오:

- `http://localhost:10206/`에서 `1:1 경기 바로 만들기` 클릭 후 `/r/*`와 자동 선수명·경기 1개 확인
- editable match에서 point card, `-1/+1`, set rail, utility action 조작
- 일반 `/create`가 기존 setup screen으로 유지됨을 확인
- read-only URL에서 edit control 0개 확인

### 커밋

```text
Task #206 Stage 2: 통합 및 브라우저 검증 완료
```

## Stage 3 — 시각 QA·병렬 검토·게시 준비

### 산출물

- `mydocs/working/task_206_stage3.md`
- `.omo/evidence/score-entry-ui-and-1v1/visual/`
- `.omo/evidence/score-entry-ui-and-1v1/review/`

### 변경 내용

- 320x568, 768x900, 1024x520, 1280x720에서 editable·view-only·home surface를 캡처한다.
- keyboard-only, 200% zoom, light·dark·blue·mono theme, safe area, page-level horizontal overflow, target 크기·겹침을 검증한다.
- visual-qa의 디자인 시스템/기능 및 시각 충실도 검토를 통과한다.
- review-work의 목표·제약, 코드 품질, 보안, hands-on QA, 저장소 맥락 lane을 병렬 실행한다.
- 각 finding을 success criterion에 연결해 직접 확인하고 blocker를 해소한 뒤 영향받은 시나리오만 재실행한다.
- 최종 diff, diagnostics, lint, test, build, clean publish 상태와 PR 본문 근거를 확정한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

review-work의 모든 lane이 terminal 상태이고 criterion-cited blocking finding이 0이어야 한다. QA runtime이 모두 종료되고 port 10206이 비어 있어야 한다.

### 커밋

```text
Task #206 Stage 3: 최종 QA 및 게시 준비 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 테스트는 고정 sleep이나 polling 없이 정확한 event/state를 먼저 구독하고 bounded timeout으로 기다린다.
- pure layout·focus·overflow는 source 문자열 테스트가 아니라 실제 Chromium 렌더링으로 검증한다.
- 계획 변경이 필요하면 계획 문서를 먼저 갱신하고 현재 스레드의 PR 게시까지 승인 범위와 충돌하는지 확인한다.

## 커밋

- `Task #206: 수행 계획서 작성`
- `Task #206: 구현계획서 작성`
- `Task #206 Stage 1: 점수 입력 UI와 1대1 생성 개선`
- `Task #206 Stage 2: 통합 및 브라우저 검증 완료`
- `Task #206 Stage 3: 최종 QA 및 게시 준비 완료`
- `Task #206: 최종 보고서 작성`

## 단계 의존성

- Stage 1은 수행·구현계획 커밋 후 시작한다.
- Stage 2는 Stage 1의 RED→GREEN, diagnostics, focused tests, lint와 보고서 커밋 후 시작한다.
- Stage 3은 Stage 2의 전체 검증, 브라우저 QA, cleanup과 보고서 커밋 후 시작한다.
- publish branch와 Open PR은 Stage 3 및 최종 보고서 커밋 후 진행한다.

## 위험과 대응

- **read-only semantic leakage**: 공통 frame과 wrapper를 분리하고 view access DOM에 edit control이 없음을 자동·브라우저 양쪽에서 검증한다.
- **점수 display 회귀**: 기존 model을 수정하지 않고 characterization test를 유지한다.
- **낮은 화면 over-crowding**: 입력 화면의 fixed aspect ratio를 제거하고 target 축소 대신 세로 scroll을 허용한다.
- **Server Action 중복 생성**: pending disabled와 기존 create rate limit을 함께 사용한다.
- **자동 이름 preset drift**: typed preset을 단일 진실 원천으로 두고 application-service 결과를 검증한다.
- **QA 자원 누수**: 서버·브라우저·포트 teardown을 독립 todo로 두고 cleanup receipt 없이는 Stage를 완료하지 않는다.

## 승인 요청 사항

- 3개 Stage 분할, 산출물, 검증 명령, 커밋 메시지
- 자동 선수명과 별도 즉시 생성 Server Action
- task 포트 `10206`의 실제 브라우저·시각 QA
- 현재 스레드의 “PR 올리는 것까지 승인” 지시를 각 Stage 진행, 최종 보고서, publish branch push, main 대상 Open PR의 명시 승인으로 적용
