# Task #176 최종 보고서 — 모바일 현황 테이블의 복귀 후 너비 불일치 수정

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)

## 작업 요약

- 대상 이슈: #176
- 단계 수: 3
- 작업 목적: 모바일 현황표 직접 진입·세부 입력 복귀·새로고침에서 경기방 좌우 gutter와 table 너비를 일관되게 유지한다.

결함은 matrix table 자체가 아니라 전역 root minimum width와 브라우저 history scroll restoration의 결합에서 발생했다. 320px 조건에서 `html min-w-80`이 문서에 약 15.2px horizontal overflow를 만들고, 세부 입력에서 `window.history.back()`으로 돌아오면 브라우저가 이전 `scrollX=15.2px`를 정상 복원해 Shell과 matrix wrapper의 왼쪽 gutter를 화면 밖으로 밀었다. 새로고침은 `scrollX=0`으로 초기화하므로 여백이 다시 나타났다.

`html`의 고정 320px minimum만 제거해 root가 실제 viewport content width로 축소되게 했다. 경기방 Shell, matrix 내부 scroll, sticky 선수 열, detailed·winner-only 복귀 동작은 변경하지 않았다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/globals.css` | `html`의 `min-w-80` 제거, `font-sans` 유지 | narrow viewport의 document root width와 horizontal scroll |
| `tests/ui/room-mobile-layout.test.ts` | root 축소, Shell gutter, matrix 내부 overflow 소유권 테스트 3개 추가 | 모바일 현황 레이아웃 회귀 방어 |
| `mydocs/plans/task_176.md` | 승인된 목적·범위·설계·검증 계획 | 내부 수행계획 |
| `mydocs/plans/task_176_impl.md` | Stage별 산출물·검증·커밋 계약 | 내부 구현계획 |
| `mydocs/working/task_176_stage1.md` | 원인 재현과 최소 수정 경계 | Stage 1 근거 |
| `mydocs/working/task_176_stage2.md` | 최소 수정과 표적 회귀 검증 | Stage 2 근거 |
| `mydocs/working/task_176_stage3.md` | 전체 자동·viewport·production 검증 | Stage 3 근거 |

제품 동작 변경은 CSS 1줄 교체뿐이다. Room·matrix·match navigation·도메인·저장·Realtime 소스는 수정하지 않았다.

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. 계획·단계·결과 문서는 수행계획서가 선택한 Hyper-Waterfall 내부 작업 산출물 위치와 일치한다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_176.md`, `task_176_impl.md` | OK | 구현 전 범위와 Stage 계약 기록 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_176_stage1.md` ~ `stage3.md` | OK | 단계별 원인·변경·검증 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_176_report.md` | OK | 전체 수용 기준과 잔여 위험 기록 |
| 공식 제품 문서 | 변경 없음 | 변경 없음 | OK | 사용자 기능·외부 계약을 바꾸지 않는 국소 CSS 결함 수정 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| `html` 고정 minimum width | 320px | 없음 |
| 320×700 document client/scroll width | 305 / 320px | 305 / 305px |
| document horizontal scroll 가능 범위 | 약 15.2px | 0px |
| 복귀 후 document `scrollX` | 15.2px 복원 가능 | 0px |
| 복귀 후 Shell left | -5.2px | 10px |
| 복귀 후 matrix wrapper left | -5.2px | 10px |
| matrix 내부 scroll | client 298 / scroll 404px | client 283 / scroll 404px, 내부 `scrollLeft=120.8px` 확인 |
| 신규 UI 계약 테스트 | 없음 | 3개 |
| 전체 자동 테스트 | 기준선 491개 | 494/494 통과 |
| 제품·테스트 diff | 없음 | 2 files, +46/-1 lines |

matrix wrapper client width 차이는 non-overlay 세로 scrollbar가 차지한 15px만큼 root content width가 정확히 축소된 결과다. table intrinsic width 404px와 내부 horizontal scroll은 유지된다.

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 직접 현황 진입과 세부 입력 복귀의 table 너비·좌우 gutter가 같다. | OK — 320·375·390·620·621·667 landscape·768px에서 Shell·matrix wrapper geometry 동일 |
| 새로고침 전후 동일 레이아웃을 유지한다. | OK — 각 대표 viewport의 직접 진입·복귀·새로고침 geometry 동일 |
| 문서 전체 horizontal scroll이 생기지 않는다. | OK — 320px에서 document `clientWidth === scrollWidth === 305`, 가로 scroll 시도 후 `scrollX=0` |
| 넓은 table은 자체 가로 scroll을 유지한다. | OK — 320px matrix wrapper `clientWidth=283`, `scrollWidth=404`, `scrollLeft=120.8`, document `scrollX=0` |
| portrait·landscape·breakpoint 경계에서 내용 잘림이 없다. | OK — 320·375·390 portrait, 620/621 경계, 667×375 landscape, 768 확인 |
| detailed·winner-only 입력 복귀 의미를 보존한다. | OK — 두 입력 방식 모두 기존 내부 `돌아가기`로 현황 복귀 후 gutter 유지 |
| 관련 UI·전체 자동 검증과 production build가 통과한다. | OK — 표적 5/5, 전체 494/494, Biome 304 files, Next.js 16.2.10 build 통과 |
| 검증 서버와 local Supabase를 종료한다. | OK — 포트 10176 LISTENING 없음, `ttscore-supabase-176`과 `ttscore-local-final-176` container·network 없음 |

### 단계별 검증 결과

- Stage 1: [task_176_stage1.md](../working/task_176_stage1.md) — 320px document overflow와 history 복원으로 Shell left가 `10 → -5.2px`가 되는 원인 확정
- Stage 2: [task_176_stage2.md](../working/task_176_stage2.md) — root minimum 제거, UI 계약 3개 추가, 표적 5/5와 lint 통과
- Stage 3: [task_176_stage3.md](../working/task_176_stage3.md) — 7개 viewport geometry, detailed·winner-only, 전체 494/494, production build·runtime smoke 검증

### 최종 통합 재검증

- `pnpm lint`: 304 files checked, 오류 없음
- `pnpm test`: 494 tests, 83 suites, 494 pass, 0 fail
- `pnpm build`: production compile·TypeScript·page generation 성공
- `git diff --check`: 경고 없음

## 잔여 위험과 후속 작업

### 잔여 위험

- production `local:final`에서 HTTP 200과 5인 경기방 생성은 통과했으나, 7개 viewport geometry를 한 작업으로 반복하던 브라우저 제어 세션이 시간 제한으로 초기화되어 해당 production 수치 묶음은 보존하지 못했다. 동일 소스의 개발 runtime에서는 7개 viewport 전체 geometry를 확보했고 production build·runtime smoke를 별도로 통과했다.
- 200% 확대는 640px 화면을 200%로 확대한 것과 같은 320 CSS pixel 조건으로 검증했으며 브라우저 UI의 실제 zoom 조작은 수행하지 않았다.
- 실제 iOS Safari와 Android Chrome 기기별 visual viewport는 직접 측정하지 않았다. 수정은 browser별 우회가 아니라 document overflow 원인을 제거한다.
- 작업 중 공유 `origin/main`이 시작 commit `5d0658d`에서 `7892f27`로 전진하며 Task #177의 데스크톱 matrix stage 변경이 반영됐다. Task #176은 승인 없이 `origin/main`을 merge하지 않았다. 읽기 전용 diff 기준 Task #177은 `room-view-sections.tsx`, `room-matrix.tsx`, 별도 테스트를 변경하고 Task #176은 `globals.css`, 별도 테스트를 변경해 제품 소스 write set은 분리돼 있다. PR 게시 전 최신 기준의 clean·통합 검증을 다시 수행해야 한다.

### 후속 작업 후보

- 실제 iOS Safari·Android Chrome 기기에서 320 CSS pixel 이하 및 browser back 복귀를 추가 확인할 수 있다. 현재 수용 기준을 막는 필수 후속 작업은 아니다.

## 작업지시자 승인 요청

- 작업지시자가 2026-07-27 최종보고서까지 승인한 범위의 구현·검증·로컬 커밋을 완료한다.
- 최종보고서와 명시한 검증 한계를 승인하면 별도 지시에 따라 PR 게시 절차로 진행한다.
- 원격 push, `publish/task176` 생성, PR 게시, merge, Issue 종료는 이번 승인 범위에서 제외하며 수행하지 않는다.
