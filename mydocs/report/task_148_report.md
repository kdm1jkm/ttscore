# 최종 보고서 — main merge 후 배포 검증 누락 사례 전수 조사

GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)

## 작업 요약

- 대상 이슈: #148
- 단계 수: 4
- 작업 목적: main merge 후 production 배포 또는 배포 전제 검증이 실패한 사례를 전수 조사하고, 단순 CI 실패와 운영 배포 검증 누락을 분리한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/plans/task_148.md` | 수행계획서 | 작업 범위·문서 위치·검증 기준 |
| `mydocs/plans/task_148_impl.md` | Stage 1~4 구현계획서 | 단계 산출물·검증 명령·커밋 계획 |
| `mydocs/working/task_148_stage1.md` | 조사 기준과 조회 범위 | 전수 조사 기준, PR/run 범위 |
| `mydocs/working/task_148_stage2.md` | Actions/deployment 이력 상세 | production deployment failure 근거 |
| `mydocs/working/task_148_stage3.md` | PR/Issue/보고서 교차 검토 | 적발·제외 사례 판정 근거 |
| `mydocs/working/task_148_stage4.md` | 최종 보고서 검증 결과 | Stage 4 산출물·검증 기록 |
| `mydocs/report/task_148_report.md` | 최종 조사 보고서 | 후속 task 참조용 적발 사례 표 |

## 문서 위치 검증

제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성·이동·수정하지 않았다. 조사 산출물은 수행계획서에서 승인된 내부 작업 산출물 경로인 `mydocs/`에만 작성했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/report/task_148_report.md` | `mydocs/report/` | `mydocs/report/task_148_report.md` | OK | 수행계획서의 문서 위치 판단과 일치 |
| `mydocs/working/task_148_stage{1,2,3,4}.md` | `mydocs/working/` | `mydocs/working/` | OK | 단계별 보고서 위치 규칙과 일치 |
| 제품/운영 절차 문서 | 변경 없음 | 해당 없음 | OK | 이번 task 제외 범위 유지 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 조사 기준 문서화 | 없음 | Stage 1 보고서 1건 |
| merged PR 조회 범위 | 미확정 | main 대상 merged PR 71건, PR #1~#147 |
| `Deploy Supabase migrations` 조회 범위 | 미확정 | workflow run 10건 |
| `Deploy Supabase migrations` failure | 미확정 | 2건 적발 |
| production/main deployment 대조 | 미확정 | 최근 workflow 연계 10건 대조 |
| `Verify` failure 제외 검토 | 미확정 | 3건 제외 |
| 최종 적발 사례 | 미확정 | 2건 |
| 후속 완료 사례 | 미확정 | 1건: PR #131 → Task #134/PR #135 |
| 후속 필요 사례 | 미확정 | 1건: PR #147 / Task #28 |

## 조사 범위와 제외 기준

### 포함 기준

- main merge commit 또는 main deployment SHA에서 production `Deploy Supabase migrations`가 실패한 경우.
- main merge 이후 production 배포 전제 검증이 실패해 운영 배포 gate가 충족되지 않은 경우.
- 실패 원인이 단순 테스트 실패가 아니라 remote production 상태와 merge된 저장소 상태의 불일치인 경우.

### 제외 기준

- PR 내부 branch/head 단계의 일반 `Verify` 실패.
- main merge commit 또는 production deployment status와 직접 연결되지 않는 failure.
- 동일 실패를 복구한 후속 PR이 post-merge deployment를 성공시킨 경우.
- 취소·skipped 또는 운영 배포와 직접 연결되지 않는 run.

## 적발 사례

| 사례 | PR | Task/Issue | Commit | Workflow/deployment run | 실패 단계 | 원인 | 누락된 merge gate | 영향도 | 후속 필요 여부 |
|---|---:|---|---|---|---|---|---|---|---|
| 1 | [#131](https://github.com/kdm1jkm/ttscore/pull/131) | Task #128 → Issue #134 | merge `4da1f4a626f84b43355164b7c030ffd1678a93c4`, head `c7cb2115936f2f29acfc8ca3440abf762084161b` | [`Deploy Supabase migrations` run `29686810215`](https://github.com/kdm1jkm/ttscore/actions/runs/29686810215), deployment `5510576801` failure | `Preview pending migrations` | production DB에는 `20260719153000_decouple_room_broadcast.sql`이 이미 적용됐고, 로컬에는 더 이른 `20260719120000_separate_room_realtime_event.sql`이 남아 Supabase CLI가 역삽입을 거부 | migration 변경 PR merge 전 production migration history와 local history의 단조 증가 dry-run/list gate 부재 | production migration 배포 중단 | 완료 — Task #134/PR #135가 canonical history 정리, run `29689284803` success |
| 2 | [#147](https://github.com/kdm1jkm/ttscore/pull/147) | Task #28 | merge `cc83402187b4231501b9e3309f6727ade4bf6878`, head `91bcc937e78983359626b4321516442b77519f4b` | [`Deploy Supabase migrations` run `29935079818`](https://github.com/kdm1jkm/ttscore/actions/runs/29935079818), deployment `5558492594` failure | `Preview pending migrations` | production DB에는 `20260719153000` 이후 history가 있고, PR #147 merge에는 더 이른 `20260719090000_add_event_competition_storage.sql`, `20260719120000_add_room_tournament_ownership.sql`이 포함되어 Supabase CLI가 역삽입을 거부 | Task #134에서 남긴 production workflow 재검증 pending과 migration 추가 PR의 remote dry-run/list gate가 merge 전에 강제되지 않음 | production migration 배포 중단 재발 | 필요 — migration history 정합성 후속 수정 task 필요 |

## 제외 사례

| 대상 | Run/SHA | 제외 사유 |
|---|---|---|
| PR #135 / Task #134 | run `29689284803`, merge `06487b05bbe66dba1be56a1af9a28a3ac45a0543` | PR #131 실패를 복구한 후속 수정 PR이며 post-merge `Deploy Supabase migrations`가 success였다. |
| `Verify` failure `29673671376` | head `8c0c2e9901085d8db28c7e02b437ed77e61cfc19` | PR 검색은 PR #113을 반환했지만 merge commit `ac661247817f5e8c09bc3842043f5d11830aacb3`와 일치하지 않는다. main merge 후 production 배포 검증 실패가 아니다. |
| `Verify` failure `29667743956` | head `226e008fe0a6f7786891314517429b8a7d7c84b8` | PR 검색은 PR #103을 반환했지만 PR #103 merge commit `6438ad0588d660b46ebc8a725797cef78b08dfa9` 및 head `bdf3d418c6b6647a62271dbc9bd93377e4cdfebb`와 일치하지 않는다. PR 내부 실패로 분류한다. |
| `Verify` failure `29667539015` | head `5154f5b2d6ba63e75ba6710714f010d5ec60b39d` | PR 검색은 PR #103을 반환했지만 PR #103 merge commit/head와 일치하지 않는다. PR 내부 실패로 분류한다. |
| 성공한 production/main deployments 8건 | `5542964574`, `5511136832`, `5509363619`, `5509127879`, `5508595590`, `5506818859`, `5498257012`, `5497784022` | deployment status가 success 또는 이후 inactive이고 failure status가 없다. |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 조사 범위와 기준이 명확히 기록된다. | OK — Stage 1과 본 보고서에 포함·제외 기준, PR/run/deployment 조회 범위를 기록했다. |
| 적발된 모든 사례가 표로 정리된다. | OK — 적발 사례 2건을 표로 정리했다. |
| 각 사례는 PR 번호, merge commit 또는 head SHA, workflow run, 실패 단계, 원인, 후속 필요 여부를 포함한다. | OK — 적발 사례 표에 모두 포함했다. |
| 문제가 아닌 사례는 제외 기준과 함께 설명된다. | OK — PR #135, Verify failure 3건, 성공 deployment 8건을 제외 표에 기록했다. |
| 이번 PR #147 / Task #28 실패가 조사 결과에 포함된다. | OK — 사례 2로 포함했다. |
| `gh run list`, `gh run view`, GitHub deployment API 조회 결과를 근거로 한다. | OK — Stage 1~2 보고서에 명령과 핵심 결과를 기록했다. |
| 관련 PR/Issue 문서를 확인한다. | OK — PR #131/#135/#147, Issue #28/#128/#134/#148, `mydocs/` 보고서를 확인했다. |
| 조사 보고서를 작성한다. | OK — `mydocs/report/task_148_report.md` 작성. |
| 조사 결과가 후속 수정 task에서 참조 가능하다. | OK — 적발 사례 표가 후속 필요 여부와 원본 run/deployment/PR 링크를 포함한다. |

### 단계별 검증 결과

- Stage 1: [task_148_stage1.md](../working/task_148_stage1.md) — merged PR 71건, `Deploy Supabase migrations` 10건, `Verify` 최근 100건 조회와 실패 범위 확정.
- Stage 2: [task_148_stage2.md](../working/task_148_stage2.md) — run `29935079818`, `29686810215`의 실패 단계·로그·deployment status 대조.
- Stage 3: [task_148_stage3.md](../working/task_148_stage3.md) — PR/Issue/report 교차 검토로 적발 2건과 제외 사례 확정.
- Stage 4: [task_148_stage4.md](../working/task_148_stage4.md) — 최종 보고서 수용 기준 검증, `git diff --check`, `git status --short` 확인.

## 잔여 위험과 후속 작업

### 잔여 위험

- `Verify` failure 3건은 main merge commit 또는 production deployment status와 직접 연결되지 않아 제외했다. 더 세밀한 forensic이 필요하면 각 branch run의 PR timeline을 별도 조사할 수 있다.
- GitHub 조회는 현재 접근 가능한 Actions/deployment API 이력을 기준으로 했다. 삭제된 run이나 외부 배포 시스템 로그는 이번 범위에 없었다.

### 후속 작업 후보

- PR #147 / Task #28의 production migration history 충돌 수정 task 등록 또는 기존 후속 task 연결.
- migration 추가·삭제 PR에서 production remote migration list/dry-run을 merge gate로 강제하는 절차·CI 개선 task 등록.
- Task #134가 남긴 "PR merge 후 production workflow 재검증 완료 전 merge 금지" 권고가 실제 PR gate로 반영되지 않은 원인 분석.

## 작업지시자 승인 요청

- 최종 보고서와 적발·제외 사례 판정을 승인하면 PR 게시 절차로 진행한다.
