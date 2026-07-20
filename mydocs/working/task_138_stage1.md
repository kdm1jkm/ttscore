# Task #138 Stage 1 — 진입점과 Skill merge commit 정책 전환

GitHub Issue: [#138](https://github.com/kdm1jkm/ttscore/issues/138)
구현계획서: [`task_138_impl.md`](../plans/task_138_impl.md)
Stage: 1

## 단계 목적

세션 진입점과 Hyper-Waterfall 핵심 Skill에서 작업 브랜치 정책과 최종 PR 병합 정책을 새 기준으로 전환한다. Task branch의 rebase/squash 금지, 예외적 `origin/main` merge, 최종 PR merge commit 반영을 먼저 고정해 이후 매뉴얼 정합화의 기준으로 삼는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `AGENTS.md` | task branch rebase/squash 금지, 예외적 `origin/main` merge, 최종 PR merge commit 원칙으로 핵심 규칙 갱신 |
| `mydocs/skills/task-start/SKILL.md` | 작업 브랜치 생성 후 rebase/squash 금지와 `origin/main` merge 예외 조건 명시 |
| `mydocs/skills/task-final-report/SKILL.md` | 최초 게시 전 필수 `origin/main` merge 제거, merge commit 병합 명령과 검증 기준 반영 |
| `.github/pull_request_template.md` | squash body 안내를 merge commit body 안내로 변경 |

## 본문 변경 정도 / 본문 무손실 여부

기존 절차 전체를 재작성하지 않고 정책이 바뀐 문장과 명령만 교체했다. 이슈 연결, PR 본문 작성, 승인 head SHA 확인, 필수 검증, Issue 자동 종료 확인 경계는 유지했다.

## 검증 결과

실행 명령:

```bash
git grep -n -i -E "rebase|squash|merge origin/main|git merge origin/main|gh pr merge|--merge|--squash" -- AGENTS.md mydocs/skills/task-start/SKILL.md mydocs/skills/task-final-report/SKILL.md .github/pull_request_template.md
git diff --check
```

결과:

- OK — `task-final-report`의 병합 명령이 `gh pr merge --merge --match-head-commit`으로 바뀌었다.
- OK — 최초 게시 전 필수 `git merge origin/main` 실행은 제거됐고, `git merge origin/main`은 작업지시자 요청 또는 진행 불가능 상황의 예외 절차에만 남았다.
- OK — `rebase`, `squash`, `--squash`는 금지·대조 문맥으로만 남았다.
- OK — `git diff --check` 출력 없음.
- 참고 — Markdown LSP 서버가 없어 `.md` diagnostics는 실행할 수 없었다.

## 잔여 위험

- Stage 2에서 운영 매뉴얼의 squash 기반 설명이 아직 남아 있으므로 같은 정책으로 동기화해야 한다.

## 다음 단계 영향

- Stage 2는 본 Stage의 Skill 기준을 `task_workflow_guide.md`, `git_workflow_guide.md`, `pr_command_guide.md`, `pr_process_guide.md`에 반영한다.

## 승인 요청

- 작업지시자가 같은 스레드에서 PR 직전까지 진행을 승인했으므로 Stage 2로 이어간다.
