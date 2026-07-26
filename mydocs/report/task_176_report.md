# Task #176 최종 보고서 — 모바일 현황표의 일관된 여백과 가독성 복원

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)

## 작업 요약

- 대상 이슈: #176
- 단계 수: 7
- 작업 목적: 모바일 현황표의 직접 진입·경기 입력 복귀·새로고침에서 바깥 좌우 여백과 표 내부 여백이 모두 일관되게 존재하도록 수정한다.

최종 결함과 정정 과정은 세 층으로 나뉜다.

1. 전역 `html min-width`가 320px non-overlay scrollbar 조건에서 문서 가로 overflow와 history scroll 복원을 만들었다.
2. matrix 참가자 수 기반 width를 React inline CSS 변수로 전달해 production strict CSP가 서버 렌더·새로고침의 값을 차단했고, client navigation·history 복귀에서는 다시 적용해 경로별 table width가 달라졌다.
3. Stage 6이 “여백 존재”를 바깥 gutter만으로 해석해 table을 wrapper 폭으로 압축하면서 선수명·점수 셀의 내부 공간과 가독성을 없앴다.

최종 Stage 7은 `ui-styling`의 모바일 우선 spacing과 제한된 내부 overflow 원칙에 따라 다음 상태를 구현했다.

- `Shell`의 바깥 좌우 gutter는 항상 유지한다.
- 5명 모바일 table은 CSP-safe 정적 CSS로 최소 `404px`를 확보한다.
- viewport보다 넓은 부분은 matrix wrapper만 가로 스크롤한다.
- 선수명·점수 셀은 기존 최소 열 너비와 padding을 유지한다.
- 직접 진입·실제 `M1` 복귀·새로고침의 geometry가 같다.

## 변경 파일과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/globals.css` | root 고정 minimum 제거, 참가자 수 기반 matrix 정적 width utility 추가 | narrow document와 matrix width |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | inline CSS 변수 제거, 정적 member class, mobile minimum·열 너비·내부 scroll 적용 | 현황표 geometry·spacing·CSP 일관성 |
| `src/app/r/[roomCode]/_matrix/room-matrix-view-data.ts` | UI pixel 계산과 `tableSize` 제거 | matrix view model 책임 축소 |
| `tests/ui/room-mobile-layout.test.ts` | root·Shell·wrapper·table minimum·열 spacing·CSP-safe CSS 계약 | 모바일 레이아웃 회귀 방어 |
| `tests/domain/room/room-matrix-view-data.test.ts` | 제거된 pixel 계산 assertion 정리 | view data의 정렬·lookup 책임 유지 |
| `mydocs/plans/task_176.md`, `task_176_impl.md` | 최초 계획과 Stage 1~7의 정정 수용 기준 | 내부 계획 |
| `mydocs/working/task_176_stage1.md` ~ `task_176_stage7.md` | 오진·재진단·구현·UI 재정정의 단계별 근거 | 단계 이력 |
| `mydocs/report/task_176_report.md` | 최종 원인·수정·검증·후속 작업 | 최종 결과 진실 원천 |

table 데이터, 정렬, 점수 입력, Realtime, navigation, CSP 정책은 변경하지 않았다.

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다.

| 산출물 | 계획 위치 | 실제 위치 | 결과 |
|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `task_176.md`, `task_176_impl.md` | OK |
| 단계 보고서 | `mydocs/working/` | `task_176_stage1.md` ~ `task_176_stage7.md` | OK |
| 최종 보고서 | `mydocs/report/` | `task_176_report.md` | OK |
| 공식 제품 문서 | 변경 없음 | 변경 없음 | OK |

## 단계별 결과

- Stage 1: [task_176_stage1.md](../working/task_176_stage1.md) — root minimum과 document scroll restoration 조사
- Stage 2: [task_176_stage2.md](../working/task_176_stage2.md) — root minimum 제거와 최초 회귀 테스트
- Stage 3: [task_176_stage3.md](../working/task_176_stage3.md) — 최초 가설 기준 통합 검증; production table 차이를 놓침
- Stage 4: [task_176_stage4.md](../working/task_176_stage4.md) — strict CSP와 inline matrix 변수의 경로별 차이를 실제 table 원인으로 확정
- Stage 5: [task_176_stage5.md](../working/task_176_stage5.md) — inline 계산을 CSP-safe 정적 CSS로 전환하고 경로별 width를 일치시킴
- Stage 6: [task_176_stage6.md](../working/task_176_stage6.md) — 바깥 gutter 보존을 위해 table을 압축했으나 내부 spacing을 없애 최종 기준에서 폐기
- Stage 7: [task_176_stage7.md](../working/task_176_stage7.md) — 바깥 gutter와 읽기 좋은 table minimum·cell padding을 함께 복원

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 최종 변경 후 |
|---|---:|---:|
| matrix width 전달 | React inline `style` CSS 변수 | external 정적 CSS utility |
| production table inline style | 존재, strict CSP 차단 가능 | 없음 |
| 390px 새로고침 / 복귀 table | 353 / 404px | 404 / 404px |
| 320px Shell gutter | 상태에 따라 왼쪽 소실 가능 | 좌 10px / 우 10px |
| 390px Shell gutter | 경로별 table 차이 존재 | 좌 10px / 우 10px |
| 320px table / wrapper client·scroll | 경로별 불일치 | 404 / 298·404px |
| 390px table / wrapper client·scroll | 경로별 불일치 | 404 / 368·404px |
| 320·390px 참가자 열 | 경로별 불일치 | 약 69.92px |
| 320·390px header·score 좌우 padding | 경로별 신뢰 불가 | 4px / 4px |
| 621px 참가자 열·padding | 경로별 신뢰 불가 | 103.75px, 8px / 8px |
| production document `scrollX` | 최대 약 15.2px 조건 존재 | 전 검증 폭 0px |
| 전체 자동 테스트 | 494개 | 495/495 통과 |
| lint | 304 files | 304 files, 오류 없음 |

## 최종 production 검증

`pnpm local:final -- 176`과 설치된 Edge의 작업공간 밖 격리 profile을 사용했다. 5명 detailed 경기방에서 실제 matrix `M1` 링크와 경기 입력 화면의 `돌아가기`를 수행했다. 아래 수치는 direct·returned·reloaded 세 경로에서 모두 동일했다.

| viewport | Shell left/right | table width | wrapper client/scroll | 선수 열 | 셀 좌우 padding | document client/scroll | 결과 |
|---|---:|---:|---:|---:|---:|---:|---|
| 320×720 | 10 / 310px | 404px | 298 / 404px | 69.92px | 4 / 4px | 320 / 320px | OK |
| 390×844 | 10 / 380px | 404px | 368 / 404px | 69.92px | 4 / 4px | 390 / 390px | OK |
| 620×900 | 16 / 604px | 586px | 586 / 586px | 101.97px | 8 / 8px | 620 / 620px | OK |
| 621×900 | 16 / 605px | 587px | 587 / 587px | 103.75px | 8 / 8px | 621 / 621px | OK |
| 667×375 | 16 / 651px | 633px | 633 / 633px | 113.09px | 8 / 8px | 667 / 667px | OK |
| 768×900 | 16 / 752px | 734px | 734 / 734px | 131.14px | 8 / 8px | 768 / 768px | OK |
| 1000×900 | 16 / 984px | 966px | 966 / 966px | 116.22px | 8 / 8px | 1000 / 1000px | OK |

390px 원본 렌더링의 시각 확인에서도 matrix 카드의 rounded border·shadow, sticky 선수 열, muted header, 선수명·경기 번호·결과 입력 링크, 아래 순위 요약 카드의 spacing rhythm이 유지됐다. 오른쪽 다음 열이 일부 보여 table 내부 스크롤 가능성도 자연스럽게 드러났다.

## 수용 기준과 통합 검증

| 수용 기준 | 결과 |
|---|---|
| 직접 진입·경기 입력 복귀·새로고침의 geometry가 같다. | OK — 7개 viewport에서 table·wrapper·gutter 동일 |
| 모바일 바깥 좌우 여백이 항상 존재한다. | OK — 320·390px 좌우 10px, 620~768px 좌우 16px |
| table 내부 여백과 읽기 좋은 열 너비가 존재한다. | OK — 5명 minimum 404px, mobile 선수 열 약 70px, 셀 padding 4~8px |
| 넓은 table은 matrix wrapper만 스크롤한다. | OK — 320·390px wrapper만 내부 overflow, document overflow 없음 |
| strict CSP가 핵심 layout 값을 무효화하지 않는다. | OK — inline style 없음, external static CSS 적용 |
| desktop minimum과 aggregate 표시를 유지한다. | OK — 1000px minimum 912px, aggregate 열 유지 |
| semantic table·sticky 열·접근 가능한 경기 링크를 유지한다. | OK — 실제 `M1` 링크·`돌아가기` 사용, 기존 ARIA·focus class 유지 |
| 전체 자동 검증과 production build가 통과한다. | OK — 표적 8/8, 전체 495/495, lint 304 files, build 성공 |
| 검증 환경을 종료한다. | OK — 포트 10176·9227, Compose container·network 없음 |

최종 실행 결과:

- 표적 테스트: 8/8 통과
- `pnpm lint`: 304 files checked, 오류 없음
- `pnpm test`: 495 tests, 83 suites, 495 pass, 0 fail
- `pnpm local:final -- 176`: Next.js 16.2.10 production build·서버·실제 UI 검증 성공
- `git diff --check`: 경고 없음

## 잔여 위험과 후속 작업

- 참가자가 많으면 table 내부 스크롤 거리는 늘지만 sticky 선수 열과 overscroll containment로 현재 행과 바깥 gutter를 유지한다.
- `origin/main`의 Task #177이 같은 matrix desktop 영역을 변경했다. Task #176은 승인 없이 `origin/main`을 merge하지 않았으며 PR 게시 단계에서 의미 기반 충돌 해결이 필요할 수 있다.
- [Task #182](https://github.com/kdm1jkm/ttscore/issues/182)는 가능한 동적 UI 레이아웃 계산을 CSP-safe 정적 CSS로 전환하는 저장소 수준 후속 작업이다.

## 완료 범위

- 승인된 Task #176 소스 수정, 자동·production·시각 검증, Stage 7 보고서와 정정 최종보고서, 로컬 커밋까지 완료한다.
- 원격 push, `publish/task176` 생성, PR 게시, merge, Issue 종료는 별도 명시 승인 전 수행하지 않는다.
