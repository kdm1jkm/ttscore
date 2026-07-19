# Stage 1 보고서 — PR 생성 시 Issue 자동 종료 연결 고정

GitHub Issue: [#105](https://github.com/kdm1jkm/ttscore/issues/105)
구현계획서: [`task_105_impl.md`](../plans/task_105_impl.md)
Stage: 1

## 단계 목적

내부 task PR 본문에 대상 Issue 자동 종료 연결을 필수화하고, PR 생성 직후 `closingIssuesReferences`로 실제 연결을 검증하는 규칙을 PR 템플릿·가이드·최종 보고 Skill에 고정한다. 선행·후속·참고 Issue는 자동 종료 대상과 분리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `.github/pull_request_template.md` | `추적` 섹션과 대상 Issue `Closes #N` 입력 규칙을 추가하고 `관련 이슈`의 용도를 명확히 함 |
| `mydocs/manual/internal_pr_guide.md` | 대상 Issue 단일 연결, `closingIssuesReferences` 검증, 관련 Issue의 close keyword 금지 규칙 추가 |
| `mydocs/manual/pr_command_guide.md` | PR 본문 예시와 생성 후 연결 검증 명령 추가 |
| `mydocs/skills/task-final-report/SKILL.md` | PR 생성 단계에 `Closes #{N}` 필수 조건과 연결 누락 시 중단 검증 추가 |
| `mydocs/working/task_105_stage1.md` | Stage 1 구현·검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 PR 본문 섹션과 문서 흐름은 유지하고 `추적` 섹션, 자동 종료 연결 예시, 검증 조건을 추가했다. 기존 `관련 이슈` 안내 주석과 규칙은 대상 Issue와 참고 Issue를 구분하도록 문구만 보정했으며, 기존 Stage·검증·작업 문서 구조는 재작성하지 않았다.

## 검증 결과

실행 명령:

```powershell
gh pr view --help | Select-String -Pattern 'closingIssuesReferences|json|Fields'
rg -n -i "Closes #|closingIssuesReferences|대상 Issue|대상 타스크|관련 이슈" .github/pull_request_template.md mydocs/manual/internal_pr_guide.md mydocs/manual/pr_command_guide.md mydocs/skills/task-final-report/SKILL.md
git diff --check
```

결과:

- OK — `gh pr view --help`의 JSON fields 목록에 `closingIssuesReferences`가 표시되었다.
- OK — 네 대상 파일 모두에 `Closes #N` 연결 또는 `closingIssuesReferences` 검증 규칙이 확인되었다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 실제 PR을 생성하지 않았으므로 GitHub 원격 PR에서 대상 Issue가 연결되는 동작 자체는 최종 PR 단계에서 확인해야 한다.
- 자동 Issue 종료는 PR이 `main`에 merge되는 조건에 의존하므로 Stage 2 cleanup에서 merge 상태와 Issue 상태를 함께 확인해야 한다.

## 다음 단계 영향

- Stage 2는 이 단계의 `Closes #N`·`closingIssuesReferences` 계약을 전제로 `pr-merge-cleanup`의 수동 `gh issue close`를 제거한다.
- Stage 2에서 `AGENTS.md`와 하이퍼-워터폴 매뉴얼의 Issue close 규칙도 자동 종료 검증 원칙에 맞춰야 한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
