# Task #138 Stage 2 — 운영 매뉴얼 merge commit 정책 정합화

GitHub Issue: [#138](https://github.com/kdm1jkm/ttscore/issues/138)
구현계획서: [`task_138_impl.md`](../plans/task_138_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 바꾼 진입점과 Skill 기준을 활성 운영 매뉴얼에 동기화한다. 작업 브랜치의 `origin/main` merge를 예외 절차로 제한하고, `main` 대상 PR 병합을 squash가 아닌 merge commit 방식으로 정리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/plans/task_138_impl.md` | release PR도 `main` 대상 PR이므로 Stage 2 범위에 `release_update_protocol.md` 추가 |
| `mydocs/manual/task_workflow_guide.md` | task lifecycle의 게시 전 merge, 최종 병합, Skill 설명을 merge commit 정책으로 변경 |
| `mydocs/manual/git_workflow_guide.md` | 브랜치 흐름, 메인테이너 명령, FAQ, release PR 예시를 merge commit 기준으로 변경 |
| `mydocs/manual/pr_command_guide.md` | PR 생성·head 갱신·최종 merge 명령을 `--merge --match-head-commit` 기준으로 변경 |
| `mydocs/manual/pr_process_guide.md` | PR 처리 entrypoint의 squash body/merge 전략 설명을 merge commit 기준으로 변경 |
| `mydocs/manual/release_update_protocol.md` | release PR 병합 명령을 `--merge`와 merge body 기준으로 변경 |

## 본문 변경 정도 / 본문 무손실 여부

기존 문서 구조와 역할 분리는 유지했다. PR 본문 링크 규칙, Issue 자동 종료 확인, 승인 head SHA 확인, 검증 통과 전 merge 금지 원칙은 보존하고, squash 실행 경로와 최초 게시 전 필수 `origin/main` merge 문구만 새 정책에 맞게 교체했다.

## 검증 결과

실행 명령:

```bash
git grep -n -i -E "rebase|squash|merge origin/main|gh pr merge|--merge|--squash" -- mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/pr_process_guide.md mydocs/manual/release_update_protocol.md
git diff --check
```

결과:

- OK — `gh pr merge` 실행 예시는 `--merge --match-head-commit`으로 확인됐다.
- OK — 최초 게시 전 필수 `git merge origin/main`은 제거됐고, `git merge origin/main`은 작업지시자 요청 또는 실제 충돌/진행 불가능 경로에만 남았다.
- OK — `squash`, `--squash`, `rebase`는 금지·대조·검색 문맥으로만 남았다.
- OK — `git diff --check` 출력 없음.

## 잔여 위험

- Stage 3에서 활성 문서 전체를 다시 검색해 Stage 1~2의 정책이 서로 충돌하지 않는지 확인해야 한다.

## 다음 단계 영향

- Stage 3은 전체 활성 정책 검색, 최종 상태 검증, 최종 보고서를 수행한다.

## 승인 요청

- 작업지시자가 같은 스레드에서 PR 직전까지 진행을 승인했으므로 Stage 3으로 이어간다.
