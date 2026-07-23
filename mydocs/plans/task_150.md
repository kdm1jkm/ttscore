# Task #150 수행계획서

GitHub Issue: [#150](https://github.com/kdm1jkm/ttscore/issues/150)

## 목적

Git merge와 conflict resolution을 marker 제거, `ours/theirs` 선택, 초록불 확인만으로 끝내지 않고 **양쪽 변경의 의도와 최종 코드의 의미**를 확인하는 절차로 고정한다. 특히 `origin/main` merge, PR head 갱신 중 충돌, 같은 파일의 기능·문서·workflow 충돌을 해결할 때 두 변경의 계약을 모두 읽고 보존하거나 명시적으로 버리는 기준, 관련 callsite·문서·테스트까지 확인하는 기준을 문서화한다.

이번 task는 merge conflict 처리 절차 보강 작업이다. 운영 DB 직접 변경, GitHub branch protection 요금제 변경, Vercel 배포 의존성 구조 이전, Task #28 migration 복구 자체는 수행하지 않는다.

## 배경

PR #147의 production workflow 실패와 Task #134 / PR #135의 pending 운영 검증 기록은 표면 증상이다. 작업지시자의 핵심 요구는 "merge 관련 제대로 해야 한다"이며, 이번 계획에서 해석한 핵심 문제는 PR 자체나 migration 자체가 아니라 **merge conflict를 대충 해결해 의미가 깨지는 위험**이다.

즉, 충돌 파일에서 marker만 지우거나 한쪽 변경을 기계적으로 선택하면 테스트가 일부 통과하더라도 실제 계약, 문서 절차, workflow 순서, 데이터 호환성이 깨질 수 있다. 하이퍼-워터폴의 `origin/main` merge 예외 절차와 PR head 갱신 절차에는 "어떻게 충돌을 의미적으로 해결하는가"가 더 명확히 필요하다.

참고 대상은 Issue #150, Issue #134, PR #135, PR #147, [`mydocs/manual/git_workflow_guide.md`](../manual/git_workflow_guide.md), [`mydocs/manual/task_workflow_guide.md`](../manual/task_workflow_guide.md), [`mydocs/manual/pr_command_guide.md`](../manual/pr_command_guide.md), [`mydocs/manual/pr_process_guide.md`](../manual/pr_process_guide.md), [`.github/pull_request_template.md`](../../.github/pull_request_template.md)다.

## 범위

### 포함

- Git merge conflict를 의미적으로 해결하는 원칙 문서화
- 충돌 해결 전 양쪽 변경의 의도, 관련 이슈/단계 문서, 주변 코드·문서·테스트를 확인하는 절차 정의
- `ours`, `theirs`, marker 삭제, formatter 재실행만으로 충돌 해결을 끝내지 않는 금지 기준 정의
- 충돌 파일뿐 아니라 callsite, import/export, 문서 링크, workflow 순서, 테스트 계약까지 대조하는 기준 정의
- conflict-free merge에도 의미 충돌이 있을 수 있음을 명시하고, 변경 영역별 smoke/targeted 검증 기준 정의
- `origin/main` merge 예외 절차와 PR head 갱신 절차에서 conflict resolution 요약·검증·재승인 기준 보강
- PR template 또는 문서 계약 테스트가 conflict resolution 절차를 참조하도록 보강
- Task #134 / PR #135 / PR #147 사례는 migration 문제가 아니라 "후속 의미 확인 누락"의 사례로 일반화해 반영

### 제외

- GitHub branch protection 요금제 변경 또는 environment reviewer 강제 설정
- Vercel 배포를 GitHub Actions dependency graph로 이전
- 운영 DB 직접 변경, production migration 수동 적용, Supabase SQL Editor 실행
- Task #28 migration 복구 자체 또는 새 migration 작성
- merge 전략 변경. `rebase`, `squash`, force push는 기존 금지 기준을 유지한다.
- 자동 conflict resolver 도입 또는 대규모 Git tooling 제작

## 설계 방향

- [`mydocs/manual/git_workflow_guide.md`](../manual/git_workflow_guide.md)는 Git merge와 충돌 해결의 1차 진실 원천으로 둔다. 여기에 semantic conflict resolution 원칙, 금지 패턴, 의미 검증 기준을 추가한다.
- [`mydocs/manual/task_workflow_guide.md`](../manual/task_workflow_guide.md)는 단계 진행 중 `origin/main` merge 예외가 발생했을 때 충돌 해결·검증·보고·재승인 경계를 보강한다.
- [`mydocs/manual/pr_command_guide.md`](../manual/pr_command_guide.md)는 PR 생성 후 실제 충돌과 head 갱신 명령 흐름에서 conflict inventory, resolution summary, targeted 검증, 새 head 승인 재확인을 요구하도록 보강한다.
- [`mydocs/manual/pr_process_guide.md`](../manual/pr_process_guide.md)는 entrypoint로서 충돌 해결 기준을 `git_workflow_guide.md`와 `pr_command_guide.md`로 연결한다.
- [`.github/pull_request_template.md`](../../.github/pull_request_template.md)는 충돌 해결이 발생한 PR에서 어떤 충돌을 어떻게 의미적으로 해결했는지, 어떤 검증으로 확인했는지 남기는 표면으로 검토한다.
- migration과 production workflow는 "충돌 해결 이후 후속 의미 검증이 필요한 고위험 변경"의 예시로만 다룬다. 이번 task의 중심은 migration 배포 절차가 아니라 merge conflict resolution 품질 기준이다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/manual/git_workflow_guide.md` | 운영 매뉴얼 | 에이전트/내부 작업자 | `mydocs/manual/` | `docs/` | Git merge와 conflict resolution 기준의 1차 위치다. |
| `mydocs/manual/task_workflow_guide.md` | 운영 매뉴얼 | 에이전트/내부 작업자 | `mydocs/manual/` | `docs/` | 단계 진행 중 merge 예외·검증·승인 경계를 다루는 위치다. |
| `mydocs/manual/pr_command_guide.md` | 운영 매뉴얼 | 에이전트/내부 작업자 | `mydocs/manual/` | `docs/` | 실제 충돌 발생 시 PR head 갱신 명령과 재승인 흐름을 다룬다. |
| `mydocs/manual/pr_process_guide.md` | 운영 매뉴얼 | 에이전트/내부 작업자 | `mydocs/manual/` | `docs/` | PR 처리 entrypoint에서 충돌 해결 기준 문서로 연결한다. |
| `.github/pull_request_template.md` | GitHub 플랫폼 템플릿 | PR 작성자/리뷰어 | `.github/` | `mydocs/_templates/` | 충돌 해결 요약과 검증 근거를 PR 리뷰 표면에 남길 수 있다. |
| `tests/hyper-waterfall/merge-conflict-docs.test.ts` | 문서 계약 테스트 | 유지보수자 | `tests/hyper-waterfall/` | `tests/deployment/` | merge conflict 절차는 배포 전용이 아니므로 별도 Hyper-Waterfall 절차 테스트로 분리한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_150.md`
- 승인 후 `mydocs/plans/task_150_impl.md`
- 단계별 완료 후 `mydocs/working/task_150_stage{N}.md`
- 최종 완료 후 `mydocs/report/task_150_report.md`
- `tests/hyper-waterfall/merge-conflict-docs.test.ts` 또는 동등한 문서 계약 테스트

수정:

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/pr_process_guide.md`
- `.github/pull_request_template.md` 또는 기존 PR 검증 문구

이번 task 산출물:

- `mydocs/plans/task_150.md`
- `mydocs/plans/task_150_impl.md`
- `mydocs/working/task_150_stage{N}.md`
- `mydocs/report/task_150_report.md`

## 잠정 단계

- **Stage 1 — 기존 merge/conflict 절차 대조**
  - Git workflow, task workflow, PR command guide에서 `origin/main` merge, 실제 충돌, PR head 갱신 절차를 대조한다.
  - 검증 관점: 현재 문서가 충돌 해결의 의미 검증을 어디까지 요구하고 어디서 빠지는지 확인한다.
- **Stage 2 — semantic conflict resolution 기준 문서화**
  - Git/manual 문서에 conflict inventory, 양쪽 의도 확인, `ours/theirs` 남용 금지, 주변 계약·callsite·테스트 대조, conflict-free semantic conflict 확인 기준을 추가한다.
  - 검증 관점: rebase/squash/force 금지와 기존 `origin/main` merge 예외 정책을 약화하지 않는다.
- **Stage 3 — PR/head 갱신 표면과 계약 테스트 보강**
  - PR command guide와 PR template 또는 문서 계약 테스트에 conflict resolution 요약, 검증 근거, 새 head 재승인 기준을 반영한다.
  - 검증 관점: 충돌 해결이 있었다면 무엇을 보존·변경했고 어떤 targeted 검증을 했는지 남기도록 확인한다.
- **Stage 4 — 통합 검증과 최종 보고**
  - 문서 링크·경로, 관련 문서 계약 테스트, `pnpm lint`, `git diff --check`를 확인하고 최종 보고서를 작성한다.
  - 검증 관점: Issue #150와 작업지시자 피드백의 핵심인 "merge conflict를 대충 하지 말 것"이 절차에 반영됐는지 대조한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - Issue #150, 사용자 피드백, Issue #134, PR #135, PR #147의 재발 방지 포인트를 수동 대조한다.
  - 변경 대상 문서 위치가 [`document_structure_guide.md`](../manual/document_structure_guide.md)의 공식 문서/`mydocs/` 경계에 맞는지 확인한다.
- Stage 2
  - `node --env-file-if-exists=.env --test tests/hyper-waterfall/merge-conflict-docs.test.ts`
  - 문서 본문에서 `ours/theirs` 남용 금지, 양쪽 의도 확인, 주변 계약 확인, targeted 검증 기준이 존재하는지 확인한다.
- Stage 3
  - `node --env-file-if-exists=.env --test tests/hyper-waterfall/merge-conflict-docs.test.ts`
  - PR template 또는 PR command guide가 conflict resolution summary와 새 head 재승인을 요구하는지 확인한다.
- Stage 4
  - `pnpm lint`
  - `git diff --check`
  - `git status --short`

### 통합 검증

- Git merge conflict를 의미적으로 해결하는 절차가 명시되어 있다.
- `ours`, `theirs`, conflict marker 삭제, formatter 실행만으로 해결을 끝내지 않는 금지 기준이 명시되어 있다.
- 충돌 해결 전 양쪽 변경의 의도, 관련 이슈/단계 문서, 주변 코드·문서·테스트를 확인하는 절차가 명시되어 있다.
- conflict-free merge에도 의미 충돌이 있을 수 있음을 확인하는 기준이 명시되어 있다.
- 충돌 파일 밖 callsite, import/export, 문서 링크, workflow 순서, 테스트 계약을 대조하는 기준이 명시되어 있다.
- `origin/main` merge 예외와 PR head 갱신 후 새 head 재승인 기준이 유지되어 있다.
- PR template 또는 테스트가 conflict resolution 절차를 참조한다.
- Task #134 / PR #135 / PR #147은 migration 전용 문제가 아니라 후속 의미 확인 누락 사례로 일반화되어 반영되어 있다.
- 문서 링크와 상대 경로가 실제 파일 위치와 맞다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

Next.js HTTP 서버 검증이 필요해지면 Task #150 기준 port는 `10000 + 150 = 10150`이며, `pnpm dev -p 10150` 또는 `pnpm start -p 10150`만 사용한다. 이번 계획의 기본 검증은 문서·템플릿·계약 테스트 중심이므로 서버 기동은 예상하지 않는다.

## 리스크

- **절차 추상화 과다**: "의미적으로 해결"이라는 문구만 추가하면 실행력이 없다. conflict inventory, 양쪽 의도 확인, 주변 계약 확인, targeted 검증처럼 관찰 가능한 행동으로 쪼갠다.
- **기존 merge 정책 약화**: conflict resolution 기준을 추가하면서 rebase/squash/force 금지나 `origin/main` merge 예외 조건을 흐리면 안 된다. 기존 정책은 유지하고 충돌 해결 품질 기준만 보강한다.
- **문서 중복**: 여러 manual에 같은 기준을 복제하면 drift가 난다. `git_workflow_guide.md`를 원칙의 진실 원천으로 두고 다른 문서는 사용 시점 링크와 체크포인트만 둔다.
- **사건 기록 과다**: manual에 특정 PR 실패 세부를 누적하면 장기 절차 문서가 오염된다. 사건은 재발 방지 기준으로 일반화하고 구체 사례는 Issue/PR 링크로만 참조한다.

## 승인 요청 사항

- 위 범위, 문서 위치 판단, 4단계 잠정 단계로 진행하는 것을 승인해 달라.
- 승인되면 `mydocs/plans/task_150_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
