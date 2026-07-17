# Task #56 Stage 3 완료 보고서

GitHub Issue: [#56](https://github.com/kdm1jkm/ttscore/issues/56)
구현계획서: [`task_56_impl.md`](../plans/task_56_impl.md)
Stage: 3

## 단계 목적

최종 PR의 최초 rebase, 게시, 재충돌 반복 rebase, merge commit, merge 후 cleanup 흐름을 전체 Skill·매뉴얼·진입점에서 교차 검증했다. 검증에서 발견된 과거 rebase merge 전제와 확장된 PR 명령 가이드의 진입점 불일치만 최소 보정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | merge commit을 전제로 로컬 작업 브랜치를 `git branch -d`로 안전 삭제하고, 거부 시 `-D`로 우회하지 않도록 수정 |
| `mydocs/manual/pr_process_guide.md` | PR 명령 가이드의 범위를 게시 전 rebase, 게시, 재충돌 head 갱신, merge commit까지 안내하도록 진입점 보정 |
| `mydocs/working/task_56_stage3.md` | 교차 검증, Skill 구조 검증, 잔여 위험과 최종 절차 인계 기록 |

## 본문 변경 정도 / 본문 무손실 여부

- `pr-merge-cleanup/SKILL.md`: 4줄 추가, 3줄 수정·삭제
- `pr_process_guide.md`: 4줄 추가, 4줄 수정·삭제

`pr-merge-cleanup`의 MERGED 사전 확인, 이슈 close, 최신 `main` 복귀, 원격 게시 브랜치 정리, 작업 폴더·worktree 보존과 오늘할일 확인 절차는 유지했다. merge 실행은 `task-final-report`, merge 후 정리는 `pr-merge-cleanup`이라는 책임 경계도 유지했다.

`README.md`에는 핵심 Skill 상세 표나 PR 운영 절차가 없으므로 새 요약을 추가하지 않았다. `AGENTS.md`는 상세 Git 절차를 필수 매뉴얼과 Skill에 위임하고 기존 핵심 승인·cleanup 원칙이 새 흐름과 일치하므로 수정하지 않았다.

## 검증 결과

실행 명령:

```powershell
rg -n -- 'task-final-report|pr-merge-cleanup|git rebase origin/main|force-with-lease|gh pr merge.*--merge|self-merge|squash merge|rebase merge' README.md AGENTS.md mydocs/skills mydocs/manual
rg -n -- 'git push origin local/task.*publish/task|gh pr create|gh pr merge' mydocs/skills/task-final-report/SKILL.md mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
rg -n -- 'git branch -d|git branch -D|merge commit|MERGED|이슈 close|worktree' mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
git status --short
```

Skill 구조 검증 시도:

```powershell
python quick_validate.py mydocs/skills/task-final-report
python quick_validate.py mydocs/skills/pr-merge-cleanup
```

결과:

- OK — fetch → 최초 rebase → 전체 재검증 → 최초 push → PR 생성 → merge 승인 → 필요 시 재-rebase·`--force-with-lease`·승인 재확인 반복 → merge commit → cleanup 흐름이 Skill과 관련 매뉴얼에서 일치한다.
- OK — merge 실행과 `MERGED`·merge commit 확인은 `task-final-report`, 이슈 close·`main` 복귀·브랜치 정리는 `pr-merge-cleanup`이 담당한다.
- OK — `pr-merge-cleanup`은 merge commit이 최신 `main`에 포함된 것을 전제로 `git branch -d`를 사용하고, 삭제 거부 시 `-D`로 우회하지 않는다.
- OK — README에는 Skill 상세 표가 없고 AGENTS는 상세 절차를 중복하지 않아 두 파일 모두 변경 불필요로 판단했다.
- OK — `pr_process_guide.md`가 확장된 `pr_command_guide.md`의 게시·갱신·merge 범위를 정확히 안내한다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 제한 — `skill-creator`의 `quick_validate.py`는 시스템 PATH에 Python이 없었고, 번들 Python으로 재시도했을 때 `PyYAML` 미설치로 실행되지 않았다. 새 의존성을 설치하지 않고 동일 스크립트의 검사 항목을 PowerShell로 재현했으며, 두 Skill 모두 frontmatter 구분자, `name`·`description` 전용 키, hyphen-case 이름, 이름 길이 64자 이하, 설명 길이 1024자 이하, 금지 각괄호 없음 조건을 통과했다.

## 잔여 위험

- 실제 GitHub 상태 전이와 merge commit 생성은 이 task의 최종 PR 게시에서 갱신된 `task-final-report`를 적용해 확인해야 한다.
- 실제 cleanup의 `git branch -d` 성공 여부는 merge 후 최신 `main`과 보존 worktree 상태에 따라 결정된다. 안전 삭제가 거부되면 강제 삭제하지 않고 브랜치 보존 사유를 보고한다.
- `quick_validate.py` 자동 실행은 `PyYAML`이 제공되는 환경에서 재확인할 수 있으나, 이번 변경의 frontmatter는 스크립트와 동일한 규칙으로 수동 검증했다.

## 다음 단계 영향

- Stage 3가 마지막 구현 단계다. 승인 후 `task-final-report`를 사용해 통합 검증, 최종 보고서, 오늘할일 완료, 최종 커밋, 최신 `origin/main` rebase, PR 게시를 진행한다.
- PR 게시 뒤 다른 PR이 먼저 merge되어 충돌하면 이 task 자체에서도 재-rebase·전체 재검증·`--force-with-lease` head 갱신·merge 승인 재확인 루프를 적용한다.
- 승인된 최신 PR head가 merge 가능하고 검증을 통과하면 merge commit 방식으로 병합하고, 완료 확인 뒤 별도 승인으로 `pr-merge-cleanup`을 수행한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 `task-final-report`로 최종 보고서와 PR 게시 절차를 진행한다.
