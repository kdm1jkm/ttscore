# Task #125 merge 기반 브랜치 동기화 정책 회귀

## 증상

Issue #117에서 `origin/main` 동기화 방식을 merge 기반으로 통일했지만, Task #121 진행 중 에이전트가 해당 정책을 즉시 인식하지 못하고 rebase 가능성을 전제로 응답했다. 실제 rebase 명령이 실행된 것은 아니지만, 에이전트 진입점과 Skill에서 금지 규칙을 놓치면 작업 브랜치 이력 변경과 승인 절차 위반으로 이어질 수 있는 상태였다.

## 재현 조건

```bash
rg -n -i "origin/main|git fetch origin|git merge origin/main|rebase|--rebase" AGENTS.md mydocs/manual mydocs/skills
```

- 환경: TTScore 저장소의 `local/task{N}` 작업 브랜치, Hyper-Waterfall 승인 절차, Codex 또는 유사 코딩 에이전트
- 입력: 진행 중인 작업 브랜치에 최신 `origin/main`을 반영하거나 최초 PR 게시 전 통합해야 하는 작업 지시
- 재현 방식: 에이전트 진입점과 실행 Skill에 merge 표준·rebase 금지가 전면적으로 드러나지 않은 상태에서 동기화 방식을 묻거나 작업 계획을 생성한다.

## 원인

기존 매뉴얼 일부에는 `git merge origin/main`이 있었지만, 에이전트가 매 턴 우선 읽는 `AGENTS.md`와 task Skill에 작업 브랜치 동기화의 표준·금지 규칙이 충분히 직접적으로 명시되지 않았다. 작업 브랜치의 `origin/main` merge와 최종 PR의 squash merge가 같은 "merge" 용어로만 노출되어, rebase 가능성을 배제하는 진입점 규칙으로 작동하지 못했다.

## 해결

```bash
git fetch origin
git merge origin/main
```

- 변경 파일: `AGENTS.md`, `mydocs/skills/task-start/SKILL.md`, `mydocs/skills/task-final-report/SKILL.md`, `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/manual/pr_command_guide.md`
- 핵심 수정: 작업 브랜치 동기화는 fetch 후 merge로만 수행하고 `git rebase origin/main`·`git pull --rebase`를 사용하지 않는다는 규칙을 진입점·Skill·매뉴얼에 동일하게 명시했다. PR 최종 반영의 squash merge는 별도 절차로 구분했다.

## 재발 방지

- 활성 문서에서 `origin/main`, `merge`, `rebase`, `squash` 문맥을 교차 검색하고, 금지 예시와 활성 절차를 수동으로 구분한다.
- Stage 3에서 저장소 로컬 정책 검증 명령을 추가해 핵심 파일의 merge 표준과 rebase 기반 동기화 잔존 여부를 반복 점검한다.
- 단계 보고서와 최종 보고서에 실행한 검증 명령, 결과, 오탐 가능성을 함께 기록한다.

## 검증

```bash
rg -n -i "origin/main|git fetch origin|git merge origin/main|rebase|--rebase|squash" AGENTS.md mydocs/manual mydocs/skills
git diff --check
```

결과:

- `rg`: OK. 활성 절차는 `git fetch origin` 후 `git merge origin/main`으로 통일되었고, rebase 문구는 금지·오류 예시 또는 회귀 원인 설명으로만 남겼다.
- `git diff --check`: Stage 2 보고서 작성 전 통과를 확인한다.

## 참고

- [Issue #125](https://github.com/kdm1jkm/ttscore/issues/125)
- [Issue #117](https://github.com/kdm1jkm/ttscore/issues/117)
- [AGENTS.md](../../AGENTS.md)
- [`git_workflow_guide.md`](../manual/git_workflow_guide.md)
- [`task_workflow_guide.md`](../manual/task_workflow_guide.md)
