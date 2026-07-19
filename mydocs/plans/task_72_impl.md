# Task #72 구현계획서

수행계획서: [`task_72.md`](task_72.md)
GitHub Issue: [#72](https://github.com/kdm1jkm/ttscore/issues/72)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 일반 전체화면 경로 제거 | 경기방·세부점수·승자 입력의 기존 전체화면 UI 및 F11 처리 제거 | 잔여 경로 검색, 접근 UI 테스트, lint |
| 2 | 실시간 점수판과 모바일 전체화면 구현 | 편집/점수판 표시 상태, 모바일 전용 Fullscreen API와 wake lock | 순수 판정 테스트, 점수판 UI·상태 수동 확인, lint·테스트 |
| 3 | 실시간·반응형 통합 검증 | 두 세션 동기화, 모바일·가로·데스크톱 검증과 회귀 보완 | 전체 테스트, build, 수용 기준 검색·수동 확인 |

## 착수 전 게이트

- 현재 `node_modules/next/dist/docs/`가 없으므로 Stage 1 소스 수정 전에 `pnpm install --frozen-lockfile`로 잠금파일을 변경하지 않고 의존성을 준비한다.
- 설치 후 `node_modules/next/dist/docs/`에서 Client Component 경계와 상태·브라우저 API 사용에 관련된 Next.js 16 가이드를 찾아 읽는다.
- 번들 문서의 규칙이 현재 3개 Client Component 진입점 또는 브라우저 API 설계와 충돌하면 소스를 수정하지 않고 구현계획 변경 승인을 요청한다.
- 각 Stage에서 `task-stage-report` 스킬을 사용해 검증·단계 보고서·단계 커밋을 묶고 다음 Stage 승인 게이트에서 멈춘다.

## 문서 위치 확인

수행계획서의 판단과 동일하게 제품 문서는 변경하지 않는다. Task #72 계획·단계·최종 보고만 기존 Hyper-Waterfall 산출물 폴더에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| Task #72 계획·단계·최종 보고 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | `task_72*` 작업 산출물 | OK | 사용자 공개 문서가 아니라 승인·구현·검증 기록이다. |

## UI 방향

- 대상은 탁구 경기 진행자가 한 기기를 세워 두고 멀리서 점수를 읽는 점수판이다. 화면의 단일 임무는 현재 선수와 세트 결과를 즉시 식별하게 하는 것이다.
- 기존 TTScore 색상 토큰, 폰트, 카드 경계를 유지한다. 새 팔레트·서체·장식·애니메이션을 추가하지 않는다.
- 점수판의 시각적 중심은 현재 읽기 전용 화면이 가진 선수명과 큰 세트 점수다. 편집 조작은 모두 제거하고 세트 strip은 결과 맥락만 전달하는 비활성 표시로 유지한다.
- 편집 화면의 `점수판으로 전환`과 점수판의 `점수 입력으로 돌아가기`를 명시적인 텍스트 동작으로 제공한다. 아이콘만으로 두 상태의 차이를 표현하지 않는다.
- 모바일 전체화면은 점수판 보조 동작으로만 작게 배치한다. 데스크톱과 일반 입력 화면에서는 노출하지 않아 브라우저 기본 F11과 경쟁하지 않게 한다.
- 이 작업의 특징적인 한 가지 요소는 입력 UI와 동일한 실시간 데이터가 편집 조작 없이 큰 점수판으로 즉시 전환되는 것이다. 별도 장식보다 상태 전환의 명료함과 원거리 가독성에 집중한다.

## Stage 1 — 일반 전체화면 경로 제거

### 산출물

수정:

- `src/app/r/[roomCode]/_room/room-client.tsx`
- `src/app/r/[roomCode]/_room/room-page-header.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `tests/room-access-ui.test.ts`

삭제:

- `src/app/r/[roomCode]/_room/room-status-view.tsx`
- `src/lib/use-fullscreen-wake-lock.ts`

단계 문서:

- `mydocs/working/task_72_stage1.md`

### 변경 내용

- 경기방 클라이언트의 전체화면 탭 상태·훅·상태 전용 분기를 제거하고 일반 `RoomTabContent` 실시간 흐름만 유지한다.
- 경기방 헤더의 전체화면 props와 버튼을 제거하되 탭·정렬·공유·경기 운영 배치는 유지한다.
- 세부점수의 입력 및 기존 `view`/완료 읽기 전용 화면에서 전체화면 props와 버튼을 제거한다.
- 승자 입력과 승자 입력의 기존 읽기 전용 화면에서 전체화면 훅과 버튼을 제거한다. 승자 입력에는 점수판 모드를 추가하지 않는다.
- 공용 훅 삭제로 앱 전용 F11 `preventDefault`, 일반 Fullscreen API 호출, 일반 전체화면 wake lock 경로를 함께 제거한다.
- `room-status-view.tsx` 삭제에 맞춰 접근 UI source contract 테스트를 갱신하고 편집/읽기 전용 공유·조작 경계를 유지한다.

### 검증

```bash
rg -n "useFullscreenWakeLock|StatusOnlyView|fullscreenTab|onFullscreenOpen|fullscreenAvailable|onToggleFullscreen|event\.key !== \"F11\"" src tests
rg -n "requestFullscreen|exitFullscreen|fullscreenElement|fullscreenchange|wakeLock" src tests
pnpm test -- tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

- 두 검색은 Stage 1 종료 시 빈 출력이어야 한다. Stage 2에서 점수판 전용 경로를 새로 추가한다.
- 경기방의 탭·정렬·공유, 세부점수 입력, 승자 입력, 기존 읽기 전용 접근이 전체화면 없이 유지되는지 확인한다.

### 커밋

```text
Task #72 Stage 1: 일반 전체화면 경로 제거
```

## Stage 2 — 실시간 점수판과 모바일 전체화면 구현

### 산출물

신규:

- `src/lib/use-scoreboard-fullscreen.ts`
- `tests/scoreboard-fullscreen.test.ts`
- `mydocs/working/task_72_stage2.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/room-access-ui.test.ts`

### 변경 내용

- 편집 가능한 세부점수 클라이언트에 메모리 내 `input`/`scoreboard` 표시 상태를 추가한다. 권한, URL, `useMatchInputSets`, `useMatchScoreSync`, 좌우 교체 선호는 같은 인스턴스에서 유지한다.
- 편집 화면에 `점수판으로 전환` 텍스트 동작을 추가한다. 이 함수는 표시 상태만 바꾸며 Fullscreen API를 호출하지 않는다.
- 점수판 상태는 기존 `MatchReadOnlyScreen`의 선수명·세트 결과·큰 세트 점수 표현을 재사용하고, 세트 선택·좌우 교체·점수 증감·직접 입력 핸들러를 전달하지 않는다.
- 점수판에는 `점수 입력으로 돌아가기`를 제공한다. 전체화면 중 복귀할 때는 앱 전체화면을 먼저 정리하되 점수판과 전체화면 상태 자체는 별도로 관리한다.
- `use-scoreboard-fullscreen.ts`에 터치 중심 환경 판정, Fullscreen API 지원·현재 상태, 진입·해제, wake lock 수명주기를 캡슐화한다. F11 이벤트 리스너는 추가하지 않는다.
- 모바일 대상은 `(hover: none) and (pointer: coarse)` 결과와 Fullscreen API 지원을 함께 만족할 때로 한정한다. 판정 로직은 브라우저 객체 없이 테스트 가능한 순수 함수로 분리한다.
- Fullscreen API 요청 실패·거부는 버튼 지원 상태 또는 오류 처리에만 반영하고 `scoreboard` 표시 상태는 유지한다.
- wake lock은 `scoreboard && 모바일 대상 && isFullscreen && document.visibilityState === "visible"` 조건에서만 요청하고, 조건 해제·release 이벤트·unmount에서 정리한다.
- 기존 `view` 접근, 종료된 경기, 승자 입력에는 점수판 전환과 모바일 전체화면 버튼을 노출하지 않는다.

### 검증

```bash
pnpm test -- tests/scoreboard-fullscreen.test.ts tests/room-access-ui.test.ts tests/match-score-sync-model.test.ts tests/match-input-sets-model.test.ts
rg -n "F11|preventDefault" src/lib/use-scoreboard-fullscreen.ts src/app/r/[roomCode]
rg -n "requestFullscreen|exitFullscreen|fullscreenElement|fullscreenchange|wakeLock" src
pnpm lint
git diff --check
```

- F11 검색은 빈 출력이어야 하고 Fullscreen API 검색은 점수판 전용 훅과 승인된 점수판 연결 경로에만 있어야 한다.
- 점수판 전환 시 Fullscreen API가 호출되지 않으며 편집 조작이 렌더링되지 않는지 확인한다.
- 데스크톱 점수판에는 전체화면 버튼이 없고 모바일 지원 환경에서만 진입·해제 버튼이 나타나는지 확인한다.
- 진입 실패·거부·브라우저 전체화면 해제 후에도 점수판이 유지되고, 입력 복귀 후 기존 권한·점수·좌우 상태로 편집되는지 확인한다.

### 커밋

```text
Task #72 Stage 2: 실시간 점수판과 모바일 전체화면 구현
```

## Stage 3 — 실시간·반응형 통합 검증

### 산출물

신규:

- `mydocs/working/task_72_stage3.md`

수정 후보:

- Stage 1~2 산출물 중 통합 검증에서 발견된 이슈 #72 범위의 회귀 파일
- 관련 테스트 파일

### 변경 내용

- 편집 링크와 동일한 편집 권한을 가진 두 브라우저 세션을 열어 한쪽 입력 변경이 다른 쪽 점수판에 실시간 반영되는지 확인한다.
- 점수, 세트 진행, 경기방 완료 이벤트와 reconnect/recovery 이후 점수판이 최신 상태를 유지하는지 확인한다.
- 점수판에서 입력 화면으로 돌아간 뒤 최신 상태로 편집·저장할 수 있는지 확인한다.
- 데스크톱, 모바일 세로·가로, 520px 이하 높이에서 선수명·큰 점수·세트 strip·복귀/전체화면 조작의 가독성과 overflow를 확인한다.
- `frontend-design` 검토 기준에 따라 기존 TTScore 토큰과 정보 위계를 유지하고, 불필요한 장식·아이콘·동작이 추가되지 않았는지 최종 비평한다.
- 수용 기준 전체 검색, lint, 전체 테스트, production build를 수행하고 범위 내 회귀만 보완한다.

### 검증

```bash
rg -n "F11|useFullscreenWakeLock|StatusOnlyView|room-status-view" src tests
rg -n "전체화면|requestFullscreen|exitFullscreen|fullscreenElement|fullscreenchange|wakeLock" src tests
pnpm lint
pnpm test
pnpm build
git diff --check
```

- 첫 검색은 빈 출력이어야 한다.
- 두 번째 검색은 모바일 점수판 전용 전체화면 구현·테스트와 승인된 문구에만 일치해야 한다.
- 이슈 #72의 수용 기준과 검증 기준을 단계 보고서에서 항목별로 대조한다.

### 커밋

```text
Task #72 Stage 3: 실시간 점수판 통합 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행하며 실패한 검증은 완료로 처리하지 않는다.
- Stage 1 종료 시 일반 전체화면 경로가 완전히 제거되고, Stage 2에서 모바일 점수판에 한정된 경로만 다시 추가되어야 한다.
- 소스 수정 전 Next.js 16 번들 문서 확인 결과를 Stage 1 보고서에 기록한다.
- Fullscreen API·wake lock 자동 테스트가 실제 브라우저 차이를 모두 대체하지 않으므로 Stage 2와 Stage 3에서 지원·미지원 모바일 및 데스크톱 수동 확인을 남긴다.
- 문서 위치, 점수 저장 프로토콜, 접근 권한, URL을 바꿔야 하면 구현을 멈추고 계획 변경 승인을 요청한다.

## 커밋

- 단계 소스와 `mydocs/working/task_72_stage{N}.md`를 함께 커밋한다.
- 커밋 메시지는 계획된 `Task #72 Stage {N}: ...` 형식을 사용한다.
- 구현계획서 승인 전에는 Stage 1 소스나 Next.js 의존성 상태를 변경하지 않는다.

## 단계 의존성

- Stage 1은 구현계획서 승인과 Next.js 16 번들 문서 확인 후 시작한다.
- Stage 2는 Stage 1의 검증·보고서 승인 후 시작한다.
- Stage 3은 Stage 2의 검증·보고서 승인 후 시작한다.

## 위험과 대응

- **최신 main 구조 변경**: rebase 후 `_room` 경로로 이동한 현행 구조를 수행계획서와 본 계획에 반영했다. Stage 착수 전 경로와 import를 다시 확인한다.
- **모바일 판정 오차**: 터치 중심 미디어 쿼리와 API 지원을 함께 사용하고 터치 노트북·모바일·데스크톱에서 버튼 노출을 수동 확인한다.
- **Fullscreen API 실패**: 요청 결과가 점수판 표시 상태를 바꾸지 않게 하고 미지원·거부·브라우저 해제를 별도 상태로 처리한다.
- **wake lock 누수**: 점수판·전체화면·가시성 세 조건과 effect cleanup을 단일 훅에서 관리하고 release 이벤트를 반영한다.
- **원격 완료와 입력 복귀 충돌**: `view` 접근과 완료 상태를 편집/점수판 표시 상태보다 우선하는 읽기 전용 조건으로 유지하고 원격 완료 시나리오를 검증한다.
- **UI 조작 혼동**: 점수판 전환과 전체화면을 텍스트와 배치로 구분하고 자동 연쇄 호출을 금지한다.

## 승인 요청 사항

- Stage 1에서 기존 일반 전체화면 경로를 완전히 제거한 뒤 Stage 2에서 모바일 점수판 전용 경로만 추가하는 순서
- 세부점수 클라이언트의 기존 실시간 상태를 단일 진실 원천으로 재사용하고 `input`/`scoreboard`만 로컬 표시 상태로 두는 설계
- 모바일 판정을 `(hover: none) and (pointer: coarse)`와 Fullscreen API 지원의 조합으로 고정하는 기준
- 기존 토큰·폰트·읽기 전용 점수 표현을 유지하고 두 전환 동작만 명시적인 텍스트로 제공하는 UI 방향
- 3개 Stage의 산출물, 검증 명령, 커밋 메시지와 각 Stage 승인 게이트
