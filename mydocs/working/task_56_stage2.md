# Task #56 Stage 2 완료 보고서

GitHub Issue: [#56](https://github.com/kdm1jkm/ttscore/issues/56)
구현계획서: [`task_56_impl.md`](../plans/task_56_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 `task-final-report` 상태 전이를 task 진행, Git 브랜치·merge 전략, PR 명령 가이드에 동기화했다. 최초 PR 게시 전 rebase와 PR 생성 후 재충돌 rebase를 구분하고, 게시된 PR head에는 `--force-with-lease`만 사용하며 새 head 기준 merge 승인을 다시 확인하도록 세 매뉴얼을 일치시켰다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/task_workflow_guide.md` | 최종 커밋부터 최초 rebase·재검증·PR 생성·승인·재충돌 루프·merge commit·cleanup까지 task 순서 갱신 |
| `mydocs/manual/git_workflow_guide.md` | 워크플로우 다이어그램, 브랜치 원칙, 메인테이너 명령 예시, 최종 rebase 예외와 재충돌 FAQ 동기화 |
| `mydocs/manual/pr_command_guide.md` | 게시 전 rebase, 최초 push, 게시 후 `--force-with-lease` 갱신, merge commit 명령과 금지 조건 추가 |
| `mydocs/working/task_56_stage2.md` | Stage 2 변경·검증·잔여 위험과 Stage 3 인계 내용 기록 |

## 본문 변경 정도 / 본문 무손실 여부

- `git_workflow_guide.md`: 45줄 추가, 16줄 수정·삭제
- `pr_command_guide.md`: 49줄 추가, 3줄 수정·삭제
- `task_workflow_guide.md`: 9줄 추가, 7줄 수정·삭제

기존 브랜치명, 로컬 `local/taskN` 원격 push 금지, PR 본문 SHA 고정 링크, `--body-file` 우선, 외부 기여자와 release PR의 별도 흐름은 유지했다. 내부 task PR의 최종 게시·merge 구간만 확장했으며, merge 이후 이슈·브랜치 정리는 기존 `pr-merge-cleanup` 참조를 유지했다.

## 검증 결과

실행 명령:

```powershell
rg -n -- 'fetch|rebase origin/main|rebase --continue|publish/task|force-with-lease|gh pr create|mergeable|mergeStateStatus|gh pr merge|--merge|--force|squash|pr-merge-cleanup' mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
git diff --check
```

결과:

- OK — 세 매뉴얼 모두 최초 게시 전 `fetch → rebase origin/main → 충돌 해결 → 통합 재검증 → 일반 push → PR 생성` 순서를 포함한다.
- OK — PR 생성 후 다른 PR merge로 재충돌하면 재-rebase·전체 검증·`--force-with-lease` head 갱신·merge 승인 재확인을 반복하도록 일치한다.
- OK — 최초 push에는 일반 push를, 게시 후 재-rebase에는 `--force-with-lease`만 사용하도록 구분했다.
- OK — 메인테이너 예시는 `{PR번호}`를 명시해 로컬 브랜치명과 원격 PR head명이 다른 경우에도 대상 PR을 정확히 조회한다.
- OK — task PR은 승인된 최신 head와 검증 상태를 확인한 뒤 `gh pr merge {PR번호} --merge`로 병합하고 `MERGED`·merge commit을 확인한다.
- OK — 일반 `--force`, 승인 SHA와 다른 head의 merge, squash merge, rebase merge를 금지한다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- GitHub의 `mergeable`, `mergeStateStatus`, checks 값은 계산 중 상태일 수 있다. 세 문서는 상태를 확정할 수 없거나 검증이 대기 중이면 merge하지 않는 Stage 1 Skill의 기준을 전제로 한다.
- 실제 `--force-with-lease`와 merge 상태 전이는 이 task의 최종 PR 게시에서 적용해 확인해야 한다.
- release PR과 외부 기여자 PR은 이번 변경 범위가 아니므로 기존 흐름을 유지했다. Stage 3에서 내부 task 지침과 섞이지 않았는지 교차 검토한다.

## 다음 단계 영향

- Stage 3는 `README.md`, `AGENTS.md`, `pr_process_guide.md`, `pr-merge-cleanup`과 전체 Skill·매뉴얼을 검색해 호출 시점과 merge 전후 책임이 상충하지 않는지 확인한다.
- README에 핵심 Skill 표가 실제로 없는지 재확인하고, 불필요한 새 요약은 추가하지 않는다.
- 인접 문서에 명백한 불일치가 발견될 때만 승인된 범위에서 최소 보정하며, 범위 밖 정책 변경은 구현계획 갱신 승인을 요청한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 인접 절차 교차 검증과 최종 흐름 확정으로 진행한다.
