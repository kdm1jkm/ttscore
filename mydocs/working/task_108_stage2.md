# 단계 보고서 — Task #108 PR 매뉴얼의 조건부 rebase 정책 동기화

GitHub Issue: [#108](https://github.com/kdm1jkm/ttscore/issues/108)
구현계획서: [`task_108_impl.md`](../plans/task_108_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 최초 PR 게시 및 실제 충돌 시 조건부 rebase 정책을 관련 운영 매뉴얼에 동기화한다. 최초 게시 전에는 clean working tree와 통합 검증만 확인하고, PR 상태가 충돌을 나타내거나 `gh pr merge`가 실제 충돌로 거부된 경우에만 rebase·재검증·head 갱신을 수행하도록 문서 간 책임 경계를 맞춘다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/task_workflow_guide.md` | 최종 PR 준비 순서를 clean·검증·게시 중심으로 조정하고 실제 충돌 시 조건부 rebase 경로를 명시 |
| `mydocs/manual/git_workflow_guide.md` | 브랜치 흐름, 메인테이너 명령 예시와 FAQ를 실제 충돌 시 rebase 기준으로 동기화 |
| `mydocs/manual/pr_command_guide.md` | 최초 게시 명령에서 rebase 필수 전제를 제거하고 실제 충돌 시 head 갱신 명령을 유지 |
| `mydocs/manual/pr_process_guide.md` | PR 명령 매뉴얼의 사용 시점을 게시 전 상태·검증 및 실제 충돌 대응으로 갱신 |
| `mydocs/working/task_108_stage2.md` | Stage 2 변경과 검증 결과 보고 |

## 본문 변경 정도 / 본문 무손실 여부

기존 매뉴얼의 브랜치 명명, squash merge, 승인 head SHA, `--force-with-lease`, cleanup 인계 규칙은 보존했다. 최초 게시 전에 최신 `origin/main`으로 rebase하던 설명과 명령만 clean 상태·통합 검증 확인으로 바꾸고, 실제 충돌 시 rebase 절차는 유지했다. 관련 흐름을 명확히 하기 위해 중복된 다이어그램 경로 한 줄만 제거했다.

## 검증 결과

실행 명령:

```bash
rg -n -i "최초 게시|게시 전|rebase|충돌|저장소 정책|조건부|--squash|--match-head-commit|force-with-lease|pr-merge-cleanup" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/pr_process_guide.md
git diff --check
```

결과:

- OK — 네 매뉴얼에서 최초 게시 경로는 clean·통합 검증·push로, rebase 경로는 PR 상태 또는 `gh pr merge`의 실제 충돌로 구분되며 squash·승인 head·강제 갱신·cleanup 관련 참조가 확인됐다.
- OK — `git diff --check`가 오류 없이 통과했다.

## 잔여 위험

- GitHub의 PR `mergeable` 상태와 실제 `gh pr merge` 결과는 외부 상태이므로 최종 보고 단계에서 현재 PR 상태를 다시 확인해야 한다.

## 다음 단계 영향

- Stage 3에서 `mydocs/skills`와 `mydocs/manual`의 활성 규칙을 교차 검색해 최초 게시 전 필수 rebase 잔여 문구와 조건부 rebase·squash cleanup 참조의 정합성을 확인한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 전체 활성 규칙 통합 검증으로 진행한다.
