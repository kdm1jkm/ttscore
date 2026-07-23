# 최종 보고서 — main merge 후 전체 오류·잠복 위험 전수 조사

GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)

## 작업 요약

- 대상 이슈: #148
- 단계 수: 4 + origin/main 병합 후 확대 재조사
- 작업 목적: main merge 후 production 배포, CI, deployment, 운영 smoke, 문서상 pending/검증 한계까지 전수 조사해 실제 오류·잠복 위험·제외 사례를 분리한다.

처음 작성한 보고서는 `Deploy Supabase migrations`에 과집중했다. 작업지시자의 추가 지시로 범위를 전체 merge 오류 가능성으로 확장했고, GitHub Actions 전체 workflow, deployments/statuses 전체, `mydocs/` 최종·단계 보고서의 MISS/PENDING/검증 한계/잔여 위험까지 다시 확인했다.

Task #148은 조사 task다. 이 task에서 제품 코드, migration, 운영 DB, workflow를 직접 수정하지 않았다. 복구 여부는 별도 후속 PR의 결과로만 기록한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/plans/task_148.md` | 수행계획서 | 최초 조사 범위·문서 위치·검증 기준 |
| `mydocs/plans/task_148_impl.md` | Stage 1~4 구현계획서 | 단계 산출물·검증 명령·커밋 계획 |
| `mydocs/working/task_148_stage1.md` | 최초 조사 기준과 조회 범위 | PR/run 범위 기준 |
| `mydocs/working/task_148_stage2.md` | Actions/deployment 이력 상세 | production migration failure 근거 |
| `mydocs/working/task_148_stage3.md` | PR/Issue/보고서 교차 검토 | 최초 적발·제외 사례 판정 근거 |
| `mydocs/working/task_148_stage4.md` | 최종 보고서와 확대 재조사 검증 결과 | 전체 오류 범위 재조사 기록 |
| `mydocs/report/task_148_report.md` | 최종 조사 보고서 | 실제 오류, 잠복 위험, 제외 사례 표 |

## 문서 위치 검증

제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성·이동·수정하지 않았다. 조사 산출물은 수행계획서에서 승인된 내부 작업 산출물 경로인 `mydocs/`에만 작성했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/report/task_148_report.md` | `mydocs/report/` | `mydocs/report/task_148_report.md` | OK | 조사 최종 보고서 |
| `mydocs/working/task_148_stage{1,2,3,4}.md` | `mydocs/working/` | `mydocs/working/` | OK | 단계별 보고서 위치 규칙과 일치 |
| 제품/운영 절차 문서 | 변경 없음 | 해당 없음 | OK | 이번 task는 조사만 수행 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 조사 기준 문서화 | 없음 | Stage 1~4 보고서와 최종 보고서 |
| active workflow | 미확정 | 3개: `Deploy Supabase migrations`, `Verify`, `Copilot` |
| main branch/push non-success Actions | 미확정 | 3건: migration failure 2건, Verify failure 1건 |
| 최근 200개 cancelled/skipped Actions | 미확정 | 0건 |
| production/main deployment 대조 | 미확정 | workflow 연계 11건, failure 2건 |
| deployment failure/error | 미확정 | production failure 2건, error 0건 |
| 문서상 운영 smoke 실제 MISS | 미확정 | 1계열: Task #140 운영 Realtime smoke |
| 최종 실제 오류 계열 | 미확정 | 4계열 |
| 잠복 위험·검증 한계 계열 | 미확정 | 5계열 |
| Task #148이 직접 수정한 사례 | 해당 없음 | 0건 |

## 조사 범위와 분류 기준

### 포함 — 실제 오류

- main merge commit 또는 main deployment SHA에서 Actions/deployment가 failure인 경우.
- main push에서 `Verify`가 failure인 경우.
- merge/deploy 후 운영 smoke에서 저장 실패, Realtime 실패, 화면 실패 등 사용자 경로 오류가 문서상 MISS로 기록된 경우.

### 포함 — 잠복 위험

- 최종 보고서나 단계 보고서에 MISS/PENDING/검증 한계/잔여 위험으로 남았고, main merge 후 같은 영역에서 오류가 날 수 있는 경우.
- 실제 오류 발현 근거는 없지만 배포 환경, 브라우저, 운영 Supabase, Realtime, conflict resolution 등 merge 후 검증 gap이 명시된 경우.

### 제외

- PR 내부 branch/head 단계의 일반 실패가 후속 commit이나 main push success로 수렴한 경우.
- deployment `inactive`처럼 success 뒤 superseded된 상태.
- production/main failure와 직접 연결되지 않는 preview/inactive 기록.
- Task #148 또는 후속 PR이 고친 사실 자체는 적발 사례에서 제거하지 않는다. 적발 사례는 실패 이력이고, 복구는 별도 상태다.

## 실제 오류 계열

| # | 범주 | PR/Task | Commit/SHA | 근거 | 오류 내용 | merge 후 오류 판정 | 복구 상태 |
|---:|---|---|---|---|---|---|---|
| 1 | Production migration deployment | PR #131 / Task #128 → Issue #134 | merge `4da1f4a626f84b43355164b7c030ffd1678a93c4`, head `c7cb2115936f2f29acfc8ca3440abf762084161b` | `Deploy Supabase migrations` run `29686810215`, deployment `5510576801` failure | `Preview pending migrations`에서 `20260719120000_separate_room_realtime_event.sql`이 production remote latest보다 이른 migration으로 감지되어 실패 | 실제 main merge 후 production deployment failure | 완료 — Task #134 / PR #135, run `29689284803` success |
| 2 | Production migration deployment | PR #147 / Task #28 → Issue #148/#149 | merge `cc83402187b4231501b9e3309f6727ade4bf6878`, head `91bcc937e78983359626b4321516442b77519f4b` | `Deploy Supabase migrations` run `29935079818`, deployment `5558492594` failure | `20260719090000_add_event_competition_storage.sql`, `20260719120000_add_room_tournament_ownership.sql`이 production remote history 앞에 삽입되어 실패 | 실제 main merge 후 production deployment failure | 완료 — Task #149 / PR #152, run `30016333287`, deployment `5574277698` success |
| 3 | Main CI red | 직접 main push `Update agent git workflow notes` | SHA `4216ae9a40c24bdeb9fea73dc0a449b23593e24c` | `Verify` run `28852969292` failure | `pnpm verify` 중 `tests/room-model.test.ts` 실패. expected `시합: 07/06 12:34`, actual `시합: 07/06 03:34`; 시간대/기본값 테스트 계열 | main push 후 CI failure. PR merge에는 매핑되지 않지만 전체 main 오류 범위에는 포함 | 이후 main `Verify` run들이 success. 현재 재발 근거 없음 |
| 4 | 운영 Realtime smoke | Task #140 / Issue #140 / PR #143 | PR #143 head `d8660805298498f43853e1c5fd19a394ce2ba722` | `mydocs/report/task_140_report.md:45-50`, `:83-93` | 운영 상세 점수와 `세트 점수만` 두 브라우저 smoke에서 저장은 성공했지만 열린 조회 화면이 10초 내 no-refresh 갱신되지 않음 | merge/deploy 후 운영 사용자 경로 smoke MISS | 미완료/부분. 설정·secret·Supabase 정책 확인과 재-smoke가 후속 후보로 남음 |

## 잠복 위험·검증 한계 계열

| # | PR/Task | 근거 | 위험 내용 | 판정 | 후속 상태 |
|---:|---|---|---|---|---|
| 1 | Task #120 / PR #130 | `mydocs/report/task_120_report.md:80-83`, `:98-103` | `.env` 부재로 실제 Supabase 생성 요청의 pending/error/success 네트워크 흐름과 유효한 `/r/[roomCode]` 연결 회귀 미확인. 배포 브라우저 테마·확대·reduced motion 미확인 | 잠복 위험. 실제 main 오류 발현 근거 없음 | 남음 — 배포 환경 `/create` 생성 상태와 브라우저 접근성 확인 후보 |
| 2 | Task #28 / PR #147 | `mydocs/report/task_28_report.md:98-107` | 외부 LLM JSON 붙여넣기→저장·실행 E2E 미자동화. Event/Competition 전용 Realtime/revision recovery 후속 범위 | 잠복 위험. migration 실패는 실제 오류였지만 이 E2E gap 자체가 발현됐다는 근거는 없음 | 남음 — Event/Competition Realtime, 결과 취합 UX, LLM paste E2E 후보 |
| 3 | Task #137 / PR #144 | `mydocs/report/task_137_report.md:56`, `:66`, `:73-80` | production JavaScript 활성 Chromium dynamic route load 실패와 CSP inline style 차단 관측. local direct Broadcast `CHANNEL_ERROR`로 no-refresh Realtime 확인 한계 | 혼합. read-only 큰 점수 표시는 제품 오류로 수정됐고, CSP/hydration·Realtime은 별도 잠복 위험 | 일부 남음 — CSP/hydration 별도 이슈 후보, 운영 Realtime 재확인 필요 |
| 4 | Task #145 / PR #146 | `mydocs/report/task_145_report.md:71-80` | `pnpm lint/build`가 workspace `packages` 필드 문제로 실행 전 실패해 direct binary 대체. hosted 운영 latency/Broadcast 실패율 미계측. partitionless 검증 후 연속 smoke 시 partition 복구 필요 | 잠복 위험/검증 한계. 로컬 두 세션 smoke는 OK, 운영 발현 근거 없음 | 남음 — pnpm workspace 호환성, 운영 latency/Broadcast 계측 후보 |
| 5 | Task #150 / PR #151 | `mydocs/report/task_150_report.md:50-57`, `:70-82` | 기존 conflict 절차가 marker 삭제/ours/theirs 선택만으로 semantic conflict를 놓칠 수 있었던 절차 위험 | 잠복 위험을 절차 개선으로 처리. production failure 아님 | 완료 — 문서·PR template·계약 테스트 추가. 실제 conflict E2E는 변경 성격상 미수행 한계 |

## 제외 사례

| 대상 | Run/SHA | 제외 사유 |
|---|---|---|
| PR #135 / Task #134 | run `29689284803`, merge `06487b05bbe66dba1be56a1af9a28a3ac45a0543` | PR #131 실패를 복구한 후속 수정 PR이며 post-merge `Deploy Supabase migrations` success |
| PR #152 / Task #149 | run `30016333287`, merge `b6ac1f545f27380f36fd159b3baeb4bd613de8fb` | PR #147 실패를 복구한 후속 수정 PR이며 post-merge `Deploy Supabase migrations`와 deployment `5574277698` success |
| PR 내부 Verify failure 7건 | `29673671376`, `29667743956`, `29667539015`, `29170074948`, `29170012747`, `29167248651`, `28888374776` | PR branch 내부 failure. 각 PR의 최종 head 또는 main push run은 success로 수렴 |
| 최근 200개 cancelled/skipped Actions | 없음 | `gh run list --status cancelled/skipped --limit 200` 결과 없음 |
| Copilot workflow | 최근 관찰 run success | main/push/merge non-success 없음 |
| deployment inactive records | production/balanced-wonder inactive | success 후 superseded/inactive 상태. failure/error와 분리 |
| 성공한 production/main deployments 9건 | `5574277698`, `5542964574`, `5511136832`, `5509363619`, `5509127879`, `5508595590`, `5506818859`, `5498257012`, `5497784022` | deployment status가 success 또는 이후 inactive이고 failure/error 없음 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 조사 범위와 기준이 명확히 기록된다. | OK — Actions 전체, deployments 전체, 문서상 MISS/PENDING/검증 한계까지 포함 기준을 확장했다. |
| 적발된 모든 사례가 표로 정리된다. | OK — 실제 오류 4계열, 잠복 위험 5계열, 제외 사례를 표로 분리했다. |
| 각 사례는 PR 번호, merge commit 또는 head SHA, workflow/deployment run, 실패 단계, 원인, 후속 상태를 포함한다. | OK — 가능한 경우 모두 포함했고, 직접 main push처럼 PR이 없는 경우 SHA와 run을 명시했다. |
| 문제가 아닌 사례는 제외 기준과 함께 설명된다. | OK — PR 내부 failure, cancelled/skipped 없음, inactive deployment, success deployment를 제외 표로 분리했다. |
| PR #147 / Task #28 실패가 조사 결과에 포함된다. | OK — 실제 오류 #2에 포함하고 PR #152 복구 success를 기록했다. |
| `gh run list`, `gh run view`, GitHub deployment API 조회 결과를 근거로 한다. | OK — workflow list, main run 전체, failure run 상세, deployment/status 조회를 수행했다. |
| 관련 PR/Issue 문서를 확인한다. | OK — PR #131/#135/#143/#147/#151/#152 및 Issue/보고서 #28/#120/#137/#140/#145/#148/#149/#150 계열을 확인했다. |
| 조사 보고서를 작성한다. | OK — `mydocs/report/task_148_report.md`를 전체 범위로 재작성했다. |
| 조사 결과가 후속 수정 task에서 참조 가능하다. | OK — 실제 오류·잠복 위험·제외 기준을 별도 표로 분리했다. |

### 단계별 검증 결과

- Stage 1: [task_148_stage1.md](../working/task_148_stage1.md) — 최초 PR/run 범위 확정.
- Stage 2: [task_148_stage2.md](../working/task_148_stage2.md) — migration deployment failure 2건 상세 확인.
- Stage 3: [task_148_stage3.md](../working/task_148_stage3.md) — PR/Issue/report 교차 검토.
- Stage 4: [task_148_stage4.md](../working/task_148_stage4.md) — origin/main 병합, 전체 Actions/deployment/docs 확대 재조사, 보고서 재작성 검증.

## 잔여 위험과 후속 작업

### 잔여 위험

- GitHub Actions와 deployments는 현재 API에서 접근 가능한 run/status 기준이다. 삭제된 run, 외부 배포 플랫폼 내부 로그, Supabase Dashboard/배포 콘솔 비공개 설정은 직접 확인하지 못했다.
- 운영 Realtime smoke MISS(Task #140)는 문서상 실제 운영 오류로 분류했지만, 현재 운영에서 여전히 재현되는지는 이번 task에서 새 smoke를 실행하지 않았다.
- 잠복 위험은 문서상 검증 한계와 잔여 위험 기준이다. 실제 오류 여부는 별도 재현 task가 필요하다.

### 등록한 후속 Issue

작업지시자의 “남은 부분을 적절히 issue로 만든 다음에 pr 올려” 지시에 따라, 실제 수정·재검증이 필요한 잔여 항목은 별도 열린 Issue로 등록했다.

| Issue | 후속 범위 | 출처 |
|---:|---|---|
| [#153](https://github.com/kdm1jkm/ttscore/issues/153) | 운영 Realtime smoke MISS 재현 및 설정/secret/Supabase policy 확인 | Task #140, Task #148 실제 오류 #4 |
| [#154](https://github.com/kdm1jkm/ttscore/issues/154) | `/create` 실제 Supabase pending/error/success와 유효 room 진입 배포 smoke | Task #120 잠복 위험 |
| [#155](https://github.com/kdm1jkm/ttscore/issues/155) | Event·Competition LLM paste E2E와 Realtime/revision recovery 회귀 검증 | Task #28 잠복 위험 |
| [#156](https://github.com/kdm1jkm/ttscore/issues/156) | production CSP/hydration 오류와 no-refresh Realtime 재확인 | Task #137 잠복 위험 |
| [#157](https://github.com/kdm1jkm/ttscore/issues/157) | pnpm workspace script 호환성 복구와 hosted Realtime latency/Broadcast 계측 | Task #145 잠복 위험 |

새 migration PR의 production remote history dry-run/list gate는 이미 Task #149/PR #152 복구와 Task #150/PR #151 절차 보강 범위에서 다뤘으므로 별도 신규 Issue로 등록하지 않았다.

## 작업지시자 승인 요청

- 전체 범위 재조사 결과, 실제 오류·잠복 위험·제외 사례 분류, 후속 Issue #153~#157 등록 상태를 기준으로 PR을 게시한다.
