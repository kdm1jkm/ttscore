# Stage 2 보고서 — merge 후 cleanup의 수동 close 제거

GitHub Issue: [#105](https://github.com/kdm1jkm/ttscore/issues/105)
구현계획서: [`task_105_impl.md`](../plans/task_105_impl.md)
Stage: 2

## 단계 목적

PR merge 후 Issue를 직접 닫는 경로를 제거하고, PR의 merge 결과·Issue 연결·GitHub 자동 종료 상태를 확인한 뒤에만 브랜치와 오늘할일을 정리하도록 핵심 하이퍼-워터폴 규칙을 정렬한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `AGENTS.md` | Issue 완료를 PR merge 후 GitHub 자동 종료 결과로만 처리하고 미종료 시 수동 상태 변경을 금지 |
| `mydocs/manual/agent_code_hyperfall_rule_conflict.md` | 에이전트 충돌 해소 규칙을 PR closing keyword·자동 종료 검증 중심으로 변경 |
| `mydocs/manual/task_workflow_guide.md` | 타스크 완료와 merge 후 cleanup을 대상 Issue 자동 종료 상태 확인 중심으로 변경 |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | 직접 Issue close 단계를 제거하고 `closingIssuesReferences`·`CLOSED` 검증 및 미종료 시 중단·보고 절차 추가 |
| `mydocs/working/task_105_stage2.md` | Stage 2 구현·검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 main 복귀, publish 브랜치 삭제, worktree 보존, local 브랜치 조건부 삭제, 오늘할일 정리 순서는 유지했다. Issue close 단계만 삭제하고 첫 상태 확인 단계에 PR 연결·자동 종료 검증을 통합했으며, 각 단계 번호와 결과 보고 문구를 그에 맞게 조정했다. 다른 task 브랜치·worktree 보호 조건은 재작성하지 않았다.

## 검증 결과

실행 명령:

```powershell
rg -n -i "gh issue close|수동 close|이슈 close|이슈 종료|자동 종료|closingIssuesReferences|MERGED" AGENTS.md mydocs/manual/agent_code_hyperfall_rule_conflict.md mydocs/manual/task_workflow_guide.md mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
```

결과:

- OK — 대상 파일 범위에서 직접 `gh issue close`, 수동 close 허용 문구가 검색되지 않았다.
- OK — `pr-merge-cleanup`에 `MERGED`, `mergeCommit`, `closingIssuesReferences`, 대상 Issue `CLOSED` 확인과 미종료 시 중단·보고 규칙이 존재한다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 실제 merge 후 GitHub가 Issue를 닫는 원격 상태는 이 단계에서 재현하지 않았다. 최종 PR 절차에서 연결된 Issue 상태와 cleanup 검증을 확인해야 한다.
- 자동 종료가 완료되지 않으면 cleanup 전체가 중단되므로, PR 생성 단계의 연결 검증 누락이 브랜치 정리를 지연시킬 수 있다. 이는 수동 close보다 안전한 실패 경계로 유지한다.

## 다음 단계 영향

- Stage 3은 PR 처리 entrypoint와 전체 문서에서 Stage 1·2의 `Closes #N` 및 자동 종료 검증 용어가 누락되거나 충돌하지 않는지 확인한다.
- Stage 3 완료 후 최종 보고·PR 준비 단계로 전환한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다.
