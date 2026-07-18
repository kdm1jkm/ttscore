# Task #101 Stage 1 — task/release PR squash 계약과 명령 갱신

GitHub Issue: [#101](https://github.com/kdm1jkm/ttscore/issues/101)
구현계획서: [`task_101_impl.md`](../plans/task_101_impl.md)
Stage: 1

## 단계 목적

task PR과 release PR을 merge commit 방식에서 squash merge 방식으로 전환하고, 승인된 head 고정·squash subject·body 작성 계약을 운영 매뉴얼에 반영한다. 단계별 세부 흔적은 연결 PR, Issue, 작업 문서에서 보존하고 `main`에는 task 단위 squash 결과 commit을 남기는 원칙을 고정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/git_workflow_guide.md` | workflow와 merge 전략을 squash 방식으로 변경하고 task/release subject·body 및 실행 명령 추가 |
| `mydocs/manual/task_workflow_guide.md` | task 절차의 squash 명령, subject/body 규칙, 결과 commit 확인으로 갱신 |
| `mydocs/manual/pr_command_guide.md` | `--squash`, `--match-head-commit`, `--subject`, `--body-file` 명령과 body 템플릿 추가 |
| `mydocs/manual/release_update_protocol.md` | release PR squash 명령과 `chore(release)` subject 규칙 추가 |

## 본문 변경 정도 / 본문 무손실 여부

제품 소스와 기존 작업 기록은 수정하지 않았다. 네 운영 매뉴얼에서 merge 전략·명령·금지 조건에 해당하는 문장만 갱신하고, 기존 브랜치 흐름·rebase·문서 링크·release 준비 절차는 유지했다. 단계 커밋과 PR·Issue·작업 문서에 세부 흔적을 보존한다는 추적 원칙을 새 squash 규칙에 명시했다.

## 검증 결과

실행 명령:

```bash
gh pr merge --help | Select-String -Pattern '--body-file|--match-head-commit|--squash|--subject'
rg -n -i "squash|merge commit|gh pr merge|merge 전략|subject|body-file|match-head-commit" mydocs/manual/git_workflow_guide.md mydocs/manual/task_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/release_update_protocol.md
git diff --check
```

결과:

- OK — 설치된 GitHub CLI가 `--body-file`, `--match-head-commit`, `--squash`, `--subject` 옵션을 지원한다.
- OK — 네 매뉴얼에 task/release squash 명령, subject/body 형식, 승인 head 고정, `MERGED`와 squash 결과 `mergeCommit` 확인이 반영됐다.
- OK — `git diff --check`가 경고 없이 통과했다.
- SKIP — 제품 소스와 런타임을 변경하지 않는 문서 task이므로 Next.js 서버 검증은 실행하지 않았다.

## 잔여 위험

- `gh pr merge --help`는 `--subject`를 일반 merge commit subject로 표시하지만, `--squash`와 함께 사용하면 squash 결과 commit subject를 지정하는 명령 계약으로 사용한다.
- squash 결과 commit은 source branch 커밋의 조상이 아닐 수 있으므로 local branch 삭제 세부 절차는 Stage 2에서 `pr-merge-cleanup`과 함께 정리해야 한다.

## 다음 단계 영향

- Stage 2는 이 Stage에서 확정한 `type(#task): {압축된 task 제목} (PR #{pr})`, `chore(release): {version} 릴리즈 (PR #{pr})`, `요약 / 주요 변경 / 검증 / 추적` body 구조를 `task-final-report`와 `pr-merge-cleanup`에 동일하게 반영한다.
- Stage 2 시작 전 승인된 최신 source head 확인과 단계 보고서 검토가 필요하다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 최종 보고·cleanup SKILL 갱신으로 진행한다.
