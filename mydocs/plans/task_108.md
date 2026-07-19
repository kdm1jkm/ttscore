# 수행계획서 — Task #108 Squash merge 전환에 맞춰 최초 게시 전 필수 rebase 조건 제거

GitHub Issue: [#108](https://github.com/kdm1jkm/ttscore/issues/108)

## 목적

하이퍼-워터폴의 task PR이 squash merge를 표준으로 사용하는 현재 정책에 맞춰, 최초 PR 게시 전에 작업 브랜치를 반드시 `origin/main`에 rebase해야 한다는 조건을 제거한다. 대신 Stage 1 착수 직전에 최신 `origin/main`을 기준으로 작업 브랜치를 한 번 rebase해 기준점을 고정하고, 이후 PR 게시 시점에는 clean working tree와 통합 검증을 확인한다. PR 게시 직전 tree dry-run 또는 PR merge 시도에서 실제 충돌이 확인된 경우에만 조건부 rebase를 수행하도록 책임 경계를 정리한다.

변경된 게시 규칙은 `task-final-report`와 관련 운영 매뉴얼에 일관되게 반영한다. squash merge 후 cleanup에 필요한 `mergeCommit`, 승인된 `headRefOid`, `main` 또는 detached fallback 검증과 worktree 보존 규칙은 유지한다.

## 배경

현재 task PR은 `--squash`로 병합되지만, 최초 게시 전에는 최신 `origin/main`으로 rebase하고 재검증해야 한다는 규칙이 `task-final-report`와 여러 매뉴얼에 남아 있다. squash merge는 source branch의 커밋 조상 관계를 `main`에 그대로 보존하지 않으므로, 단순히 최초 게시 시점이라는 이유로 rebase를 강제할 필요가 낮다. 불필요한 rebase는 충돌과 승인된 작업 이력 재작성 가능성을 키울 수 있다.

반면 PR 게시 직전 tree dry-run 또는 PR merge 시도에서 실제 충돌이 확인되면 rebase, 충돌 해결, 전체 재검증, 새 head 승인 재확인이 필요하다. 따라서 필수 조건을 전부 제거하는 것이 아니라 Stage 1 착수 직전의 1회 기준점 rebase는 유지하고, 최초 게시 전의 별도 무조건적 rebase만 제거한다.

## 범위

### 포함

- `mydocs/skills/task-final-report/SKILL.md`의 최초 게시 전 무조건적 rebase 절차와 검증 항목을 조건부 게시 준비 절차로 변경
- `mydocs/manual/task_workflow_guide.md`의 최종 PR 준비 순서에서 최초 게시 전 필수 rebase 표현을 제거하고 조건부 rebase 기준을 유지
- `mydocs/manual/git_workflow_guide.md`의 다이어그램, 브랜치 원칙, 명령 예시와 FAQ 동기화
- `mydocs/manual/pr_command_guide.md`의 최초 PR 게시 안내를 clean 상태·검증 중심으로 변경하고 게시 후 충돌 rebase 절차 유지
- `mydocs/manual/pr_process_guide.md`의 관련 entrypoint와 링크 설명 동기화
- Stage 1 착수 직전 최신 `origin/main` 기준 1회 rebase와 재검증을 이번 task의 실행 전제와 기록으로 반영
- 활성 Skill·매뉴얼에서 최초 게시 전 필수 rebase를 강제하는 잔여 참조 검색 및 문서 정합성 검증
- PR 게시 직전 tree merge dry-run과 실제 충돌 시 rebase하는 조건을 관련 Skill·매뉴얼에 반영

### 제외

- `mydocs/skills/task-register/SKILL.md` 자체의 절차 변경
- 이미 squash merge 기준으로 동작하는 `mydocs/skills/pr-merge-cleanup/SKILL.md`의 cleanup 안전 조건 변경
- squash merge, 승인된 `headRefOid` 확인, PR 충돌 시 조건부 rebase의 폐기
- 제품 소스, 테스트 코드, Next.js 런타임 동작 변경
- Hyper-Waterfall 공식 release/lifecycle 버전 변경

## 설계 방향

- 최초 PR 게시의 기본 경로는 `clean working tree → 통합 검증 → publish/task 브랜치 push → Open PR`로 정리한다.
- Stage 1 착수 직전에는 `git fetch origin`과 `git rebase origin/main`을 한 번 수행해 작업 기준점을 고정한다. 이 1회 rebase는 이번 task의 Stage 진입 준비이며, 최초 PR 게시 전 무조건적 rebase 정책을 되살리는 것이 아니다.
- PR 게시 직전 `git fetch origin` 후 `git merge-tree --trivial-merge "$(git merge-base origin/main HEAD)" origin/main HEAD`로 실제 merge 없이 tree 충돌을 확인한다. 충돌이 없으면 rebase하지 않고 게시하며, 충돌이 감지되거나 PR merge 시도 중 충돌이 발생할 때만 `origin/main` rebase와 충돌 해결·전체 재검증·`--force-with-lease`·새 head 승인 재확인을 함께 적용한다.
- 단순히 `origin/main`이 전진했거나 dry-run이 깨끗하다는 이유만으로 rebase하지 않는다. dry-run은 충돌 여부만 확인하므로 GitHub mergeability와 필수 검증 상태도 별도로 확인한다.
- squash merge 직전의 승인 head 고정과 merge 후 cleanup의 squash 결과 검증은 변경하지 않는다.
- 현재 저장소의 `mydocs/`는 Hyper-Waterfall 운영 절차와 내부 task 산출물 위치이므로, 이번 정책 변경은 제품 공식 문서 루트가 아닌 `mydocs/skills/`와 `mydocs/manual/`에 둔다.
- 이번 task는 문서 변경만 포함하므로 Next.js 서버 검증은 필요하지 않다. 서버 검증이 추가로 필요해질 경우 Issue 번호 기준 포트 `10000 + 108 = 10108`을 사용한다.

## 문서 위치 판단

이번 task는 사용자·기여자용 제품 문서를 수정하지 않고, 에이전트와 내부 작업자가 반복 적용하는 Hyper-Waterfall 운영 규칙을 수정한다. 따라서 공식 문서 루트가 아닌 `mydocs/skills/`와 `mydocs/manual/`을 선택한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/skills/task-final-report/SKILL.md` | 운영 Skill | 에이전트·내부 작업자 | `mydocs/skills/` | `docs/` | 최종 보고와 PR 게시를 실행하는 Skill의 진실 원천이다. |
| `mydocs/manual/{관련 매뉴얼}` | 운영 매뉴얼 | 에이전트·내부 작업자 | `mydocs/manual/` | `docs/` | 반복 적용되는 브랜치·PR 운영 기준이며 제품 공식 문서가 아니다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_108.md`

수정:

- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/pr_process_guide.md`

이번 task 산출물:

- `mydocs/plans/task_108.md`
- `mydocs/plans/task_108_impl.md`
- `mydocs/working/task_108_stage{N}.md`
- `mydocs/report/task_108_report.md`

`mydocs/orders/`와 오늘할일 파일은 Task #106에서 제거되어 이번 task에서도 생성하지 않는다.

## 잠정 단계

- **Stage 1 — 현재 PR 게시·rebase 규칙과 정합성 기준 확정**
  - `task-final-report`와 관련 매뉴얼의 최초 게시 전 필수 rebase, 조건부 rebase, squash merge, cleanup 참조를 분류한다.
  - 최초 게시 기본 경로와 PR 충돌 시 예외 경로의 수용 기준을 고정한다.

- **Stage 2 — Skill·매뉴얼 정책 동기화**
  - `task-final-report`의 절차·검증·금지 사항을 수정한다.
  - `task_workflow_guide`, `git_workflow_guide`, `pr_command_guide`, `pr_process_guide`의 동일 규칙을 함께 갱신한다.

- **Stage 3 — 통합 문서 검증과 잔여 참조 정리**
  - 필수 rebase 잔여 참조가 없는지, 조건부 rebase와 squash cleanup 안전 조건이 보존되는지 검증한다.
  - 링크·diff 형식·변경 범위를 확인하고 단계 보고 및 최종 보고 준비 기준을 확정한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -i "rebase|squash|cleanup|최초 게시|최신 origin/main" mydocs/skills/task-final-report/SKILL.md mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/pr_process_guide.md`
  - Stage 1 착수 직전 `git fetch origin` → `git rebase origin/main` 1회 실행 결과와 재검증 상태를 기록한다.
  - PR 게시 preflight의 `git fetch origin` → `git merge-tree --trivial-merge "$(git merge-base origin/main HEAD)" origin/main HEAD`와 충돌 시 rebase 조건을 확인한다.
  - 최초 게시 기본 경로와 충돌 시 예외 경로의 문서 책임을 수동 비교한다.

- Stage 2
  - 변경된 각 문서에서 `publish/task{N}`, `--squash`, `--match-head-commit`, `--force-with-lease`, `pr-merge-cleanup` 참조를 확인한다.
  - 최초 게시 전 무조건적 rebase를 나타내는 문구와 명령이 의도대로 제거 또는 조건부 표현으로 바뀌었는지 확인한다.

- Stage 3
  - `git diff --check`
  - `rg -n -i "최초 게시 전.*rebase|rebase.*최초 게시 전|rebase와 재검증을 마친" mydocs/skills mydocs/manual`
  - `rg -n -i "충돌|저장소 정책|조건부|mergeCommit|headRefOid|--squash|--match-head-commit|--force-with-lease" mydocs/skills/task-final-report/SKILL.md mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual`
  - 관련 문서 링크와 절차 순서를 수동 검토한다.

### 통합 검증

- 최초 PR 게시 전에 rebase를 반드시 완료해야 한다는 활성 규칙이 없다.
- Stage 1 착수 직전에 최신 `origin/main`으로 1회 rebase하고 그 결과를 기록한다.
- PR 게시 직전 tree merge dry-run이 clean이면 rebase하지 않고, dry-run 또는 PR merge 시도에서 충돌할 때의 rebase·재검증·head 승인 재확인 절차가 남아 있다.
- task PR의 squash merge와 cleanup 안전 조건이 유지된다.
- 변경 범위가 승인된 문서 파일로 제한된다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **최신 main과의 차이로 인한 PR 충돌**: 최초 게시 전 rebase를 강제하지 않으므로 PR 생성 후 충돌 가능성이 남는다. 게시 직전 tree dry-run 또는 PR merge 시도에서 실제 충돌을 확인한 경우에만 조건부 rebase와 전체 재검증을 수행하도록 절차에 명시한다.
- **Stage 기준점과 PR 게시 시점 혼동**: Stage 1 착수 전 1회 rebase는 작업 기준점을 고정하기 위한 실행 전제이며, 최초 PR 게시 전 무조건적 rebase와 다르다. 두 절차를 계획서와 단계 보고서에서 분리해 기록한다.
- **dry-run과 GitHub mergeability의 차이**: `git merge-tree --trivial-merge`는 tree 충돌을 사전 확인할 뿐 CI, branch protection, GitHub mergeability 전체를 판정하지 않는다. PR 상태와 필수 검증을 별도로 확인한다.
- **문서 간 규칙 불일치**: Skill과 매뉴얼 중 일부에 필수 rebase가 남으면 에이전트가 서로 다른 절차를 적용할 수 있다. Stage 3에서 활성 경로 전체 검색과 교차 검토를 수행한다.
- **squash cleanup 조건 약화**: 최초 게시 rebase 제거가 merge 후 cleanup 검증 완화로 오해될 수 있다. `pr-merge-cleanup`의 `MERGED`, `mergeCommit`, 승인 head SHA, main/detached 상태 검증을 제외 범위로 고정한다.

## 승인 요청 사항

- Issue #108의 승인된 범위대로 최초 PR 게시 전 무조건적 rebase 조건을 제거하는 것
- Stage 1 착수 직전 최신 `origin/main`으로 1회 rebase하고 재검증하는 실행 전제를 추가하는 것
- PR 게시 직전 tree merge dry-run과 실제 충돌 시에만 rebase하는 조건을 운영 규칙에 반영하는 것
- 게시 직전 tree dry-run 또는 PR merge 시도에서 실제 충돌이 발생한 경우의 조건부 rebase 절차는 유지하는 것
- `task-register`와 `pr-merge-cleanup`의 범위는 변경하지 않는 것
- Task #106에서 제거된 `mydocs/orders/`를 재생성하지 않는 것

승인되면 `task_108_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
