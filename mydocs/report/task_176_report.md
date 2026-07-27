# Task #176 최종 보고서 — 참가자 수에 맞춘 모바일 현황표 여백과 폭

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)

## 작업 요약

- 대상 이슈: #176
- 단계 수: 8
- 작업 목적: 모바일 현황표가 진입 경로와 무관하게 같은 geometry를 유지하고, 참가자 수에 따라 보기 좋은 폭으로 자연스럽게 커지도록 수정한다.
- 최종 통합 기준: `origin/main`의 Task #177~#181 변경을 merge commit으로 반영한 뒤 Task #176의 모바일 정적 CSS 계약과 Task #177의 데스크톱 표면 계약을 함께 검증한다.

최종 모바일 UI는 다음 세 단계로 동작한다.

- 참가자가 적음: table이 content-proportional preferred width로 줄어 card 가운데 놓인다.
- 참가자가 중간: table이 사용 가능한 card 폭을 자연스럽게 채운다.
- 참가자가 많음: 셀을 더 압축하지 않고 readable minimum을 보존한 채 matrix wrapper만 가로 스크롤한다.

390px 기준 실제 결과는 2명 `244px`, 3명 `328px`, 5명 `404px`이다. 2명은 card 내부 좌우 `63px`, 3명은 좌우 `21px` 여백이 생기며, 5명은 card 폭을 넘어 내부 scroll로 전환된다.

모든 폭 계산은 `matrix-members-{N}` build-time 정적 CSS로 수행한다. React runtime 계산과 inline style은 없어 production strict CSP에서도 직접 진입·경기 입력 복귀·새로고침 결과가 같다.

## 최종 원인과 정정 이력

1. 전역 `html min-width`가 320px non-overlay scrollbar 조건에서 document overflow와 history scroll 복원을 만들었다.
2. 참가자 수 기반 matrix width를 React inline CSS 변수로 전달해 strict CSP가 서버 렌더·새로고침의 값을 차단하고 client 복귀에서는 다시 적용했다.
3. Stage 6은 table을 wrapper 폭으로 강제 압축해 셀 여백과 가독성을 없앴다.
4. Stage 7은 readable minimum을 복원했지만 2명 표에도 큰 desktop comfort width를 사용해 표가 참가자 수에 비해 과도하게 넓었다.
5. Stage 8에서 mobile preferred width와 desktop comfort width를 분리해 참가자 수에 비례하는 최종 UI를 구현했다.

## 변경 파일과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/globals.css` | root 고정 minimum 제거, mobile preferred·readable minimum·desktop comfort 정적 width utility 추가 | document와 matrix width |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | inline CSS 제거, mobile preferred width, minimum, 열 너비, 내부 scroll 적용 | 모바일 현황표 geometry·spacing·CSP |
| `src/app/r/[roomCode]/_matrix/room-matrix-view-data.ts` | runtime UI pixel 계산과 `tableSize` 제거 | matrix view model 책임 축소 |
| `tests/ui/room-mobile-layout.test.ts` | root·Shell·wrapper·mobile preferred·minimum·621px 전환·CSP-safe CSS 계약 | 모바일 회귀 방어 |
| `tests/ui/room-status-layout.test.ts` | Task #177의 데스크톱 표면 계약을 Task #176의 정적 CSS·모바일 폭 계약과 결합 | `origin/main` 의미 충돌 회귀 방어 |
| `tests/domain/room/room-matrix-view-data.test.ts` | 제거된 pixel 계산 assertion 정리 | view data 책임 유지 |
| `mydocs/plans/task_176.md`, `task_176_impl.md` | 최초 계획과 Stage 1~8 정정 수용 기준 | 내부 계획 |
| `mydocs/working/task_176_stage1.md` ~ `task_176_stage8.md` | 조사·오진·재진단·UI 재정정의 단계별 근거 | 단계 이력 |
| `mydocs/report/task_176_report.md` | 최종 원인·구현·검증·후속 작업 | 최종 결과 진실 원천 |

table 데이터, 정렬, 점수 입력, Realtime, navigation, CSP 정책은 변경하지 않았다.

## 최종 폭 공식

정적 `matrix-members-{N}` utility는 세 가지 폭을 분리한다.

| 용도 | 공식 | 적용 |
|---|---|---|
| mobile preferred | `76px + N × 84px` | 620px 이하에서 참가자 수에 비례한 보기 좋은 폭 |
| mobile minimum | `44px + N × 72px` | 셀 가독성 하한과 내부 scroll 전환 |
| desktop comfort | `104px + N × 136px + aggregate` | 621px 이상에서 기존 넓은 화면 배치 |

table width는 모바일에서 `min(100%, mobile preferred)`이고 mobile minimum보다 작아지지 않는다. `mx-auto`가 compact table을 card 가운데 배치한다. 621px 이상에서는 기존 comfort width, 960px 이상에서는 aggregate 포함 wide minimum을 유지한다.

## `origin/main` 통합과 충돌 해결

- 통합 기준: `origin/main` `788a9a30`
- 통합 커밋: `6e62026b` (`Merge remote-tracking branch 'origin/main' into local/task176`)
- 텍스트 충돌: 없음
- 의미 충돌: 1건 — `tests/ui/room-status-layout.test.ts`가 Task #177 당시의 React inline CSS 변수 주입을 계속 요구했다.

Task #177의 960px 이상 muted stage와 `w-fit` 중앙 배치는 유지하고, Task #176의 `matrix-members-{N}` 정적 CSS·모바일 preferred width·CSP 무인라인 스타일 계약을 진실 원천으로 삼았다. 테스트도 두 계약을 동시에 검증하도록 정정했다. 따라서 960px 미만의 모바일 폭 단계는 보존되고, 960px 이상에서만 Task #177의 데스크톱 표면이 추가된다.

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다.

| 산출물 | 계획 위치 | 실제 위치 | 결과 |
|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `task_176.md`, `task_176_impl.md` | OK |
| 단계 보고서 | `mydocs/working/` | `task_176_stage1.md` ~ `task_176_stage8.md` | OK |
| 최종 보고서 | `mydocs/report/` | `task_176_report.md` | OK |
| 공식 제품 문서 | 변경 없음 | 변경 없음 | OK |

## 단계별 결과

- Stage 1: [task_176_stage1.md](../working/task_176_stage1.md) — root minimum과 document scroll restoration 조사
- Stage 2: [task_176_stage2.md](../working/task_176_stage2.md) — root minimum 제거와 최초 회귀 테스트
- Stage 3: [task_176_stage3.md](../working/task_176_stage3.md) — 최초 가설 기준 통합 검증; production table 차이를 놓침
- Stage 4: [task_176_stage4.md](../working/task_176_stage4.md) — strict CSP와 inline matrix 변수의 경로별 차이 확정
- Stage 5: [task_176_stage5.md](../working/task_176_stage5.md) — inline 계산을 CSP-safe 정적 CSS로 전환
- Stage 6: [task_176_stage6.md](../working/task_176_stage6.md) — table 압축으로 내부 spacing을 없애 최종 기준에서 폐기
- Stage 7: [task_176_stage7.md](../working/task_176_stage7.md) — readable minimum·cell padding·wrapper 내부 scroll 복원
- Stage 8: [task_176_stage8.md](../working/task_176_stage8.md) — 참가자 수별 mobile preferred width로 compact·fill·scroll 단계 구현

## 참가자 수별 production 검증

Stage 8에서 `pnpm local:final -- 176`과 설치된 Edge의 작업공간 밖 격리 profile을 사용했다. 320px·390px에서 2명·3명·5명 경기방을 각각 생성하고 원본 렌더링과 geometry를 비교했다. `origin/main` 통합 후에는 모바일 선언이 그대로 유지되고 Task #177 선언이 모두 `min-[960px]`에 한정되는지 대상 테스트와 production build로 다시 확인했다.

| viewport | 참가자 | wrapper client/scroll | table width | card 내부 좌우 여백 | 상태 | 결과 |
|---|---:|---:|---:|---:|---|---|
| 320px | 2명 | 298 / 298px | 244px | 28 / 28px | compact centered | OK |
| 320px | 3명 | 298 / 298px | 298px | 0 / 0px | fill | OK |
| 320px | 5명 | 298 / 404px | 404px | wrapper 내부 scroll | readable minimum | OK |
| 390px | 2명 | 368 / 368px | 244px | 63 / 63px | compact centered | OK |
| 390px | 3명 | 368 / 368px | 328px | 21 / 21px | medium centered | OK |
| 390px | 5명 | 368 / 404px | 404px | wrapper 내부 scroll | readable minimum | OK |

시각 확인 결과:

- 2명은 불필요하게 빈 셀을 늘리지 않고 card 중앙에 compact matrix를 형성한다.
- 3명은 compact와 full-width 사이의 자연스러운 중간 크기를 만든다.
- 5명은 이름·점수·결과 입력 링크의 spacing을 보존하고 다음 열 일부로 scroll affordance를 제공한다.
- 모든 경우 rounded card, muted header, sticky 선수 열, 아래 순위 요약과의 spacing rhythm이 유지된다.

5명 방에서 실제 `M1` 링크와 경기 입력 화면의 `돌아가기`를 사용했다. 320px direct·returned·reloaded는 table `404px`, wrapper `298/404px`, 390px은 table `404px`, wrapper `368/404px`로 모두 같았다. 두 viewport 모두 Shell 좌우 gutter `10px`, document client/scroll 동일, `scrollX=0`, table inline style 없음이었다.

Stage 7에서 확인한 620·621·667×375·768·1000px geometry는 Stage 8의 621px 이상 comfort override로 유지된다.

## 수용 기준과 통합 검증

| 수용 기준 | 결과 |
|---|---|
| 참가자가 적으면 모바일 table이 적절히 줄어든다. | OK — 390px에서 2명 244px, 3명 328px |
| 참가자가 늘면 fill 후 내부 scroll로 자연스럽게 전환된다. | OK — 320px 3명 fill, 5명 404px 내부 scroll |
| table 내부 여백과 읽기 좋은 셀 폭이 유지된다. | OK — readable minimum과 기존 72px mobile 열 계약 유지 |
| 직접 진입·경기 입력 복귀·새로고침 geometry가 같다. | OK — 5명 320·390px에서 세 경로 동일 |
| 바깥 Shell gutter와 document 폭이 유지된다. | OK — 좌우 10px, document overflow 없음 |
| strict CSP가 layout 값을 무효화하지 않는다. | OK — inline style 없음, external static CSS 적용 |
| semantic table·sticky 열·접근 가능한 경기 링크가 유지된다. | OK — 기존 markup·ARIA·focus class 유지 |
| Task #177의 데스크톱 배치와 Task #176의 모바일 정적 폭이 함께 유지된다. | OK — 960px 이상 stage·`w-fit`, 모바일 preferred·minimum·무인라인 스타일 동시 검증 |
| 전체 자동 검증과 production build가 통과한다. | OK — 병합 후 표적 11/11, 전체 516/516, lint 310 files, build 성공 |
| 검증 환경을 종료한다. | OK — 포트 10176·9228, Compose container·network 없음 |

최종 실행 결과:

- 병합 직후 표적 테스트: 10/11 통과 — Task #177의 이전 inline style 기대 1건을 의미 충돌로 식별
- 충돌 해결 후 표적 테스트: 11/11 통과
- `pnpm lint`: 310 files checked, 오류 없음
- `pnpm test`: 516 tests, 86 suites, 516 pass, 0 fail
- `pnpm build`: Next.js 16.2.10 production build 성공
- Stage 8 `pnpm local:final -- 176`: Next.js 16.2.10 production build·실제 모바일 UI 검증 성공
- `git diff --check`: 경고 없음

## 잔여 위험과 후속 작업

- 긴 참가자 이름은 intrinsic width에 따라 preferred width보다 table을 넓힐 수 있지만 header 말줄임과 wrapper 내부 scroll로 document gutter를 보호한다.
- `origin/main`의 Task #177과 겹친 matrix desktop 영역은 이번 merge에서 의미 기반으로 해결했다. 이후 같은 영역이 다시 변경되면 모바일 정적 CSS와 960px 이상 데스크톱 계약을 함께 확인해야 한다.
- [Task #182](https://github.com/kdm1jkm/ttscore/issues/182)는 가능한 동적 UI layout 계산을 CSP-safe 정적 CSS로 전환하는 저장소 수준 후속 작업이다.

## 작업지시자 승인 요청

- 승인된 Task #176 소스 수정, Stage 8 production·시각 검증, `origin/main` merge, 의미 충돌 해결, 병합 후 전체 자동 검증과 최종보고서 재작성까지 완료했다.
- 다음 단계인 `publish/task176` 원격 push와 PR 게시를 진행하려면 작업지시자 승인이 필요하다.
- PR merge와 Issue 종료는 별도 merge 승인 전 수행하지 않는다.
