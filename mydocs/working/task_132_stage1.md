# Task #132 단계 보고서 — 핵심 흐름에서 merge 후 cleanup 인계 제거

GitHub Issue: [#132](https://github.com/kdm1jkm/ttscore/issues/132)
구현계획서: [`task_132_impl.md`](../plans/task_132_impl.md)
Stage: 1

## 단계 목적

수행계획서와 구현계획서에 따라 Hyper-Waterfall 핵심 타스크 흐름의 마지막을 PR merge와 대상 Issue 자동 종료 확인으로 고정하고, `pr-merge-cleanup`으로 인계하는 활성 규칙을 제거했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `AGENTS.md` | merge 후 로컬·원격 부산물과 worktrunk cleanup을 전역 필수 규칙으로 요구하던 두 항목을 제거했다. |
| `mydocs/manual/task_workflow_guide.md` | 매뉴얼 진입 문구에서 merge 후 정리 단계를 제거하고, 17번을 merge·Issue 자동 종료 확인 후 절차 종료로 변경했다. `pr-merge-cleanup` 호출 표시도 제거했다. |
| `mydocs/skills/task-final-report/SKILL.md` | merge 완료·Issue 자동 종료 확인 단계로 변경하고 PR 연결·`MERGED`·`mergeCommit`·`CLOSED` 검증을 유지했다. cleanup 인계와 금지 항목을 제거했다. |
| `mydocs/working/task_132_stage1.md` | Stage 1 변경과 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드와 공개 API는 변경하지 않았다. 세 활성 문서에서 이번 Stage의 책임 경계에 해당하는 문장만 수정·삭제했으며, PR의 `Closes #N` 연결, `closingIssuesReferences`, `MERGED`, `mergeCommit`, 대상 Issue `CLOSED` 확인은 보존했다. 실행 중 서버·임시 자원 정리 규칙은 이번 Stage 대상이 아니므로 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
rg -n -C 2 -i "pr-merge-cleanup|merge 후.*정리|merge 후.*cleanup|worktree.*정리|브랜치.*정리" AGENTS.md mydocs/manual/task_workflow_guide.md mydocs/skills/task-final-report/SKILL.md
git diff --check
```

결과:

- OK — 핵심 세 파일에서 cleanup·`pr-merge-cleanup`·merge 후 worktree·브랜치 정리 활성 문구가 검색되지 않았다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 수동 diff 검토에서 merge·Issue 자동 종료 검증과 `task-final-report`의 PR 게시·merge 책임 범위를 보존했다.

## 잔여 위험

- Stage 2에서 관련 Git·PR·lifecycle·문서 구조 매뉴얼과 obsolete Skill 진입점을 추가로 정합화해야 한다.
- `.agents/skills`와 `.claude/skills`에 파생 복사본이 보일 수 있으나, 저장소의 Skill 진실 원천은 `mydocs/skills/`다.

## 다음 단계 영향

- Stage 2는 이번 Stage에서 확정한 “merge·Issue 자동 종료 확인 후 절차 종료” 경계를 기준으로 관련 매뉴얼의 활성 참조와 `pr-merge-cleanup` Skill을 제거한다.
- 과거 보고서와 실행 수명주기 cleanup 문구는 Stage 2에서도 범위 밖으로 보존한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 기록했으며, 승인된 “PR 게시 과정까지” 진행 범위에 따라 Stage 2로 진행한다.
