# Stage 3 보고서 — PR entrypoint와 전체 문서 일관성 검증

GitHub Issue: [#105](https://github.com/kdm1jkm/ttscore/issues/105)
구현계획서: [`task_105_impl.md`](../plans/task_105_impl.md)
Stage: 3

## 단계 목적

PR 처리 entrypoint에 대상 Issue 자동 종료 연결과 merge 후 상태 검증 원칙을 명시하고, 하이퍼-워터폴 운영 규칙·Skill·PR 템플릿 전체에서 직접 Issue close와 PR-issue 연결 누락이 남지 않았는지 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/pr_process_guide.md` | 대상 Issue `Closes #N` 연결, `closingIssuesReferences` 사전 검증, merge 후 `CLOSED` 확인 원칙을 PR entrypoint에 추가 |
| `mydocs/skills/task-final-report/SKILL.md` | merge 후 이 Skill이 Issue 상태를 직접 변경하지 않는다는 표현을 명확화 |
| `mydocs/working/task_105_stage3.md` | Stage 3 전체 검색·문서 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 PR 처리 entrypoint의 문서 링크·외부 PR 경계·squash merge 확인 절차는 유지했다. 내부 task PR의 대상 Issue·관련 Issue 구분과 merge 전후 검증 문장만 보강했으며, 외부 기여 PR 전용 매뉴얼의 별도 검토 정책은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
rg -n -i "gh issue close|Closes #|closingIssuesReferences|수동 close|이슈 close|자동 종료|관련 이슈|대상 타스크" AGENTS.md mydocs/manual mydocs/skills .github/pull_request_template.md
rg -n "<<<<<<<|=======|>>>>>>>" AGENTS.md mydocs/manual mydocs/skills .github 2>$null
git diff --check
git status --short
```

결과:

- OK — 내부 task 규칙에서 `Closes #N`, `closingIssuesReferences`, merge 후 대상 Issue `CLOSED` 검증이 서로 연결되어 확인되었다.
- OK — conflict marker가 검색되지 않았다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — `mydocs/manual/external_pr_review_guide.md`의 `auto close 또는 수동 close` 표현은 외부 PR 전용 범위이며 Issue #105의 제외 항목이므로 유지했다.
- OK — Stage 3 산출물 커밋 후 작업 트리는 clean 상태로 확인한다.

## 잔여 위험

- 실제 PR을 생성·merge하지 않았으므로 GitHub 원격에서 `closingIssuesReferences`와 자동 Issue 종료가 실제로 작동하는지는 최종 PR 단계에서 확인해야 한다.
- 외부 기여 PR 검토 절차는 별도 정책으로 수동 close 표현을 유지하므로 내부 task PR 규칙과 혼용하지 않아야 한다.

## 다음 단계 영향

- 모든 구현 Stage가 종료되었으므로 다음 단계는 최종 결과보고서·오늘할일 완료 갱신·최신 `origin/main` rebase·통합 검증·PR 게시를 `task-final-report` 절차로 수행한다.
- PR 본문에는 대상 Issue #105를 `Closes #105`로 연결하고 생성 후 `closingIssuesReferences`를 확인해야 한다.

## 승인 요청

- Stage 3 산출물과 전체 문서 검증 결과를 승인하면 최종 보고·PR 준비 단계로 진행한다.
