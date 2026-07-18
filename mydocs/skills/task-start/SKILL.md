---
name: task-start
description: |
  하이퍼-워터폴 타스크 시작 절차를 적용한다.
  GitHub 이슈 등록 확인, main 최신화, local/task{N} 브랜치 생성,
  오늘할일 항목 추가, 수행계획서 템플릿 생성을 수행한다.
---

# 하이퍼-워터폴 타스크 시작

## 트리거

- 작업지시자가 "이슈 #N 시작", "타스크 #N 진행"처럼 명시 지시한 경우
- 작업지시자가 본 SKILL을 직접 호출한 경우

## 사전 조건

- 작업지시자가 승인한 열린 이슈 번호가 존재
- 작업 대상 working tree가 clean이거나, 현재 미커밋 변경이 해당 이슈 범위임을 확인
- 현재 사용자 자격 증명으로 `gh` CLI 인증 완료

## 절차

1. 이슈 정보 확인
   ```bash
   gh issue view {N} --json number,title,state,body
   ```
2. 기준 커밋 확인
   ```bash
   git fetch origin
   git rev-parse HEAD
   git rev-parse origin/main
   ```
   - clean 상태면 `main`을 `git pull --ff-only`로 최신화한다.
   - detached HEAD에 해당 이슈의 승인된 변경이 이미 있고 HEAD가 `origin/main`과 같으면 변경을 보존한 채 현재 위치에서 작업 브랜치를 만든다.
   - 다른 작업의 미커밋 변경이 있거나 HEAD 기준이 다르면 임의로 이동하지 않고 작업지시자에게 확인한다.
3. 작업 브랜치 생성
   ```bash
   git checkout -b local/task{N}
   ```
   다른 작업자가 현재 worktree를 점유하면 `origin/main` 기준 분리 worktree를 사용한다.
4. 오늘할일 갱신: `mydocs/orders/{yyyymmdd}.md`
   - `mydocs/_templates/orders.md`를 따른다.
   - `| #{N} | {타스크 제목} | 진행중 | 수행계획서 작성 후 승인 대기 |` 행을 작업 표에 추가한다.
5. 수행계획서 생성: `mydocs/plans/task_{N}.md`
   - `mydocs/_templates/task_plan.md`을 기준으로 필수 섹션을 채운다.
   - 타스크의 Next.js 서버를 검증할 때는 Issue 번호 `N`의 포트를 `10000 + N`으로 계산하고,
     `pnpm dev -p {포트}` 또는 `pnpm start -p {포트}`에 명시적으로 전달한다.
   - 검증 기록에는 계산한 포트와 서버 종료 결과를 남기며, 포트가 점유 중이면 임의의
     다른 포트로 전환하지 않는다.
6. 변경 검증
   ```bash
   git status --short
   git diff --check
   ```
7. 계획 산출물 단일 커밋
   ```bash
   git add mydocs/plans/task_{N}.md mydocs/orders/{yyyymmdd}.md
   git commit -m "Task #{N}: 수행 계획서 작성과 오늘할일 갱신"
   ```
8. 작업지시자에게 수행계획서 승인을 요청한다.

## 검증

- 최신 커밋이 `Task #{N}: 수행 계획서 작성과 오늘할일 갱신`이다.
- `mydocs/orders/{yyyymmdd}.md`에 #{N} 행이 존재한다.
- `mydocs/plans/task_{N}.md`가 수행계획서 필수 섹션을 채운다.
- 타스크 검증을 시작할 때 사용할 Next.js 포트가 `10000 + N`으로 계산된다.
- `pnpm dev -p {포트}`와 `pnpm start -p {포트}`가 같은 계산 포트를 사용한다.

## 절대 하지 말 것

- 수행계획서 승인 전 구현 계획서 작성
- 수행계획서 승인 전 새 코드 또는 매뉴얼 변경
- 다른 작업자의 미커밋 변경이나 다른 task 브랜치 변경

## 호출 방법

- Codex: `$task-start` 또는 `/skills` 메뉴에서 `task-start` 선택
- Claude Code: `/task-start`
