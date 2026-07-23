# PR 생성 명령과 링크 가이드

## 목적

이 문서는 내부 task PR을 생성할 때 사용하는 게시 전 상태·검증 확인, `publish/task{번호}` push, `gh pr create`, 실제 충돌 시 PR head 갱신, merge commit 명령과 PR 본문 문서 링크 규칙을 정의한다.

내부 task PR 본문 구조는 [`internal_pr_guide.md`](internal_pr_guide.md)를 따른다.

## PR 생성 명령

기본 PR 생성은 `git fetch origin` 후 clean working tree와 통합 검증을 확인한 뒤 `publish/task{번호}`를 원격에 최초 push하고 실행한다. 단순히 `origin/main`이 전진했다는 이유만으로 게시 전 merge하지 않는다.

`origin/main` merge는 작업지시자의 명시 요청이 있거나 진행이 불가능한 경우에만 작업 브랜치에 최신 기준을 통합하는 예외 절차다. 이후 승인된 PR head를 `gh pr merge --merge --match-head-commit`으로 `main`에 반영하는 최종 merge commit과 구분하며, `git rebase origin/main` 또는 `git pull --rebase`로 대체하지 않는다.

```bash
git checkout local/task24
git fetch origin
git status --short
# 구현계획서의 통합 검증 명령 재실행
git status --short
git push origin local/task24:publish/task24
gh pr create \
  --base main \
  --head publish/task24 \
  --title "Task #24: PR 템플릿과 PR 생성 규격 표준화" \
  --template .github/pull_request_template.md
```

`--template`은 PR 본문 작성의 출발점으로만 사용한다.

최종 보고서와 단계 보고서를 바탕으로 PR 본문을 완성한 경우에는 `--body-file`을 우선 사용한다.

```bash
gh pr create \
  --base main \
  --head publish/task24 \
  --title "Task #24: PR 템플릿과 PR 생성 규격 표준화" \
  --body-file /tmp/task24-pr-body.md
gh pr view {PR번호} --json number,url,headRefOid,closingIssuesReferences
```

`/tmp/task24-pr-body.md`에는 대상 Issue 자동 종료 연결을 포함한다.

```md
## 추적

- 대상 Issue 자동 종료: Closes #24
```

운영 기준은 다음과 같다.

- 템플릿에서 본문을 시작할 때: `--template .github/pull_request_template.md`
- 최종 보고서 기반으로 본문을 확정했을 때: `--body-file <작성한 PR 본문 파일>` 우선
- 대상 task Issue는 본문에 `Closes #N`으로 한 건만 연결하고, PR 생성 직후 `closingIssuesReferences`에 해당 Issue가 포함되는지 확인한다.
- `closingIssuesReferences`에 대상 Issue가 없으면 PR URL을 merge 승인 요청에 사용하지 않고 본문을 수정해 연결을 다시 검증한다.
- `관련 이슈`에는 자동 종료 키워드를 사용하지 않는다. 선행·후속·Epic·upstream·참고 Issue만 적는다.
- `--fill`은 커밋 메시지만으로 본문을 만들기 때문에 이 저장소의 기본 방식으로 쓰지 않는다.
- `--body`에 긴 본문을 직접 넣는 방식은 재사용과 검토가 어렵기 때문에 피한다.

## PR 생성 후 실제 충돌과 head 갱신

작업지시자가 명시 요청했거나 PR 상태가 실제 충돌을 나타내거나 `gh pr merge`가 실제 충돌로 거부된 경우에만 최신 `origin/main`을 작업 브랜치에 merge한다. 단순히 `origin/main`이 전진했다는 사실만으로 게시된 PR head를 갱신하지 않는다. 충돌이 발생하면 [`git_workflow_guide.md`](git_workflow_guide.md)의 Semantic conflict resolution 기준에 따라 conflict inventory, resolution summary, targeted 검증을 남긴 뒤 head를 갱신한다.

```bash
git fetch origin
gh pr view {PR번호} --json state,headRefOid,mergeable,mergeStateStatus,statusCheckRollup
git merge origin/main
# 충돌 시 git_workflow_guide.md의 Semantic conflict resolution 기준 적용:
# conflict inventory 작성 → 양쪽 의도·주변 계약 확인 → targeted 검증 → git add → git merge --continue
git status --short
git push origin local/task24:publish/task24
gh pr view {PR번호} --json state,headRefOid,mergeable,mergeStateStatus,statusCheckRollup
```

운영 기준은 다음과 같다.

- 미해결 충돌, merge 미완료, semantic conflict 미판정, targeted 검증 실패, 통합 검증 실패, dirty working tree 상태에서는 기존 PR head를 갱신하지 않는다.
- `origin/main` merge 후 생성된 head는 일반 push로만 갱신한다.
- push가 거부되면 다시 fetch해 원격 상태를 확인하고 force 옵션으로 다른 변경을 덮어쓰지 않는다.
- 새 `headRefOid`, conflict inventory, resolution summary, targeted 검증 결과, 통합 검증 결과를 작업지시자에게 보고하고 merge 승인을 다시 확인한다.
- 충돌이 재발하면 `origin/main` merge·semantic conflict resolution·전체 검증·head 갱신·승인 재확인을 반복한다.

## merge commit 명령

작업지시자가 현재 `headRefOid`의 merge를 명시 승인하고 PR이 merge 가능하며 필수 검증을 통과한 경우에만 merge commit 방식으로 병합한다. 승인된 head SHA는 `--match-head-commit`으로 고정한다.

```bash
gh pr view {PR번호} --json state,headRefOid,mergeable,mergeStateStatus,statusCheckRollup
gh pr merge {PR번호} \
  --merge \
  --match-head-commit {승인된 head SHA} \
  --subject "Task #{task번호}: {task 제목} (PR #{PR번호})" \
  --body-file /tmp/task{task번호}-merge-body.md
gh pr view {PR번호} --json state,mergedAt,mergeCommit,closingIssuesReferences,url
gh issue view {N} --json state
```

- task PR subject는 `Task #{task번호}: {task 제목} (PR #{PR번호})` 형식을 사용한다.
- release PR subject는 `Release: {version} (PR #{PR번호})` 형식을 사용한다.
- merge commit body는 다음 구조를 기본으로 하며, 실제 실행한 검증만 기록한다.

  ```md
  ## 요약
  {왜, 무엇을 변경했는지}

  ## 주요 변경
  - {핵심 변경 1}
  - {핵심 변경 2}

  ## 검증
  - {명령}: {결과}

  ## 추적
  - Task: #{task번호}
  - PR: #{PR번호}
  - {계획서·보고서 링크}
  ```

- `--squash`와 `--rebase` merge 옵션은 사용하지 않는다.
- merge 명령이 실제 충돌로 거부되면 강행하지 않고 `origin/main` merge 절차로 돌아간다. 충돌이 아닌 상태 변화라면 PR 상태를 다시 확인한다.
- `MERGED` 상태, merge commit 결과 `mergeCommit`, `closingIssuesReferences`, 대상 Issue `CLOSED` 상태를 확인한 뒤 task 완료 결과를 보고한다. 대상 Issue가 자동 종료되지 않으면 수동으로 닫지 않고 원인과 후속 조치를 보고한다.

## PR 본문 문서 링크 규칙

PR 본문에서 계획서, 단계 보고서, 최종 보고서, troubleshooting 문서를 링크할 때는 merge 후에도 열리는 commit SHA 고정 GitHub blob URL을 우선 사용한다.

PR 생성 직전 `git rev-parse HEAD`로 얻은 PR head commit SHA를 기준으로 다음 형식을 사용한다.

```text
https://github.com/kdm1jkm/ttscore/blob/{sha}/mydocs/...
```

이렇게 하면 `publish/task{번호}` 브랜치 삭제 후에도 링크가 유지된다.

## 작업 문서 링크 형식

변경 내역의 작업 문서 항목은 raw URL이 아니라 `[파일명](URL)` 형식으로 작성한다. 예시는 다음과 같다.

```md
- 수행 계획서: [task_61.md](https://github.com/kdm1jkm/ttscore/blob/{sha}/mydocs/plans/task_61.md)
- 구현 계획서: [task_61_impl.md](https://github.com/kdm1jkm/ttscore/blob/{sha}/mydocs/plans/task_61_impl.md)
- 최종 보고서: [task_61_report.md](https://github.com/kdm1jkm/ttscore/blob/{sha}/mydocs/report/task_61_report.md)
```

Stage별 요약에서는 Stage 제목을 단계 보고서로 링크하고, 옆의 짧은 commit SHA를 commit URL로 링크한다. 예시는 다음과 같다.

```md
- **[Stage 1](https://github.com/kdm1jkm/ttscore/blob/{sha}/mydocs/working/task_61_stage1.md)** ([abc1234](https://github.com/kdm1jkm/ttscore/commit/{stage1_sha})): {Stage 1 한 줄 요약}
```

## 금지

- PR 본문 상대 링크 사용
- `blob/publish/task{번호}/...` 링크 사용
- URL만 그대로 노출하는 문서 링크 사용
- `--fill`을 기본 PR 본문 작성 방식으로 사용
- PR 생성 후 `origin/main` merge가 끝나지 않은 head를 push
- 작업지시자가 승인한 SHA와 현재 PR head가 다른 상태에서 merge
- `--squash` 또는 `--rebase` merge 방식 사용

위 방식은 merge commit 정책과 승인된 head 고정 절차를 우회하므로 사용하지 않는다. 단계별 상세 흔적은 연결 PR, Issue, 작업 문서와 각 task branch에서 확인한다.
