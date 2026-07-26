# Task #176 최종 보고서 — 모바일 현황표의 좌우 여백과 경로별 너비 일치

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)

## 작업 요약

- 대상 이슈: #176
- 단계 수: 6
- 작업 목적: 모바일 현황표의 직접 진입·경기 입력 복귀·새로고침에서 좌우 여백이 항상 존재하고 table geometry가 일치하도록 수정한다.

최종 결함은 두 층으로 나뉘었다.

1. 참가자 수 기반 table width를 React inline CSS 변수로 전달해 production strict CSP가 서버 렌더·새로고침의 값을 차단했고, client navigation·history 복귀에서는 React가 다시 적용해 경로별 너비가 달라졌다.
2. Stage 5가 CSP 차이를 제거한 뒤 좁은 화면에서 넓어진 복귀 상태를 기준으로 세 경로를 맞춰, 320·390px에서 matrix 내부 가로 스크롤을 남겼다. 작업지시자의 의도는 여백을 없애는 것이 아니라 좌우 여백이 일관되게 존재하는 것이었으므로 Stage 6에서 최종 기준을 정정했다.

최종 구현은 inline 계산을 정적 CSS로 옮기고, 960px 미만에서 table을 wrapper 폭에 맞추며, desktop에서만 참가자 수 기반 minimum과 자동 table layout을 복원한다. 320~768px의 직접 진입·실제 `M1` 복귀·새로고침에서 `table width === wrapper clientWidth === wrapper scrollWidth`, Shell gutter 유지, document overflow 없음이 확인됐다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/globals.css` | root 고정 minimum 제거, 참가자 수 기반 desktop 정적 utility와 960px 기준 matrix layout 규칙 추가 | narrow document, matrix width·layout |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | inline CSS 변수 제거, 모바일 부모 폭 맞춤, 정적 열 class, 긴 이름 말줄임 적용 | 현황표 geometry와 CSP 일관성 |
| `src/app/r/[roomCode]/_matrix/room-matrix-view-data.ts` | React에서 수행하던 UI pixel 계산과 `tableSize` 제거 | matrix view model 책임 축소 |
| `tests/ui/room-mobile-layout.test.ts` | root·Shell·wrapper·960px 전환·CSP-safe CSS 계약 테스트 | 모바일 레이아웃 회귀 방어 |
| `tests/domain/room/room-matrix-view-data.test.ts` | 제거된 pixel 계산 assertion 정리 | view data의 정렬·lookup 책임 유지 |
| `mydocs/plans/task_176.md` | 최초 목적·범위·검증 계획 | 내부 수행계획 |
| `mydocs/plans/task_176_impl.md` | 초기 Stage 1~3, 원인 정정 Stage 4~5, 여백 기준 정정 Stage 6 기록 | 내부 구현계획 |
| `mydocs/working/task_176_stage1.md` ~ `task_176_stage6.md` | 오진, production 재진단, 정적 CSS 전환, 최종 여백 정정의 단계별 근거 | 단계 이력 |
| `mydocs/report/task_176_report.md` | 최종 원인·수정·검증·후속 작업 정리 | 최종 결과 진실 원천 |

table 데이터, 정렬, 점수 입력, Realtime, navigation, CSP 정책은 변경하지 않았다.

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. 계획·단계·결과 문서는 Hyper-Waterfall 내부 작업 산출물 위치와 일치한다.

| 산출물 | 계획 위치 | 실제 위치 | 결과 |
|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `task_176.md`, `task_176_impl.md` | OK |
| 단계 보고서 | `mydocs/working/` | `task_176_stage1.md` ~ `task_176_stage6.md` | OK |
| 최종 보고서 | `mydocs/report/` | `task_176_report.md` | OK |
| 공식 제품 문서 | 변경 없음 | 변경 없음 | OK |

## 단계별 결과

- Stage 1: [task_176_stage1.md](../working/task_176_stage1.md) — `html min-width`를 핵심 원인으로 판정했으나 Stage 4에서 오진으로 정정
- Stage 2: [task_176_stage2.md](../working/task_176_stage2.md) — root minimum 제거와 최초 정적 계약 테스트; 원래 table 결함은 미해결
- Stage 3: [task_176_stage3.md](../working/task_176_stage3.md) — 기존 가설 기준 통합 검증; production 경로 차이를 놓침
- Stage 4: [task_176_stage4.md](../working/task_176_stage4.md) — strict CSP와 inline matrix 변수의 경로별 차이를 실제 원인으로 확정
- Stage 5: [task_176_stage5.md](../working/task_176_stage5.md) — inline 계산을 정적 CSS로 전환했으나 좁은 화면에서 넓은 table 상태를 잘못 선택
- Stage 6: [task_176_stage6.md](../working/task_176_stage6.md) — 모바일 table을 wrapper 폭에 맞추고 좌우 gutter가 항상 존재하는 최종 기준으로 정정

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 최종 변경 후 |
|---|---:|---:|
| matrix width 전달 | React inline `style`의 CSS 변수 | external 정적 CSS class·media rule |
| production table inline style | 존재, strict CSP 차단 가능 | 없음 |
| 390px 새로고침 / 복귀 table | 353 / 404px | 368 / 368px |
| 320px table / wrapper | 경로별 불일치 | 298 / 298px |
| 390px table / wrapper | 경로별 불일치 | 368 / 368px |
| 621px table / wrapper | 중간안 813.27 / 587px | 587 / 587px |
| 768px table / wrapper | 중간안 813.27 / 734px | 734 / 734px |
| 320px Shell gutter | 상태별 신뢰 불가 | 좌 10px / 우 10px |
| 390px Shell gutter | 상태별 신뢰 불가 | 좌 10px / 우 10px |
| production document `scrollX` | 최대 약 15.2px 조건 존재 | 전 검증 폭 0px |
| 전체 자동 테스트 | 494개 | 495/495 통과 |
| lint | 304 files | 304 files, 오류 없음 |

## 최종 production 검증

`pnpm local:final -- 176`과 설치된 Edge의 격리 headless profile을 사용했다. 5명 detailed 경기방에서 실제 matrix `M1` 링크와 경기 입력 화면의 `돌아가기`를 수행했다. 아래 수치는 direct·returned·reloaded 세 경로에서 모두 동일했다.

| viewport | Shell left/right | table width | wrapper client/scroll | document client/scroll | table layout | 결과 |
|---|---:|---:|---:|---:|---|---|
| 320×720 | 10 / 310px | 298px | 298 / 298px | 320 / 320px | fixed | OK |
| 390×844 | 10 / 380px | 368px | 368 / 368px | 390 / 390px | fixed | OK |
| 620×900 | 16 / 604px | 586px | 586 / 586px | 620 / 620px | fixed | OK |
| 621×900 | 16 / 605px | 587px | 587 / 587px | 621 / 621px | fixed | OK |
| 667×375 | 16 / 651px | 633px | 633 / 633px | 667 / 667px | fixed | OK |
| 768×900 | 16 / 752px | 734px | 734 / 734px | 768 / 768px | fixed | OK |
| 1000×900 | 16 / 984px | 977.5px | 966 / 978px | 1000 / 1000px | auto, min 912px | OK |

모든 경로에서 table inline style은 없고 `scrollX=0`이었다. 960px 미만에서는 table `min-width=0px`와 fixed layout이 적용됐으며, 1000px에서는 desktop aggregate 열과 참가자 수 기반 `912px` minimum이 유지됐다.

## 수용 기준과 통합 검증

| 수용 기준 | 결과 |
|---|---|
| 직접 진입·경기 입력 복귀·새로고침의 table geometry가 같다. | OK — 7개 viewport에서 세 경로 동일 |
| 모바일 좌우 여백이 항상 존재한다. | OK — 320·390px 좌우 10px, 620~768px 좌우 16px |
| 모바일 table이 wrapper 안에 맞고 내부 가로 overflow가 없다. | OK — 320~768px table/client/scroll width 동일 |
| 문서 전체 horizontal scroll이 없다. | OK — 모든 viewport에서 document client/scroll 동일, `scrollX=0` |
| strict CSP가 핵심 레이아웃 값을 무효화하지 않는다. | OK — inline style 없음, external static CSS 적용 |
| desktop minimum과 aggregate 표시를 유지한다. | OK — 1000px auto layout, minimum 912px, aggregate 열 유지 |
| table semantics·sticky 선수 열·점수 입력 링크를 유지한다. | OK — 실제 `M1` 링크·`돌아가기` 사용, 전체 UI 테스트 통과 |
| 전체 자동 검증과 production build가 통과한다. | OK — 표적 8/8, 전체 495/495, lint 304 files, build 성공 |
| 검증 환경을 종료한다. | OK — 포트 10176·9226, Compose container·network 없음 |

최종 실행 결과:

- `pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/http/content-security-policy.test.ts`: 8/8 통과
- `pnpm lint`: 304 files checked, 오류 없음
- `pnpm test`: 495 tests, 83 suites, 495 pass, 0 fail
- `pnpm build`: Next.js 16.2.10 production compile·TypeScript·page generation 성공
- `git diff --check`: 경고 없음

## 잔여 위험과 후속 작업

- 참가자가 매우 많은 모바일 표에서는 셀이 좁아져 참가자 이름이 말줄임된다. 기존 `title`, 경기 셀 접근성 레이블, 입력 링크는 유지된다.
- `origin/main`의 Task #177이 같은 matrix desktop 영역을 변경했다. Task #176은 승인 없이 `origin/main`을 merge하지 않았으며 PR 게시 단계에서 두 변경의 의미를 보존해 충돌을 해결해야 한다.
- [Task #182](https://github.com/kdm1jkm/ttscore/issues/182)는 가능한 동적 UI 레이아웃 계산을 CSP 안전한 정적 CSS로 전환하고 저장소 수준 재발 방지 규칙을 마련하는 후속 작업이다. competition node 들여쓰기를 포함하며 Task #176과 분리한다.

## 완료 범위

- 승인된 Task #176 소스 수정, 자동·production 검증, Stage 6 보고서와 정정 최종보고서, 로컬 커밋까지 완료한다.
- 원격 push, `publish/task176` 생성, PR 게시, merge, Issue 종료는 별도 명시 승인 전 수행하지 않는다.
