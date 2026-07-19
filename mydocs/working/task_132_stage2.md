# Task #132 단계 보고서 — 관련 매뉴얼과 obsolete Skill 진입점 정합화

GitHub Issue: [#132](https://github.com/kdm1jkm/ttscore/issues/132)
구현계획서: [`task_132_impl.md`](../plans/task_132_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 “PR merge와 대상 Issue 자동 종료 확인 후 타스크 절차 종료” 경계를 Git·PR·lifecycle·문서 구조·충돌 규칙 매뉴얼에 반영하고, 더 이상 사용하지 않는 `pr-merge-cleanup` Skill 진입점을 제거했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/git_workflow_guide.md` | worktrunk cleanup 용어, merge 후 worktree 정리 절차, 관련 FAQ와 Skill 인계를 제거하고 merge·Issue 상태 확인 후 결과 보고 흐름으로 갱신했다. |
| `mydocs/manual/pr_process_guide.md` | PR merge 전후 확인의 책임 문서에서 `pr-merge-cleanup`를 제거했다. |
| `mydocs/manual/pr_command_guide.md` | merge 완료 명령에 PR 연결과 대상 Issue 상태 확인을 추가하고, cleanup 인계를 완료 결과 보고로 변경했다. |
| `mydocs/manual/framework_lifecycle_guide.md` | core Skill 경계에서 merge 후 정리 단계를 제거했다. |
| `mydocs/manual/agent_code_hyperfall_rule_conflict.md` | merge 후 부산물 정리 규칙을 실무 체크리스트에서 제거했다. |
| `mydocs/manual/document_structure_guide.md` | 계획서 보관 폴더 설명을 merge 후 정리와 무관한 장기 보관 기준으로 수정했다. |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | 폐기된 merge 후 정리 Skill 진실 원천을 삭제했다. |
| `mydocs/working/task_132_stage2.md` | Stage 2 변경과 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드와 공개 API는 변경하지 않았다. 관련 운영 문서에서 merge 후 필수 cleanup 책임 경계와 삭제된 Skill의 호출 경로만 제거·수정했다. 외부 기여자 PR 검토의 자체 아카이브·자원 처리와 실행 중 서버·컨테이너·환경 파일 정리 문맥은 이번 task 범위가 아니므로 변경하지 않았다. 과거 `working/`·`report/` 기록도 재작성하지 않았다.

## 검증 결과

실행 명령:

```bash
rg -n -i "pr-merge-cleanup|merge 후.*정리|merge 후.*cleanup|worktree.*정리|브랜치.*정리" AGENTS.md mydocs/manual mydocs/skills
git diff --check
git grep -n -i "pr-merge-cleanup" -- AGENTS.md README.md mydocs/manual mydocs/skills
```

결과:

- OK — 첫 번째 검색은 외부 PR 전용 `external_pr_review_guide.md`의 실행 자원 정리 문구 1건만 반환했다. 내부 task의 merge 후 cleanup 문구는 없었다.
- OK — `git grep`에서 활성 `AGENTS.md`, `README.md`, `mydocs/manual`, `mydocs/skills`에 `pr-merge-cleanup` 참조가 없었다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — `mydocs/skills/pr-merge-cleanup/SKILL.md` 삭제와 관련 매뉴얼의 링크 제거를 diff로 확인했다.

## 잔여 위험

- 과거 계획·단계·최종 보고서에는 당시 `pr-merge-cleanup` 정책이 역사 기록으로 남아 있다. 이를 현재 활성 규칙으로 오인하지 않도록 최종 검증에서 대상 경로를 구분한다.
- `.agents/skills`와 `.claude/skills`의 파생 복사본은 작업 디렉터리에 남을 수 있으나, 저장소 추적 진실 원천은 `mydocs/skills/`다.

## 다음 단계 영향

- Stage 3에서 활성 문서의 단계 순서와 `task-final-report`·PR 명령의 merge·Issue 상태 확인을 교차 검토한다.
- 필요한 경우에만 최소 보완하고, 외부 PR·실행 수명주기·역사 기록은 보존한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 기록했으며, 승인된 “PR 게시 과정까지” 진행 범위에 따라 Stage 3 통합 검증으로 진행한다.
