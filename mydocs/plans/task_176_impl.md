# Task #176 구현계획서 — 모바일 현황 테이블의 복귀 후 너비 불일치 수정

수행계획서: [`task_176.md`](task_176.md)
GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 경로별 재현과 너비 계약 확정 | 경로별 geometry·scroll 비교, 원인과 최소 수정 경계 | 직접 진입·복귀·새로고침 브라우저 비교, 관련 UI 테스트 |
| 2 | 최소 수정과 표적 회귀 방어 | 원인 레이어 수정, 모바일 너비 계약 테스트 | 표적 테스트, `pnpm lint`, 브라우저 회귀 |
| 3 | 모바일 통합 검증과 최소 보정 | 대표 viewport 통합 확인, 전체 회귀 검증 | `pnpm lint`, `pnpm test`, `pnpm build`, production 시나리오 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_176.md`, `mydocs/plans/task_176_impl.md` | OK | 구현 전 승인 범위와 단계 계약이다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_176_stage1.md` ~ `task_176_stage3.md` | OK | 단계별 원인·변경·검증 근거다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_176_report.md` | OK | 전체 수용 기준과 잔여 위험 기록이다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 국소 UI 결함 수정으로 공식 제품 문서를 변경하지 않는다. |

## Stage 1 — 경로별 재현과 너비 계약 확정

### 산출물

신규:

- `mydocs/working/task_176_stage1.md`

확인 대상:

- `src/app/r/[roomCode]/_room/room-page.tsx`
- `src/app/r/[roomCode]/_room/room-client.tsx`
- `src/app/r/[roomCode]/_room/room-view-sections.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `node_modules/next/dist/docs/`의 App Router navigation·Client Component 문서

### 변경 내용

- 동일한 경기방 fixture에서 현황 직접 진입, matrix의 세부 입력 진입 후 `history.back()` 복귀, 새로고침을 순서대로 실행한다.
- 각 경로에서 viewport·document·`Shell`·panel body·tab content·matrix wrapper·table의 `left`, `right`, `width`, computed `min-width`/`max-width`, `scrollWidth`를 기록한다.
- 320px·375px·390px portrait, 620px/621px 경계, 대표 휴대전화 landscape에서 최초로 달라지는 레이어를 식별한다.
- 문서 가로 overflow, 브라우저 scroll restoration, fixed match 화면의 unmount 후 상태를 구분한다.
- 원인과 최소 수정 파일, 표적 회귀 테스트의 관찰 가능한 계약을 Stage 1 보고서에 고정한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-tabs.test.ts
git diff --check
```

수동 검증:

- 개발 서버는 `pnpm dev -p 10176`으로 실행한다.
- 직접 진입 → 세부 입력 → 돌아가기 → 새로고침의 geometry와 document scroll width를 비교한다.
- 검증 후 개발 서버와 local Supabase를 종료하고 결과를 기록한다.

### 커밋

```text
Task #176 Stage 1: 모바일 현황 너비 불일치 원인 확정
```

## Stage 2 — 최소 수정과 표적 회귀 방어

### 산출물

신규:

- `mydocs/working/task_176_stage2.md`
- 필요 시 `tests/ui/room-mobile-layout.test.ts`

수정 후보:

- Stage 1에서 최초 차이 레이어로 확인된 `src/app/r/[roomCode]/_room/room-page.tsx`, `room-client.tsx`, `room-view-sections.tsx`, `src/app/r/[roomCode]/_matrix/room-matrix.tsx` 중 최소 파일
- 복귀 lifecycle이 원인으로 확인된 경우에만 `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`, `winner-only-match-input.tsx`
- 관련 기존 `tests/ui/` 테스트

### 변경 내용

- 경기방 `Shell`의 모바일 바깥 gutter와 matrix wrapper의 내부 가로 overflow 책임이 모든 진입 경로에서 동일하도록 원인 레이어만 수정한다.
- grid/flex 자식의 intrinsic minimum이 원인이면 필요한 상위 경계에 `min-w-0` 또는 동등한 명시적 너비 계약을 배치한다.
- route 복원 상태가 원인이면 기존 이전 화면 복귀 의미를 보존하면서 layout 또는 scroll 상태 lifecycle만 교정한다.
- 전역 `body` overflow 차단, table 데이터 너비 강제 축소, 경로별 viewport 상수는 사용하지 않는다.
- 직접 진입·복귀·새로고침에 동일한 class·너비 소유권이 적용되는 관찰 가능한 계약을 테스트한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-tabs.test.ts tests/ui/room-mobile-layout.test.ts
pnpm lint
git diff --check
```

수동 검증:

- `pnpm dev -p 10176`에서 Stage 1과 동일한 경로·viewport geometry를 다시 측정한다.
- matrix 내부 가로 스크롤, sticky 선수 열, keyboard focus, detailed·winner-only 복귀를 확인한다.
- 검증 후 서버를 종료한다.

### 커밋

```text
Task #176 Stage 2: 모바일 현황 너비 계약 일관화
```

## Stage 3 — 모바일 통합 검증과 최소 보정

### 산출물

신규:

- `mydocs/working/task_176_stage3.md`

수정:

- Stage 2 변경 파일 중 대표 viewport 통합 검증에서 승인된 수용 기준을 벗어나는 경우에만 최소 보정
- 필요한 경우 관련 `tests/ui/` 테스트의 경계값 보강

### 변경 내용

- 320px·375px·390px portrait, 620px/621px 경계, 667×375 및 동급 landscape, 768px, 200% 확대에서 직접 진입·복귀·새로고침을 비교한다.
- 바깥 gutter, matrix wrapper 너비, document horizontal overflow, matrix internal scroll, sticky 선수 열을 확인한다.
- detailed·winner-only 입력의 돌아가기와 기존 점수 저장·Realtime·table semantics가 회귀하지 않았는지 확인한다.
- 전체 자동 검증과 production 서버 시나리오를 수행하고 서버·local Supabase 종료를 기록한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

production 수동 검증:

- `pnpm local:final -- 176`으로 build 후 `pnpm start -p 10176` 흐름을 실행한다.
- Stage 1의 직접 진입·복귀·새로고침 시나리오를 대표 portrait·landscape에서 확인한다.
- 검증 후 앱과 `ttscore-local-final-176` local Supabase가 종료되었는지 확인한다.
- 포트 `10176`이 점유 중이면 다른 포트로 전환하지 않는다.

### 커밋

```text
Task #176 Stage 3: 모바일 현황 복귀 회귀 검증 완료
```

## Stage 4 — production CSP 기준 재진단과 계획 정정

### 산출물

신규:

- `mydocs/working/task_176_stage4.md`

수정:

- `mydocs/plans/task_176_impl.md`

### 변경 내용

- 기존 Stage 1~3의 `html min-width` 원인 판정이 사용자 환경의 실제 증상을 해결하지 못했음을 기록한다.
- production CSP가 서버 렌더링된 matrix 인라인 CSS 변수를 차단하지만 client navigation에서는 React가 같은 변수를 다시 적용하는 차이를 직접 진입·복귀·새로고침으로 분리 측정한다.
- Task #176은 matrix 너비 불일치의 직접 수정까지만 수행하고, 저장소 전체 동적 UI 계산 규칙과 competition console 정리는 후속 Task #182로 분리한다.
- CSP를 완화하지 않고 matrix의 참가자 수 기반 너비만 정적 CSS/Tailwind functional utility로 옮기는 수정 경계를 확정한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/http/content-security-policy.test.ts
git diff --check
```

수동 검증:

- production `local:final`에서 5명 경기방을 생성하고 390px 모바일 조건의 직접 진입·세부 입력 복귀·새로고침 table computed width와 CSS 변수를 비교한다.
- 검증 후 포트 `10176`과 `ttscore-local-final-176` 컨테이너를 정리한다.

### 커밋

```text
Task #176 Stage 4: production CSP 기준 원인 정정
```

## Stage 5 — CSP 안전한 matrix 너비 전환과 최종 재검증

### 산출물

신규:

- `mydocs/working/task_176_stage5.md`

수정:

- `src/app/globals.css`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix-view-data.ts`
- `tests/ui/room-mobile-layout.test.ts`
- `tests/domain/room/room-matrix-view-data.test.ts`
- `mydocs/report/task_176_report.md`

### 변경 내용

- React `style` 속성으로 주입하던 matrix 너비 CSS 변수를 제거한다.
- 참가자 수를 유한한 Tailwind functional utility class로 전달하고, 기존 comfort/min/wide 공식을 정적 stylesheet에서 계산한다.
- matrix 내부 overflow, sticky 선수 열, 기존 mobile/desktop 너비 공식과 table semantics를 유지한다.
- production CSP를 변경하거나 `unsafe-inline` 계열을 추가하지 않는다.
- 기존 최종보고서의 오진 결론과 수용 기준 결과를 실제 원인·수정·재검증 값으로 교체하고 Task #182를 일반화 후속 작업으로 연결한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/domain/room/room-matrix-view-data.test.ts tests/http/content-security-policy.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

production 수동 검증:

- `pnpm local:final -- 176`으로 production 서버와 격리된 local Supabase를 기동한다.
- 5명 detailed 경기방에서 직접 진입·세부 입력 복귀·새로고침의 table width, CSS 변수, wrapper 내부 scroll, document width를 비교한다.
- 대표 portrait·landscape와 620px/621px 경계를 확인하고 서버·컨테이너를 종료한다.

### 커밋

```text
Task #176 Stage 5: matrix 너비를 CSP 안전한 정적 CSS로 전환
```

## Stage 6 — 모바일 여백 보존 기준 정정

### 산출물

신규:

- `mydocs/working/task_176_stage6.md`

수정:

- `mydocs/plans/task_176_impl.md`
- `src/app/globals.css`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- `tests/ui/room-mobile-layout.test.ts`
- `mydocs/report/task_176_report.md`

### 변경 내용

- Stage 5가 복귀 후 넓어진 table width를 기준으로 세 경로를 맞춘 판단을 무효화한다.
- 모바일 기준은 `table width === matrix wrapper client width`로 두고 Shell이 제공하는 좌우 gutter가 항상 보이게 한다.
- 960px 미만 table에서 참가자 수 기반 minimum width를 제거하고 `w-full min-w-0`과 정적 `.matrix-responsive-layout` fixed layout으로 부모 content box 안에 맞춘다.
- table auto layout과 명시적인 participant column width는 `min-[960px]`에서만 복원한다.
- 참가자 수 기반 정적 CSS utility는 `min-[960px]` desktop comfort/wide minimum에만 사용해 Task #177의 desktop 의도와 병합 가능한 경계를 유지한다.
- 모바일 direct·returned·reloaded에서 matrix wrapper와 document의 horizontal overflow가 모두 없어야 한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/http/content-security-policy.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

production 수동 검증:

- `pnpm local:final -- 176`과 5명 detailed 경기방에서 320·390·620·621·667×375·768·1000px를 확인한다.
- 960px 미만의 direct·returned·reloaded에서 table width와 wrapper client width가 같고 Shell 좌우 gutter가 유지되며 document·wrapper horizontal overflow가 없는지 측정한다.
- 1000px에서 desktop wide minimum과 aggregate column 표시가 유지되는지 확인한다.
- 검증 후 앱·Edge session·`ttscore-local-final-176` local Supabase를 종료한다.

### 커밋

```text
Task #176 Stage 6: 모바일 현황 여백을 일관되게 유지
```

## Stage 7 — 바깥 여백과 표 내부 여백을 함께 보존

### 산출물

신규:

- `mydocs/working/task_176_stage7.md`

수정:

- `mydocs/plans/task_176_impl.md`
- `src/app/globals.css`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- `tests/ui/room-mobile-layout.test.ts`
- `mydocs/report/task_176_report.md`

### 변경 내용

- Stage 6이 table을 wrapper 폭으로 강제 압축해 셀 내부 여백과 가독성을 없앤 결론을 무효화한다.
- `Shell`의 바깥 좌우 gutter는 모든 경로에서 유지한다.
- matrix table은 참가자 수 기반 mobile minimum width와 참가자 열 너비를 정적 CSS로 복원해 이름·점수 셀이 답답하게 눌리지 않게 한다.
- viewport보다 넓은 table은 문서가 아니라 matrix wrapper만 `overflow-x-auto`로 스크롤한다.
- 긴 참가자 이름은 지정된 열 안에서 말줄임하되 table semantics, sticky 선수 열, 실제 경기 입력 링크와 focus 표시를 유지한다.
- 직접 진입·복귀·새로고침의 Shell gutter, wrapper client width, table width, wrapper scroll width가 상태별로 같아야 한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/http/content-security-policy.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

production 수동 검증:

- 5명 detailed 경기방에서 320·390·620·621·667×375·768·1000px의 direct·returned·reloaded를 비교한다.
- 320·390px에서 Shell 좌우 gutter가 유지되고 table이 최소 `404px`를 확보하며 wrapper 내부 scroll만 존재하는지 확인한다.
- 620px 이상에서 사용 가능한 폭에 따라 table이 자연스럽게 확장되고 desktop aggregate 열이 유지되는지 확인한다.
- 이름·점수·입력 링크가 압축형 Stage 6보다 읽기 좋고 focus·sticky·table semantics가 유지되는지 실제 렌더링으로 확인한다.

### 커밋

```text
Task #176 Stage 7: 모바일 현황표의 여백과 가독성을 복원
```

## Stage 8 — 참가자 수에 맞춘 모바일 표 비례 폭

### 산출물

신규:

- `mydocs/working/task_176_stage8.md`

수정:

- `mydocs/plans/task_176_impl.md`
- `src/app/globals.css`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- `tests/ui/room-mobile-layout.test.ts`
- `mydocs/report/task_176_report.md`

### 변경 내용

- Stage 7이 모든 참가자 수에서 desktop comfort width를 사용해 2명 표도 모바일 card 대부분을 채운 문제를 정정한다.
- 참가자 수 기반 mobile preferred width를 정적 CSS utility에 별도로 정의한다.
- 620px 이하에서는 table width를 `min(100%, mobile preferred width)`로 두고 최소 셀 폭보다 작아지지 않게 한다.
- 390px에서 2명 표는 약 `244px`, 3명 표는 약 `328px`로 가운데 정렬하고, 5명 표는 최소 `404px`로 wrapper 내부 scroll을 유지한다.
- 320px에서는 2명 표가 가운데 축소되고, 3명 표는 사용 가능한 폭을 채우며, 4명 이상은 최소 셀 폭에 따라 내부 scroll로 전환한다.
- 621px 이상에서는 기존 comfort width와 desktop aggregate minimum을 유지한다.
- React runtime 계산이나 inline style을 추가하지 않고 `matrix-members-{N}` 정적 CSS만 사용한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/http/content-security-policy.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

production 수동 검증:

- 320px·390px에서 2명·3명·5명 detailed 경기방을 각각 생성해 table·wrapper·Shell geometry를 비교한다.
- 2명은 compact centered, 3명은 medium centered/full, 5명은 readable minimum과 내부 scroll로 단계적으로 전환되는지 원본 screenshot으로 확인한다.
- 5명 방의 direct·returned·reloaded geometry가 동일하고 document overflow가 없는지 재검증한다.

### 커밋

```text
Task #176 Stage 8: 참가자 수에 맞춰 모바일 현황표 폭을 조정
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 경로별 수용 기준은 동일 viewport에서 `Shell` 좌우 gutter와 matrix wrapper width가 직접 진입·복귀·새로고침 모두 같고 `documentElement.scrollWidth === clientWidth`인 상태다.
- `Shell` gutter는 모든 폭에서 유지하고, table이 wrapper보다 넓을 때는 matrix wrapper만 `scrollWidth > clientWidth`를 허용하며 문서 전체 overflow는 허용하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하며, 승인된 수행 범위를 벗어나는 변경은 작업지시자에게 다시 승인받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_176_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #176 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 최종보고서는 모든 Stage 커밋과 통합 검증 후 별도 `Task #176: 최종 보고서 작성` 커밋으로 기록한다.

## 단계 의존성

- Stage 2는 Stage 1에서 최초 차이 레이어와 회귀 계약을 확정한 뒤 진행한다.
- Stage 3은 Stage 2 수정과 표적 검증이 통과한 뒤 진행한다.
- Stage 4는 기존 최종보고서 이후 사용자 재검증에서 증상이 지속된다는 피드백을 받아 production CSP 기준으로 원인을 정정한다.
- Stage 5는 Stage 4에서 확정한 matrix 정적 CSS 경계만 구현하고 전체 수용 기준을 다시 검증한다.
- Stage 6은 작업지시자 피드백에 따라 Stage 5가 넓어진 복귀 상태를 기준으로 선택한 오류를 정정하고, 모바일 여백이 항상 존재하는 상태를 최종 기준으로 고정한다.
- Stage 7은 Stage 6이 “여백 존재”를 바깥 gutter만으로 해석해 표 내부 공간을 압축한 오류를 정정하고, 바깥 gutter와 읽기 좋은 table minimum을 함께 보존한다.
- Stage 8은 Stage 7이 참가자 수가 적을 때도 큰 desktop comfort width를 사용한 오류를 정정하고, 모바일 표가 참가자 수에 비례해 자연스럽게 커지도록 한다.
- 작업지시자가 최종보고서까지 명시 승인했으므로 승인된 범위와 설계 안에서는 Stage 사이를 연속 진행한다.
- 최종보고서 커밋 이후 PR 게시·push·merge는 별도 명시 승인을 받기 전 수행하지 않는다.

## 위험과 대응

- **재현 fixture 부족**: local Supabase에 대표 경기방을 생성하고 같은 데이터로 모든 경로를 비교한다.
- **브라우저 history 차이**: 직접 URL 진입과 실제 click/back을 모두 수행해 route cache와 새 문서 로드를 구분한다.
- **정적 class 테스트의 한계**: 자동 테스트는 너비 소유권 계약을 방어하고 실제 geometry는 브라우저 시나리오로 교차 검증한다.
- **공통 shell 회귀**: `Shell` 자체 변경은 필요한 경우에만 수행하고 전체 사용처를 확인한다.
- **서버 잔류**: 개발·production 검증 종료 후 포트와 Compose project 상태를 확인한다.
- **후속 규칙 범위 확장**: 저장소 전체 인라인 UI 계산과 competition console은 Task #182로 분리해 Task #176의 결함 수정 범위를 넘기지 않는다.

## 승인 기록

- 2026-07-27 작업지시자가 “최종보고서까지 승인”하여 이 구현계획의 Stage 1~3과 최종보고서 작성까지 연속 진행한다.
- 2026-07-27 작업지시자가 Task #176의 실제 결함 수정을 완료하도록 지시하여 Stage 4~5와 정정 최종보고서까지 연속 진행한다.
- 2026-07-27 작업지시자가 모바일 여백을 없애는 것이 아니라 일관되게 존재시켜야 한다고 정정하여 Stage 6과 최종보고서 재정정을 진행한다.
- 2026-07-27 작업지시자가 UI 표의 여백이 실제로 존재하고 보기 좋아야 한다고 재정정하여 `ui-styling` 기준의 Stage 7과 최종보고서 재정정을 진행한다.
- 2026-07-27 작업지시자가 모바일 현황표는 참가자가 적으면 적절히 줄어야 한다고 명시하여 `ui-styling` 기준의 Stage 8과 최종보고서 재정정을 진행한다.
- PR 게시, 원격 push, merge, Issue 종료는 승인 범위에서 제외한다.
