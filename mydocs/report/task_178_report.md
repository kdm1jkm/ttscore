# Task #178 최종 결과보고서 — 레퍼런스 경기판 배치와 TTScore 색감 구현

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)

## 작업 요약

- 대상 이슈: #178
- 단계 수: 5
- 작업 목적: 입력 화면에서 전환하는 전용 점수판에 실제 레퍼런스의 카드 배치를 적용하되 기존 TTScore 색감과 화면 방향에 영향받지 않는 고정 비율을 유지한다.

수행계획 피드백에서 대상을 원래 입력 화면이 아닌 `점수판으로 전환` 후 화면으로 바로잡고, 레퍼런스 이미지를 직접 확인해 카드 순서를 `포인트 A | 세트 A | 세트 B | 포인트 B`로 확정했다. Stage 4에서는 레퍼런스의 배치만 유지하고 포인트·세트 카드를 기존 `card`·`muted`·`foreground` 색감으로 복원했으며 접히는 가로선을 포함한 물리 구조를 제거했다. Stage 5에서는 선수명·네 카드·하단 정보를 포함한 점수판 surface를 `3:2`로 고정하고, 세로·가로·정사각형 화면의 남는 공간을 점수판 주변 여백으로 전환했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 좌우 포인트·중앙 세트 4카드, 기존 TTScore 색감, 접힘선 제거, `3:2` 고정 surface와 주변 여백, 좁은 화면의 하단 정보 두 줄 배치 | 입력에서 여는 점수판, 공유 보기·완료 점수판의 시각 구조 |
| `tests/ui/detailed-score-ux.test.ts` | 카드 DOM·내부 비율·semantic 색상·접힘선 부재·보조 정보·고정 surface 비율 검증 | 세부 점수 UI 정적 계약 |
| `tests/ui/room-access-ui.test.ts` | 읽기 점수판의 선수명 옆 서브 표식 계약 갱신 | 보기 access UI 회귀 |
| `mydocs/plans/task_178.md` | 승인된 대상·레퍼런스·비율·제외 범위 | Task #178 수행 범위 |
| `mydocs/plans/task_178_impl.md` | Stage 1~5 산출물·검증·커밋 계획 | Task #178 실행 절차 |
| `mydocs/feedback/task_178_feedback.md` | 배치만 참조하고 기존 색감 복원·접힘선 제거·보조 정보 가시성 향상이라는 작업지시자 교정 | Stage 4 복원 기준 |
| `mydocs/working/task_178_stage1.md` | 기준선·Next.js 문서·targeted test 결과 | Stage 1 복원 근거 |
| `mydocs/working/task_178_stage2.md` | 카드 구현·회귀 검증 결과 | Stage 2 복원 근거 |
| `mydocs/working/task_178_stage3.md` | production·browser·theme·viewport 검증 결과 | Stage 3 복원 근거 |
| `mydocs/working/task_178_stage4.md` | 색감·물리 요소·보조 정보 보정과 전체 재검증 결과 | Stage 4 복원 근거 |
| `mydocs/working/task_178_stage5.md` | 고정 비율·주변 여백·실제 bounding box와 전체 재검증 결과 | Stage 5 복원 근거 |
| `mydocs/report/task_178_report.md` | 최종 결과·수용 기준·잔여 위험 | PR 전 장기 보관 보고 |

명시적 무변경:

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts`
- 점수·세트 규칙, 저장, Server Action, Realtime protocol

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. Issue별 계획·단계·결과 문서만 `mydocs/` 표준 위치에 생성했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_178.md`, `task_178_impl.md` | OK | 수행계획서 문서 위치 판단과 일치 |
| 작업지시자 피드백 | `mydocs/feedback/` | `task_178_feedback.md` | OK | 재작업 요청 보존 규칙과 일치 |
| 단계 보고서 | `mydocs/working/` | `task_178_stage1.md`~`task_178_stage5.md` | OK | 구현계획 Stage 산출물과 일치 |
| 최종 결과보고서 | `mydocs/report/` | `task_178_report.md` | OK | 중앙 최종보고서 템플릿과 일치 |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 사용자 기능·외부 계약 변경 없음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 주 점수 카드 배열 | 대형 point 2장 + 넓은 중앙 정보 column | 대형 point 2장 + 중앙 소형 set 2장 |
| DOM 순서 | `point A | center | point B` | `point A | set A | set B | point B` |
| 카드 열 비율 | `1fr | clamp(2.75rem,8vw,6rem) | 1fr` | `1fr | 0.6fr | 0.6fr | 1fr` |
| 세트 카드 높이 | 별도 숫자 카드 없음 | 포인트 카드의 `2/3` |
| 숫자 크기 | point 최대 180px, 중앙 콜론 최대 56px | point 최대 180px, set 최대 90px |
| 카드 색감 | 좌우 `card`, 중앙 `muted`의 TTScore semantic 표면 | 포인트 `card`, 세트 `muted`의 기존 semantic 표면 유지 |
| 카드 접힘선 | 없음 | 없음 — Stage 2 임시 표현을 Stage 4에서 제거 |
| 보조 정보 | 11px 중심의 낮은 rail | 12~14px meta, 최소 36px 세트 이력 항목 |
| 점수판 외곽 비율 | viewport의 가용 영역을 가득 채워 방향별로 변동 | 선수명·카드·정보 rail 포함 `3:2` 고정 |
| 점수판 크기 상한 | `h-full w-full` | `min(100%,150cqh,72rem)` |
| 실측 비율 | viewport마다 변동 | 세로 1.500033, 가로·정사각형·desktop 1.500000 |
| 제품 소스 diff | 0 | `match-read-only-screen.tsx` +103/-49 |
| UI 테스트 diff | 0 | 관련 테스트 합계 +34/-3 |
| 전체 자동 테스트 | 기준선 targeted 26/26 | origin/main 통합 후 전체 508/508 |
| 검증 viewport | 코드 기반 추정 | Stage 3 대표 viewport 전체 + Stage 4 1280×720·568×320 재확인 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 대상이 입력 화면이 아니라 `점수판으로 전환` 후 화면이다 | OK — `MatchReadOnlyScreen`만 제품 소스로 수정하고 입력 control 파일 무변경 확인 |
| 레퍼런스와 같은 포인트–세트–세트–포인트 배열이다 | OK — DOM 순서 테스트와 4개 viewport screenshot 확인 |
| 중앙 세트 카드가 포인트 카드보다 작다 | OK — 각 열 0.6fr, 높이 2/3, 숫자 clamp 50% 수준으로 고정 |
| 카드 면에는 숫자만 표시한다 | OK — visible 숫자 + `aria-hidden`, 종류·선수·값은 `sr-only`로 제공 |
| 색감은 기존 TTScore와 동일하고 레퍼런스에서는 배치만 따른다 | OK — point `card/foreground`, set `muted/foreground`, 공통 `border` token을 정적 테스트와 Stage 4 screenshot에서 확인 |
| 물리 구조를 모사하지 않는다 | OK — 접힘선·회전축·고리·경첩·받침대·케이스·flip animation 없음 |
| 선수명·서브·세트 진행이 읽힌다 | OK — 선수 header, non-color 서브 표식, 확대된 현재 세트·규칙·세트별 결과 rail 확인 |
| 점수판이 화면 방향과 무관하게 자체 비율을 유지한다 | OK — 375×667, 568×320, 768×768, 1280×720에서 surface bounding box가 모두 `3:2`로 측정됨 |
| 남는 공간이 점수판 주변 여백이 된다 | OK — 세로·정사각형은 상하 98~179.844px, 가로·desktop은 좌우 82.5~145px의 대칭 여백 확인 |
| 좁은 가로 화면에서도 하단 정보가 보인다 | OK — 568×320에서 하단을 두 줄로 배치하고 세트 이력 width·scrollWidth 367px, S1~S5 전체 표시 확인 |
| 모바일·landscape·desktop에서 깨지지 않는다 | OK — CDP 실제 320px에서 inner/document 폭 320, 모든 대표 viewport에서 visible overflow 없음 |
| light·dark·blue·mono 대비가 유지된다 | OK — 기존 `card`·`muted`·`foreground`·`border` semantic token과 Stage 3 theme 검증 유지, raw 색상·`color-mix()` 미사용 |
| 기존 point·set·serve·fallback이 유지된다 | OK — model·sync·serve·room access targeted test와 전체 test 통과 |
| 입력 조작·fullscreen hook이 회귀하지 않는다 | OK — 입력 파일 무변경, detailed UX·fullscreen test 통과 |
| 전체 정적·빌드 검증을 통과한다 | OK — origin/main 통합 후 508 tests, lint 308 files, Next.js 16.2.10 build 성공, `git diff --check` 통과 |
| 검증 서버가 남지 않는다 | OK — 포트 10178 parent·listener 종료와 listener 부재 확인 |

### 단계별 검증 결과

- Stage 1: [task_178_stage1.md](../working/task_178_stage1.md) — 의존성·Next.js 문서·baseline 26 tests·lint 통과.
- Stage 2: [task_178_stage2.md](../working/task_178_stage2.md) — 카드 구현, targeted 26 tests·lint·입력 파일 무변경 통과.
- Stage 3: [task_178_stage3.md](../working/task_178_stage3.md) — 전체 491 tests·lint·build와 실제 viewport·theme·서버 종료 검증 통과.
- Stage 4: [task_178_stage4.md](../working/task_178_stage4.md) — 기존 색감 복원·접힘선 제거·보조 정보 가시성 보정 후 targeted 26 tests, 전체 491 tests, lint, build와 대표 viewport 재검증 통과.
- Stage 5: [task_178_stage5.md](../working/task_178_stage5.md) — `3:2` 고정 surface, 주변 여백과 4개 viewport 실제 bounding box 측정 후 targeted 26 tests, 전체 491 tests, lint와 build 통과.

시각 증거는 [Stage 3 보고서](../working/task_178_stage3.md), [Stage 4 보고서](../working/task_178_stage4.md), [Stage 5 보고서](../working/task_178_stage5.md)의 절대 경로 목록에 기록했다.

### origin/main 통합 검증

- GitHub branch protection이 최신 main 포함을 요구해 작업지시자 승인 후 `origin/main`의 `5b4cf988`을 merge commit `35bd52af`로 통합했다.
- 실제 conflict는 없었다. 자동 병합이 겹친 `tests/ui/room-access-ui.test.ts`에는 Task #178의 선수명 옆 서브 표식 계약과 최신 main의 Realtime retry·database polling 경계 계약이 모두 보존됐다.
- 통합 후 targeted 26/26, 전체 508/508 tests, lint 308개 파일, Next.js 16.2.10 production build와 `git diff --check`가 통과했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- native Fullscreen API의 실제 진입·해제는 자동 screenshot 환경에서 사용자 gesture로 실행하지 못했다. 기존 hook test, toolbar 표시와 관련 코드 무변경으로 방어했다.
- 실제 Supabase Realtime 연결은 로컬 환경 파일이 없어 브라우저에서 실행하지 않았다. sync·model 전체 test와 정적 preview props로 표시를 검증했다.
- Stage 4의 브라우저 재확인은 기본 light theme의 1280×720·568×320에 집중했다. 나머지 theme·viewport는 Stage 3 결과와 이번 semantic token 계약으로 방어했다.
- 앱 내 브라우저는 로컬 kernel asset 경로 오류로 연결되지 않아 Stage 4 시각 확인에는 헤드리스 Edge를 사용했다.
- `cqh` container query unit을 지원하지 않는 오래된 browser에서는 높이 기반 크기 상한이 적용되지 않을 수 있다. 최신 Edge의 production 화면에서는 네 방향·크기 모두 정상 동작했다.
- 읽기 전용 진행 point 표시 결함 #137은 승인된 제외 범위로 남아 있다.

### 후속 작업 후보

- #137 — 읽기 전용 상세 점수판의 진행 중 point 표시 결함을 별도 task에서 처리한다.
- 실제 기기에서 native fullscreen 진입·해제와 네트워크 연결 상태의 smoke 검증을 추가할 수 있다.

## 작업지시자 승인 요청

- PR #184의 최초 head `c41f27fe`는 검증을 통과했지만 GitHub의 최신 main 포함 규칙으로 merge가 거부됐다.
- 작업지시자 승인에 따라 `origin/main`을 merge하고 전체 재검증한 결과를 본 보고서에 반영한다. 갱신한 `publish/task178`의 새 head에 대해 merge 승인을 다시 요청한다.
