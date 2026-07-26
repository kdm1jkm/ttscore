# Task #174 구현계획서 — 홈·현황·경기·세부입력 UIUX 정돈

수행계획서: [task_174.md](task_174.md)  
GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)

## 구현 기준

- 현재 설치된 Next.js 16.2.10 로컬 문서의 `use client`, Server/Client Component, Server Action form, Tailwind·CSS, 접근성 지침을 확인했다.
- 홈의 고급 운영 메뉴는 기존 Client Component인 `ResourceLauncher` 안에서 처리한다. 새 상위 Client boundary나 새 의존성을 만들지 않는다.
- UI UX Pro Max의 progressive disclosure, fixed 요소 겹침 방지, 44px 이상 touch target, viewport별 검증 원칙만 적용한다.
- 검색 결과의 새 팔레트·Inter 교체·과장된 대형 타이포그래피·페이지 전환 animation은 사용하지 않는다.
- 시각 개선은 구조·배치·크기·semantic token으로 수행한다. 설명문·도움말·badge를 늘려 화면 역할을 설명하지 않는다.

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 대상 화면 UX 계약과 회귀 경계 고정 | 화면별 변경·불변 계약, baseline 검증, `task_174_stage1.md` | home·create·room·match 기존 테스트, lint, diff |
| 2 | 홈 고급 운영 메뉴와 설정 문구 정돈 | `resource-launcher.tsx`, `/create` 문구, 홈 계약 테스트, `task_174_stage2.md` | 기본 닫힘·keyboard disclosure·개발 중 문구·설정 단일 안내 |
| 3 | 현황·경기 화면 경량 정돈 | room shell·matrix·match table 최소 보정, `task_174_stage3.md` | 기존 표·상태·입력 링크, viewport·긴 이름·overflow |
| 4 | 세부 점수 입력·점수판 집중 재설계 | 입력 toolbar·compact score control·통합 점수판, 테스트, `task_174_stage4.md` | 저장·전환·fullscreen·touch·safe-area·winner-only 회귀 |
| 5 | 전체 화면 통합 UI 검증 | 승인 범위 내 최소 보정, `task_174_stage5.md` | 전체 test·lint·build, viewport·테마·zoom·clean 상태 |

## 화면별 UI 사양

### 홈 `/`

- 경기방 만들기 버튼은 계속 유일한 기본 primary action이다.
- 행사·대회 생성은 기본 닫힘의 native `details`/`summary` 고급 메뉴로 이동한다.
- summary 문구는 `행사·대회 만들기`, 상태 문구는 `개발 중`으로 고정한다.
- 고급 메뉴 내부에는 행사 이름·대회 이름 입력과 `행사 만들기`, `대회 만들기` 동작만 남긴다.
- `운영 단위`, `무엇을 만들까요?`, `독립 생성 · 연결 불변`, `자식 대회` 등 구현 중심 문구와 하단 장문 설명은 제거한다.
- Server Action, pending disable, 오류 `aria-live`, 실제 생성 동작은 유지한다. 개발 중 표시는 비활성 의미로 사용하지 않는다.

기본 상태:

    TTScore
    경기방 만들기

    ▸ 행사·대회 만들기                         개발 중

고급 메뉴를 연 상태:

    ▾ 행사·대회 만들기                         개발 중
      행사 이름                     행사 만들기
      대회 이름                     대회 만들기

### 설정 `/create`

- 레이아웃, 설정 control, 참가자 관리, 대진, 제출 구조는 변경하지 않는다.
- 상단 `설정을 마칠 때까지 방 번호와 공유 링크를 만들지 않습니다.`와 하단 Notice의 중복을 제거한다.
- 경기 시작 action 가까이에 `경기를 시작하면 방 번호와 공유 링크가 만들어집니다.` 한 문장만 남긴다.
- `지금 입력한 설정은 이 화면에서만 유지됩니다.` 같은 추가 설명은 확장하지 않는다.

### 현황 `/r/[roomCode]`

- 선수·순위 전환, matrix, 모바일 집계표, sticky 선수 열과 내부 가로 scroll 구조를 유지한다.
- page gutter, section gap, table header·row 시작선, cell border·surface·상태 대비를 기존 token 안에서 맞춘다.
- 완료·진행·대기 상태와 `결과 입력`/`결과 보기` accessible name을 유지한다.
- 긴 이름은 기존 `RoomMemberLabel`과 truncate 계약을 유지하고 page-level overflow를 만들지 않는다.
- 새 카드, 상태 설명문, legend, badge는 추가하지 않는다.

### 경기 `/r/[roomCode]/matches`

- semantic table, sticky match·result 열, 세트 mini card, 결과 입력·보기 동작과 정보 순서를 유지한다.
- 매치 번호·선수 pair·세트 스코어·결과 action의 정렬, cell padding, row surface를 현황표와 같은 밀도로 가볍게 맞춘다.
- 결과 action은 compact한 시각 크기를 유지하되 touch 환경의 조작 영역과 focus ring을 확보한다.
- 상태 판정, sort, set editor, 점수 저장 코드는 변경하지 않는다.

### 세부 점수 입력 `/r/[roomCode]/m/[matchIndex]`

    [돌아가기] [세트 선택 rail…………] [점수판]
    [오류·pending·유효성 상태 한 줄]

          선수 A                     선수 B
       [-1] [점수] [+1]     [-1] [점수] [+1]

    [좌우 교체] [서브 바꾸기]              [다음 세트]

- 상단에서 세트 선택 rail과 navigation·화면 utility를 분리해 desktop에서 겹치거나 rail을 압박하지 않게 한다.
- `돌아가기`와 `점수판`은 상단, 좌우·서브 교체는 하단 보조 action, `다음 세트`는 하단의 유일한 primary action으로 둔다.
- 현재의 큰 4:3 점수 입력 면을 줄여 숫자 칸이 화면 대부분을 차지하지 않게 한다.
- 숫자와 card의 시각 크기는 줄이되 점수 수정, ±1, keypad 호출의 실제 touch target은 44px 이상 유지한다.
- 두 선수 control은 같은 폭·baseline을 사용하고 중앙 구분자는 불필요한 폭을 점유하지 않는다.
- NumberKeypadDialog, 점수 증감, 서브 초기화·교체, 좌우 preference, 다음 세트 계산, save/sync model은 변경하지 않는다.
- fixed canvas는 `safe-area-inset-*`를 반영하고 portrait, 낮은 landscape, desktop에서 각 row가 서로 침범하지 않게 한다.

### 점수판 `/r/[roomCode]/m/[matchIndex]`

    [세트 결과 rail]                  [입력으로] [전체화면] [나가기]

    ┌────────────────────────────────────────────┐
    │ 선수 A             세트              선수 B │
    │   8                 1 : 0               6   │
    │ 서브 ●                                  ○    │
    └────────────────────────────────────────────┘

- 양쪽을 독립 card로 나누지 않고 하나의 통합 보드 surface, 중앙 기준선, 좌우 선수 영역으로 구성한다.
- 현재 point score를 가장 크게, 선수명과 set score를 다음 계층으로, serve 상태를 짧은 표식과 accessible text로 표현한다.
- 완료 경기나 읽기 링크에서는 기존 `setWinsForDisplay` fallback을, 진행 중 scoreboard에서는 현재 set point를 유지한다.
- 입력 복귀, fullscreen, 나가기 utility는 보드 밖 toolbar에 두어 점수와 겹치지 않게 한다.
- 화면에는 `읽기`, `쓰기`, `read-only`, `모드` 같은 내부 개념을 표시하지 않는다.
- 점수판에는 점수 수정, ±1, 좌우·서브 교체 같은 편집 control을 넣지 않는다.
- winner-only 화면은 기존 승자 선택·완료 결과 UX를 유지하고 공통 세트 rail 변경에 필요한 범위만 보정한다.

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `task_174.md`, `task_174_impl.md` | OK | 내부 계획 산출물 |
| 단계 보고서 | `mydocs/working/` | `task_174_stage{N}.md` | OK | 단계 소스·검증과 함께 커밋 |
| 최종 결과 보고 | `mydocs/report/` | `task_174_report.md` | OK | 모든 Stage 승인 후 작성 |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 공식 문서 변경 없음 |

## Stage 1 — 대상 화면 UX 계약과 회귀 경계 고정

### 산출물

신규:

- `mydocs/working/task_174_stage1.md`

수정:

- 없음

### 변경 내용

- 홈의 flat 행사·대회 form, `/create` 중복 안내, 현황·경기 표 구조, 세부입력의 상단 utility 결합·대형 점수 control·점수판 양쪽 card 구조를 baseline으로 기록한다.
- 불변 계약은 행사·대회 Server Action, create draft·제출, room tab·sort·matrix 상태, match save/sync·serve·fullscreen·winner-only 동작으로 고정한다.
- 동일 Next.js 16.2.10 설치본에서 확인한 App Router·Client boundary·form·CSS·접근성 문서 경로를 기록한다.
- Stage 1에서는 제품 소스·테스트·공식 문서를 수정하지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/event-competition-ui.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts tests/ui/winner-only-ux-acceptance.test.ts
pnpm lint
git diff --check
```

- baseline 테스트가 통과하고 event·competition 콘솔이 범위 밖임을 확인한다.
- 검증 후 `task-stage-report`로 보고서를 작성한다.

### 커밋

```text
Task #174 Stage 1: 대상 화면 UX 계약과 회귀 경계 고정
```

## Stage 2 — 홈 고급 운영 메뉴와 설정 문구 정돈

### 산출물

수정:

- `src/app/resource-launcher.tsx`
- `src/app/create/page.tsx`
- `src/app/create/create-room-setup.tsx`
- `tests/create-room-flow.test.ts`

신규:

- `tests/ui/home-advanced-menu.test.ts`
- `mydocs/working/task_174_stage2.md`

### 변경 내용

- `ResourceLauncher`의 form을 기본 닫힘 native `details`에 넣고 keyboard·screen reader가 기본 semantics로 열고 닫게 한다.
- summary에는 `행사·대회 만들기`와 `개발 중`만 표시하고 장식 badge를 늘리지 않는다.
- action·`useActionState`·pending·`aria-live`를 유지하면서 label과 button 문구를 사용자 동작에 맞춘다.
- 개발 내부 문구와 하단 관계 설명을 제거하고 행사·대회 콘솔 소스는 수정하지 않는다.
- `/create` 상단 중복 문구를 제거하고 제출 action 가까운 Notice에 단일 문장만 남긴다.
- 테스트는 default closed, summary text, 개발 중 상태, action 유지, 금지 문구 부재, 설정 안내 단일 노출을 확인한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/event-competition-ui.test.ts tests/ui/home-advanced-menu.test.ts
pnpm lint
git diff --check
```

수동 확인:

- 320px·375px·768px·1280px에서 닫힌 고급 메뉴가 경기방 만들기보다 먼저 읽히지 않는다.
- keyboard Enter·Space로 열고 닫을 수 있고 열린 form의 pending·error·생성 action이 유지된다.
- `/create`에서 방 번호·공유 링크 안내가 한 번만 보인다.

### 커밋

```text
Task #174 Stage 2: 홈 고급 운영 메뉴와 설정 문구 정돈
```

## Stage 3 — 현황·경기 화면 경량 정돈

### 산출물

수정 후보:

- `src/app/r/[roomCode]/_room/room-page.tsx`
- `src/app/r/[roomCode]/_room/room-page-header.tsx`
- `src/app/r/[roomCode]/_room/room-view-sections.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix-summary.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix-cell.tsx`
- `src/app/r/[roomCode]/_matches/room-matches.tsx`
- `src/app/r/[roomCode]/_matches/room-match-table.tsx`
- `src/app/r/[roomCode]/_matches/room-match-row.tsx`
- `tests/ui/room-access-ui.test.ts`

신규:

- `mydocs/working/task_174_stage3.md`

### 변경 내용

- room page·header의 gutter·gap·action alignment를 최소 보정하고 tab·sort·share 조건과 DOM 순서를 유지한다.
- matrix·모바일 집계표의 padding, border, sticky surface와 상태 대비를 같은 밀도로 맞춘다.
- 경기 table의 sticky 열, 선수 pair, set score·mini card, 결과 action을 같은 baseline에 맞춘다.
- compact action은 과장하지 않으면서 touch hit area와 focus-visible을 확보한다.
- 새 문구·카드·legend·badge, sort·상태 로직, set editor 동작은 변경하지 않는다.
- 실제 변경하지 않은 후보 파일은 단계 보고서의 변경 목록에서 제외한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/ui/room-access-ui.test.ts tests/ui/room-tabs.test.ts tests/ui/room-view-preferences.test.ts tests/domain/room/room-matrix-cell-display.test.ts tests/domain/room/room-matrix-cell-tone.test.ts tests/domain/match/room-match-display.test.ts
pnpm lint
git diff --check
```

수동 확인:

- 320px·375px·768px·1024px·1280px에서 page-level horizontal overflow가 없다.
- 긴 이름·많은 참가자·완료·진행·대기 상태에서 읽기 순서와 내부 scroll·sticky가 유지된다.
- 기존 동작을 설명하는 새 문장이 추가되지 않는다.

### 커밋

```text
Task #174 Stage 3: 현황과 경기 화면 경량 정돈
```

## Stage 4 — 세부 점수 입력·점수판 집중 재설계

### 산출물

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/ui/room-access-ui.test.ts`

수정 후보:

- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-layout.tsx`
- `tests/ui/winner-only-ux-acceptance.test.ts`
- `tests/ui/scoreboard-fullscreen.test.ts`

신규:

- `tests/ui/detailed-score-ux.test.ts`
- `mydocs/working/task_174_stage4.md`

### 변경 내용

- `MatchSetStrip`의 rail과 utility를 분리해 입력·점수판·winner-only가 필요한 control만 배치하게 한다.
- 입력 화면을 상단 navigation·rail·점수판 전환, 상태 한 줄, compact score control, 하단 보조 action·다음 세트로 재구성한다.
- `ScoreSide`의 큰 aspect 4:3 score button을 축소하고 score·±1 control을 같은 작업 묶음으로 정렬한다.
- 좌우·서브 교체는 보조 action, 다음 세트는 primary action으로 분리하고 desktop·낮은 landscape 겹침을 제거한다.
- `MatchReadOnlyScreen`은 통합 점수판 surface에서 선수명·현재 point·set score·serve를 계층적으로 표시한다.
- `viewMode`는 로컬 UI 상태로 유지하고 access·저장 권한은 변경하지 않는다.
- `scoreboardPointScore`, `setWinsForDisplay`, `matchServeDisplay`, fullscreen hook과 도메인 model을 유지한다.
- input·scoreboard canvas에 safe-area를 반영하고 back fallback·fullscreen unavailable·exit 동작을 유지한다.
- winner-only는 공통 rail 변경에 필요한 최소 보정만 한다.
- 새 테스트는 전환 문구, 점수판의 편집 control 부재, toolbar 분리, 점수·set·serve semantics와 winner-only 회귀를 확인한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-input-sets-model.test.ts tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/domain/match/score-keypad.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts tests/ui/winner-only-ux-acceptance.test.ts
pnpm lint
git diff --check
```

수동 확인:

- 점수 직접 수정, ±1, 좌우 교체, 서브 교체, 다음 세트, 저장·재진입을 실행한다.
- 입력 → 점수판 → fullscreen → 입력 복귀에서 현재 세트·점수·서브가 유지된다.
- 320×568, 375×667, 568×320, 768px, 1280px에서 control 겹침·가림이 없다.
- 점수판은 선수·점수·set·serve 중심으로 읽히고 입력 control은 표시되지 않는다.
- view access·완료 경기 fallback과 winner-only가 회귀하지 않는다.

### 커밋

```text
Task #174 Stage 4: 세부 점수 입력과 점수판 재설계
```

## Stage 5 — 전체 화면 통합 UI 검증

### 산출물

신규:

- `mydocs/working/task_174_stage5.md`

수정:

- Stage 2~4 검증에서 발견된 승인 범위 안의 최소 보정 파일만 수정한다.

### 변경 내용

- 홈·설정·현황·경기·세부입력·점수판을 하나의 흐름으로 확인한다.
- light·dark·blue·mono, keyboard, 200% zoom, reduced-motion, portrait·landscape·desktop을 검증한다.
- 행사·대회 콘솔 파일 무변경과 홈의 고급 진입만 바뀐 사실을 diff로 확인한다.
- visible copy를 목록화해 승인된 최소 문구와 필수 상태·오류 외 설명이 없는지 검토한다.
- 포트 10174에서 dev 또는 production server를 실행하고 검증 후 종료한다. 점유 중이면 다른 포트로 전환하지 않는다.
- 범위 밖 수정이 필요하면 Stage 5에 흡수하지 않고 계획 보정 승인을 요청한다.

### 검증

```bash
pnpm test
pnpm lint
pnpm build
git diff --check
git diff --exit-code origin/main...HEAD -- ':(literal)src/app/event-console.tsx' ':(literal)src/app/competition-console.tsx' ':(literal)src/app/e/[eventCode]/page.tsx' ':(literal)src/app/c/[competitionCode]/page.tsx'
git status --short
```

브라우저 시나리오:

1. 홈에서 경기방 만들기가 기본 action이고 행사·대회 고급 메뉴가 닫혀 있는지 확인한다.
2. 고급 메뉴를 keyboard로 열고 개발 중 상태, form과 기존 action을 확인한다.
3. `/create` 안내가 한 번만 보이며 기존 설정·경기 시작 흐름이 유지되는지 확인한다.
4. 긴 이름·많은 참가자 room의 현황·경기에서 내부 scroll과 상태·입력 링크를 확인한다.
5. detailed 입력에서 점수·서브·좌우·세트 진행과 desktop·landscape 겹침 부재를 확인한다.
6. 점수판·fullscreen에서 점수판형 계층, 입력 복귀, view access·완료 fallback을 확인한다.
7. winner-only와 행사·대회 콘솔 진입이 회귀하지 않았는지 smoke test한다.

### 커밋

```text
Task #174 Stage 5: 전체 화면 통합 UI 검증
```

## 검증 공통 규칙

- 현재 worktree에 `node_modules`가 없으면 Stage 1 시작 전에 lockfile을 유지한 채 의존성을 복원하고 `node_modules/next/dist/docs/`의 동일 문서를 다시 확인한다. 의존성 버전은 변경하지 않는다.
- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행하고 실패한 검증은 완료로 처리하지 않는다.
- 각 Stage 완료 시 `task-stage-report`로 보고서를 작성하고 단계 소스와 같은 커밋에 포함한다.
- Stage 승인 없이 다음 Stage의 소스 수정·검증을 시작하지 않는다.
- 로컬 서버는 검증 후 종료하고 종료 결과를 단계 보고서에 기록한다.
- 모든 Stage 승인 후 최종 결과 보고와 PR 게시 절차는 `task-final-report`로 진행한다.

Task #174 계산 포트:

```bash
pnpm dev -p 10174
pnpm start -p 10174
```

## 커밋

- Stage 1: `Task #174 Stage 1: 대상 화면 UX 계약과 회귀 경계 고정`
- Stage 2: `Task #174 Stage 2: 홈 고급 운영 메뉴와 설정 문구 정돈`
- Stage 3: `Task #174 Stage 3: 현황과 경기 화면 경량 정돈`
- Stage 4: `Task #174 Stage 4: 세부 점수 입력과 점수판 재설계`
- Stage 5: `Task #174 Stage 5: 전체 화면 통합 UI 검증`

## 단계 의존성

- 각 Stage는 직전 Stage의 검증·보고서 승인 후 진행한다.
- 최종 결과 보고와 PR 게시는 Stage 5 보고서 승인 뒤에만 진행한다.

## 위험과 대응

- **고급 메뉴 과강조**: 기본 닫힘 native disclosure와 짧은 summary만 사용한다.
- **설정 범위 확대**: `/create`는 두 안내를 한 문장으로 합치는 변경 외 layout·control을 수정하지 않는다.
- **현황·경기 과잉 재설계**: semantic table·matrix·sticky·정보 순서를 불변 계약으로 둔다.
- **입력 control 겹침**: rail, navigation, score, utility, progress action을 별도 grid row로 분리하고 landscape·desktop을 검증한다.
- **점수판과 입력 재결합**: 점수판에는 edit handler를 전달하지 않고 전환·fullscreen·나가기만 허용한다.
- **공통 rail 파급**: winner-only 사용처와 acceptance test를 함께 확인한다.
- **설명문 과잉**: Stage 5에서 visible copy diff를 별도 검토한다.
- **행사·대회 범위 누출**: 콘솔 파일 무변경 검증을 Stage 5에 포함한다.

## 승인 요청 사항

- 홈은 native `details` 기반 기본 닫힘 고급 메뉴와 최소 문구로 구현하는 방향
- `/create`는 `경기를 시작하면 방 번호와 공유 링크가 만들어집니다.` 한 문장만 남기는 방향
- 현황·경기는 기존 semantic table·matrix·정보 순서를 보존하는 경량 보정 범위
- 세부입력은 상단 탐색·중앙 compact 입력·하단 보조/진행 action으로 재배치하고 점수판은 통합 보드로 분리하는 방향
- Stage 1~5 산출물, 검증 명령, viewport 시나리오와 커밋 메시지
- 행사·대회 콘솔, 도메인·Server Action·Realtime·점수 계산 계약과 공식 문서를 변경하지 않는 범위

이 구현계획서가 승인되면 Stage 1의 baseline 검증과 단계 보고서 작성부터 시작한다.
