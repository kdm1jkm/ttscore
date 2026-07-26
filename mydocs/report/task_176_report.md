# Task #176 최종 보고서 — 모바일 현황 테이블의 복귀 후 너비 불일치 수정

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)

## 작업 요약

- 대상 이슈: #176
- 단계 수: 5
- 작업 목적: 모바일 현황표의 직접 진입·세부 입력 복귀·새로고침에서 table 너비와 좌우 gutter를 일관되게 유지한다.

초기 Stage 1~3은 `html min-width`와 document horizontal scroll restoration을 핵심 원인으로 판정하고 전역 root minimum을 제거했다. 이 변경은 320px non-overlay scrollbar 조건의 document overflow를 없앴지만, 작업지시자의 `local/task176` 재검증에서 원래 table 너비 불일치가 지속되어 핵심 원인 판정이 틀렸음이 확인됐다.

Stage 4에서 production 경로를 다시 측정한 결과 실제 원인은 strict CSP와 React inline style의 결합이었다. `RoundRobinMatrix`가 참가자 수 기반 너비를 inline CSS 변수로 출력했기 때문에 서버 렌더와 새로고침에서는 nonce 없는 style attribute가 CSP에 의해 무효화됐고, client navigation과 history 복귀에서는 React가 같은 style property를 다시 적용했다. 390px·5명 경기방에서 새로고침 table은 `353px`, 복귀 table은 `404px`로 달라졌다.

Stage 5는 CSP를 완화하지 않고 matrix 너비 공식을 Tailwind functional utility와 정적 stylesheet로 옮겼다. 수정 후 320·390·620·621·667 landscape·768·1000px의 직접 진입·복귀·새로고침에서 table width, wrapper width, document width가 경로별로 동일했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/globals.css` | root 고정 minimum 제거, `matrix-members-1..64`와 aggregate 정적 CSS utility 추가 | narrow document overflow와 matrix width stylesheet |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | inline CSS 변수와 `CSSProperties` 제거, 참가자 수 기반 utility class 적용 | 현황 matrix table width와 CSP 일관성 |
| `src/app/r/[roomCode]/_matrix/room-matrix-view-data.ts` | React에서 수행하던 UI pixel 계산과 `tableSize` 제거 | matrix view model 책임 축소 |
| `tests/ui/room-mobile-layout.test.ts` | root·Shell·wrapper 계약과 CSP-safe matrix utility 테스트 4개 | 모바일 레이아웃 회귀 방어 |
| `tests/domain/room/room-matrix-view-data.test.ts` | 제거된 pixel 계산 assertion 정리 | view data의 정렬·lookup 책임 유지 |
| `mydocs/plans/task_176.md` | 최초 승인 목적·범위·검증 계획 | 내부 수행계획 |
| `mydocs/plans/task_176_impl.md` | Stage 1~3과 정정 Stage 4~5 구현·검증 계약 | 내부 구현계획 |
| `mydocs/working/task_176_stage1.md` ~ `task_176_stage3.md` | 초기 조사·수정·검증 기록 | 오진을 포함한 역사적 단계 기록 |
| `mydocs/working/task_176_stage4.md` | 기존 원인 판정 무효화와 production CSP 재진단 | 원인 정정 근거 |
| `mydocs/working/task_176_stage5.md` | 정적 CSS 전환, 전체 자동 검증, production geometry | 최종 구현 근거 |
| `mydocs/report/task_176_report.md` | 기존 오진 최종보고서를 실제 원인·수정·검증 결과로 교체 | 최종 결과 진실 원천 |

제품 동작 변경은 matrix 너비 계산의 소유권을 React runtime에서 정적 stylesheet로 이동하고 narrow root minimum을 제거한 것이다. table 데이터, 정렬, 점수 입력, Realtime, navigation, CSP 정책은 변경하지 않았다.

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. 계획·단계·결과 문서는 수행계획서가 선택한 Hyper-Waterfall 내부 작업 산출물 위치와 일치한다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_176.md`, `task_176_impl.md` | OK | 구현 전 범위와 정정 Stage 계약 기록 |
| 단계 보고서 | `mydocs/working/` | `task_176_stage1.md` ~ `task_176_stage5.md` | OK | 초기 조사와 정정 과정을 단계별로 보존 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_176_report.md` | OK | 최종 원인·수정·수용 기준의 진실 원천 |
| 공식 제품 문서 | 변경 없음 | 변경 없음 | OK | 외부 기능·계약을 바꾸지 않는 UI 결함 수정 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| matrix width 전달 | React inline `style`의 CSS 변수 3개 | 정적 `matrix-members-{N}` CSS utility |
| production table inline style attribute | 존재 | 없음 |
| 390px 새로고침 table width | 353px | 404px |
| 390px 복귀 table width | 404px | 404px |
| 320px direct/return/reload table width | 경로별 신뢰 불가 | 404 / 404 / 404px |
| 320px wrapper client/scroll width | 조건별 불일치 | 298 / 404px, 내부 scroll 유지 |
| 320px document client/scroll width | non-overlay scrollbar 조건에서 305 / 320px | production mobile 320 / 320px |
| production document `scrollX` | 최대 약 15.2px 조건 존재 | 0px |
| 표적 자동 테스트 | 기존 5개 | 9/9 통과 |
| 전체 자동 테스트 | 494개 | 495/495 통과 |
| lint | 304 files | 304 files, 오류 없음 |
| build-time generated member utilities | 없음 | `matrix-members-1` ~ `matrix-members-64` |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 직접 현황 진입과 세부 입력 복귀의 table 너비·좌우 gutter가 같다. | OK — 7개 viewport에서 direct/returned geometry 동일 |
| 새로고침 전후에도 동일한 레이아웃을 유지한다. | OK — 7개 viewport에서 direct/returned/reloaded table width 동일 |
| production CSP가 matrix 핵심 레이아웃 값을 무효화하지 않는다. | OK — inline style 없음, build-time CSS utility computed value 적용 |
| 문서 전체 horizontal scroll이 생기지 않는다. | OK — 모든 production viewport에서 document clientWidth와 scrollWidth 동일, `scrollX=0` |
| 넓은 table은 자체 가로 scroll을 유지한다. | OK — 320px wrapper 298/404px, 390px wrapper 368/404px |
| 기존 table width 공식과 desktop aggregate minimum을 보존한다. | OK — 5명 mobile minimum 404px, wide minimum 912px, 1000px table 966px |
| table semantics, sticky 선수 열, 점수 입력 복귀 의미를 유지한다. | OK — markup 변경 없음, 실제 `M1` 링크·내부 `돌아가기` 사용, 전체 UI 테스트 통과 |
| 관련 UI·전체 자동 검증과 production build가 통과한다. | OK — 표적 9/9, 전체 495/495, lint 304 files, Next.js production build 성공 |
| 검증 서버와 local Supabase를 종료한다. | OK — 포트 10176, `ttscore-local-final-176` container·network 없음 |

### 단계별 검증 결과

- Stage 1: [task_176_stage1.md](../working/task_176_stage1.md) — `html min-width`를 핵심 원인으로 판정했으나 Stage 4에서 오진으로 정정
- Stage 2: [task_176_stage2.md](../working/task_176_stage2.md) — root minimum 제거와 최초 정적 계약 테스트; 원래 table width 결함은 미해결
- Stage 3: [task_176_stage3.md](../working/task_176_stage3.md) — 기존 가설 기준 통합 검증; 실제 production 경로 차이를 놓침
- Stage 4: [task_176_stage4.md](../working/task_176_stage4.md) — production CSP가 inline matrix 변수를 경로별로 다르게 적용하는 실제 원인 확정
- Stage 5: [task_176_stage5.md](../working/task_176_stage5.md) — 정적 CSS 전환, 9/9·495/495·build, 7개 viewport production 검증 완료

### 최종 통합 재검증

- `pnpm lint`: 304 files checked, 오류 없음
- `pnpm test`: 495 tests, 83 suites, 495 pass, 0 fail
- `pnpm build`: Next.js 16.2.10 production compile·TypeScript·page generation 성공
- production CSS: `.matrix-members-5`, `.matrix-aggregate-columns` 정적 rule 생성 확인
- production 시나리오: 320·390·620·621·667×375·768·1000px의 direct/returned/reloaded geometry 동일
- `git diff --check`: 경고 없음

## 잔여 위험과 후속 작업

### 잔여 위험

- 앱 내 브라우저 연결 계층의 로컬 runtime 오류로 해당 도구를 사용하지 못했다. 대신 설치된 Edge의 격리 headless profile과 DevTools Protocol로 production 앱의 실제 링크·뒤로가기·새로고침과 computed geometry를 검증했다.
- `origin/main`의 Task #177이 같은 `room-matrix.tsx` desktop wrapper를 변경했다. Task #176은 승인 없이 `origin/main`을 merge하지 않았으며, PR 게시 시 실제 충돌 여부와 두 task의 의미를 함께 보존해야 한다.

### 후속 작업 후보

- [Task #182](https://github.com/kdm1jkm/ttscore/issues/182): 가능한 동적 UI 레이아웃 계산을 CSP 안전한 정적 CSS로 전환하고 저장소 수준 재발 방지 규칙을 마련한다. competition node 들여쓰기를 포함하며 Task #176의 matrix 직접 수정과 분리한다.

## 작업지시자 승인 요청

- 작업지시자가 승인한 범위의 Task #176 실제 결함 수정, Stage 4~5 정정 기록, 정정 최종보고서와 로컬 커밋을 완료한다.
- 원격 push, `publish/task176` 생성, PR 게시, merge, Issue 종료는 별도 명시 승인을 받기 전 수행하지 않는다.
