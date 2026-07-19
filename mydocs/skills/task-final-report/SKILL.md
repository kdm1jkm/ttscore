---
name: task-final-report
description: |
  하이퍼-워터폴 타스크의 최종 보고, PR 게시, 승인 후 merge 절차를 적용한다.
  최종 결과 보고서(`_report.md`) 작성, 최종 커밋,
  최초 게시 clean·검증과 origin/main merge, publish/task{N} 원격 push, main 대상 Open PR 생성,
  merge 승인 후 squash commit 병합과 완료 확인을 수행한다.
  모든 단계 완료 후 PR 직전 또는 이 Skill이 생성한 PR의 merge 승인을 받은 뒤 호출.
---

# 하이퍼-워터폴 최종 보고, PR 게시와 merge

## 트리거

- 작업지시자가 "최종 보고서 작성", "PR 준비"를 명시 지시한 경우
- 이 Skill이 생성한 PR에 작업지시자가 merge 또는 origin/main merge 후 merge를 명시 승인한 경우
- 본 SKILL을 직접 호출한 경우

## 사전 조건

- 구현 계획서의 모든 단계 종료, 각 단계 보고서 커밋 완료
- 통합 검증(전체 수용 기준) 통과 확인
- `local/task{N}`에 commit 안 된 변경 없음 또는 본 절차에서 함께 커밋할 것만 남아 있음
- merge 구간을 이어서 수행할 때는 이 Skill로 만든 Open PR과 작업지시자가 승인한 PR head SHA가 확인됨

## 절차

1. 통합 검증: 구현 계획서의 "수용 기준" 또는 마지막 단계 "검증" 섹션 명령 실행
2. 최종 보고서 작성: `mydocs/report/task_{N}_report.md`
   - 중앙 템플릿 `mydocs/_templates/final_report.md`를 기준으로 작성한다.
   - 템플릿을 읽을 수 없는 경우에만 다음 최소 섹션을 fallback으로 사용한다:
     - 작업 요약 (이슈 링크, 단계 수)
     - 변경 파일 목록과 영향 범위
     - 변경 전·후 정량 비교 (라인 수, 토큰, 검증 통과 등 적용 시)
     - 검증 결과 (수용 기준별 OK/MISS)
     - 잔여 위험과 후속 작업
     - 작업지시자 승인 요청
3. 변경 점검
   ```bash
   git status --short
   git diff --check
   git log --oneline main..local/task{N}
   ```
4. 최종 커밋 (Stage 마지막 + 최종 보고서를 묶을 수도, 보고서만 단일 커밋도 가능)
   ```bash
   git add mydocs/report/task_{N}_report.md
   git commit -m "Task #{N} Stage {마지막} + 최종 보고서: {요약}"
   # 또는
   git commit -m "Task #{N}: 최종 보고서 작성"
   ```
5. 최초 게시 전 상태 점검과 origin/main merge
   ```bash
   git status --short
   git fetch origin
   git merge origin/main
   ```
   - fetch와 merge 전에 `git status --short` 결과가 비어 있어야 한다.
   - merge 충돌이 발생하면 충돌 파일을 확인하고 해결한 파일만 `git add`한 뒤 `git merge --continue`를 반복한다.
   - 의미상 선택이 필요하거나 해결할 수 없는 충돌이면 `git merge --abort` 후 작업지시자에게 보고한다.
   - merge가 완료되기 전에는 6번 검증, push, PR 생성으로 진행하지 않는다.
   - `origin/main` 동기화는 `git fetch origin` 후 `git merge origin/main`만 사용한다. `git rebase origin/main` 또는 `git pull --rebase`로 작업 브랜치 이력을 재작성하지 않는다.
6. 최초 게시 전 통합 검증
   - 구현 계획서의 전체 수용 기준과 통합 검증 명령을 실행한다.
   - 다음 상태를 확인한다.
   ```bash
   git status --short
   git log --oneline origin/main..local/task{N}
   ```
   - 검증이 모두 통과하고 `git status --short` 결과가 비어 있어야 한다.
7. 원격 게시 브랜치 최초 push
   ```bash
   git push origin local/task{N}:publish/task{N}
   ```
8. main 대상 Open PR 생성
   ```bash
   HEAD_SHA=$(git rev-parse HEAD)
   PR_BODY=/tmp/task{N}-pr-body.md
   # .github/pull_request_template.md를 출발점으로 삼아 최종 보고서와 단계 보고서 기준으로 "$PR_BODY" 작성
   gh pr create --base main --head publish/task{N} \
     --title "Task #{N}: {제목}" \
     --body-file "$PR_BODY"
   gh pr view {PR번호} --json number,url,headRefOid,closingIssuesReferences
   ```
   - PR 본문은 `.github/pull_request_template.md`를 기준으로 작성한다.
   - 최대 4개 요약 bullet (대상 타스크/왜/무엇/리뷰 포인트), Stage당 1줄 요약, 검증 결과 요약, 남은 리스크를 포함
   - `추적` 섹션에 대상 task Issue를 `Closes #{N}`으로 한 건만 적는다. 이 키워드는 PR이 `main`에 merge될 때 대상 Issue를 자동 종료한다.
   - PR 생성 직후 `closingIssuesReferences`에 대상 Issue #{N}이 포함되는지 확인한다. 누락되면 merge 승인 요청이나 merge로 진행하지 않는다.
   - Stage 제목은 단계 보고서 URL로, 옆의 짧은 commit SHA는 commit URL로 링크
   - 작업 문서는 `HEAD_SHA` 기준 `https://github.com/kdm1jkm/ttscore/blob/{HEAD_SHA}/mydocs/...` URL로 연결
   - 링크 표시는 raw URL이 아니라 `[파일명](URL)` 형식으로 작성
   - 상대 링크(`mydocs/...`)나 `blob/publish/task{N}/...` 링크는 사용하지 않음
   - PR 본문 검증 섹션은 `자동 검증`, `수동/시나리오 검증`, `CI/원격 검증`, `검증 한계` 하위 섹션을 사용한다.
   - 자동 검증은 `주제 / 검증 방법 / 결과 / 근거` 표로 적고, 명령 나열이 아니라 어떤 수용 기준을 확인했는지와 핵심 출력·통과 개수·확인 조건을 함께 남긴다.
   - 수동/시나리오 검증은 `시나리오 / 확인 절차 / 결과 / 자료` 표로 적고, 어떤 화면·파일·산출물에서 무엇을 확인했는지 남긴다.
   - CI/원격 검증은 `항목 / 결과 / 근거` 표로 적고, GitHub Check 이름, run 링크 또는 확인 시점을 남긴다.
   - 실행하지 않은 검증은 표에 남기지 말고 `검증 한계` 또는 `남은 리스크`에 사유를 적는다.
   - 긴 로그는 PR 본문에 붙이지 말고 최종 보고서나 단계 보고서 링크로 넘긴다.
   - 시각적 변경사항이 있을 때만 `스크린샷` Before/After 표를 유지
   - `관련 이슈`에는 대상 타스크가 아닌 선행, 후속, Epic, upstream, 참고 PR/issue만 자동 종료 키워드 없이 작성한다. 대상 타스크는 `추적`의 `Closes #{N}`으로 연결한다.
9. 작업지시자에게 PR URL, `HEAD_SHA`, 검증 결과를 전달하고 리뷰·merge 승인 요청
    - 여기서 절차를 멈춘다. 같은 스레드에서 현재 `HEAD_SHA`의 merge를 명시 승인받기 전에는 self-merge하지 않는다.
10. merge 승인 후 PR 상태 재확인
    ```bash
    git fetch origin
    gh pr view {PR번호} --json state,baseRefName,headRefName,headRefOid,mergeable,mergeStateStatus,statusCheckRollup
    ```
    - PR이 `OPEN`, base가 `main`, head가 `publish/task{N}`이고 `headRefOid`가 작업지시자가 승인한 SHA와 같은지 확인한다.
    - 필수 검증이 실패 또는 대기 중이거나 merge 가능 상태를 확정할 수 없으면 merge하지 않는다.
    - 단순히 `origin/main`이 전진했다는 이유만으로 게시된 PR head를 갱신하지 않는다. PR 상태가 실제 충돌을 나타낼 때만 다음 origin/main merge 절차로 들어간다.
11. PR merge 상태 또는 merge 시도에서 실제 충돌 시 최신 `origin/main` merge
    ```bash
    git fetch origin
    git merge origin/main
    ```
    - 이 단계는 10번의 PR 상태 확인에서 충돌이 확인되었거나, 12번의 `gh pr merge` 직접 시도에서 충돌로 거부된 경우에만 진입한다.
    - 충돌 해결은 `git status --short`로 충돌 파일을 확인하고, 승인된 task 결과와 최신 `origin/main`을 함께 보존해 수행한다.
    - 해결한 파일만 `git add`한 뒤 `git merge --continue`를 실행하며 merge가 끝날 때까지 반복한다.
    - 해결할 수 없는 충돌은 `git merge --abort`로 되돌리고 임의로 해결하지 않은 채 작업지시자에게 보고한다.
    - 의미상 선택이 필요하거나 승인된 결과를 보존할 수 없는 충돌은 임의로 해결하지 않고 작업지시자에게 보고한다.
    - merge 완료 후 구현 계획서의 전체 수용 기준과 통합 검증 명령을 다시 실행한다.
    - 검증 통과와 clean working tree를 확인한 뒤에만 기존 PR head를 갱신한다.
    ```bash
    git status --short
    git push origin local/task{N}:publish/task{N}
    ```
    - merge로 생성된 새 commit을 기존 `publish/task{N}`에 정상 push한다.
    - push가 non-fast-forward로 거부되면 force 옵션으로 우회하지 않고 원격 상태를 다시 fetch·확인해 다른 변경을 덮어쓰지 않는다.
    - 새 `headRefOid`와 재검증 결과를 작업지시자에게 보고하고 merge 승인을 다시 요청한 뒤 절차를 멈춘다.
    - 재승인 후 10번부터 상태를 다시 확인한다. 충돌이 재발하면 11번을 반복한다.
12. 승인된 최신 head를 squash 방식으로 병합
    ```bash
    gh pr merge {PR번호} \
      --squash \
      --match-head-commit {승인된 head SHA} \
      --subject "type(#{task번호}): {task 제목의 압축 버전} (PR #{PR번호})" \
      --body-file /tmp/task{N}-squash-body.md
    ```
    - 작업지시자가 승인한 `headRefOid`가 현재 PR head와 같고, PR이 merge 가능하며 필수 검증이 통과한 경우에만 실행한다.
    - task PR subject는 `type(#{task번호}): {task 제목의 압축 버전} (PR #{PR번호})`, release PR subject는 `chore(release): {version} 릴리즈 (PR #{PR번호})` 형식을 사용한다.
    - squash body에는 `요약 / 주요 변경 / 검증 / 추적`을 짧게 기록하고, 실행하지 않은 검증은 적지 않는다.
    - merge 명령이 새 충돌로 거부되면 강행하지 않고 11번으로 돌아간다. 기준 브랜치 최신화 요구나 검증 상태 변경 등 충돌 이외의 상태 변화면 10번부터 다시 확인한다.
13. merge 완료와 Issue 자동 종료 확인
    ```bash
    gh pr view {PR번호} --json state,mergedAt,mergeCommit,closingIssuesReferences,url
    gh issue view {N} --json state
    ```
    - PR `state`가 `MERGED`이고 squash 결과 `mergeCommit`이 존재하는지 확인한다.
    - `closingIssuesReferences`에 대상 Issue #{N}이 포함되고 대상 Issue `state`가 `CLOSED`인지 확인한다.
    - 대상 Issue가 자동 종료되지 않았으면 수동으로 상태를 변경하지 않고 원인과 후속 조치를 보고한다.
    - merge 완료와 대상 Issue 자동 종료 확인 결과를 보고하고 이 절차를 종료한다.

## 검증

- 모든 단계 보고서 + 최종 보고서 존재
- 최종 보고서가 `mydocs/_templates/final_report.md`의 필수 섹션을 채움
- `git status --short` 결과 빈 출력
- 최초 push 전에 `origin/main` merge, clean working tree와 통합 검증을 완료함
- `gh pr view` 결과에 draft가 아닌 PR이 정확한 base/head로 등록
- `gh pr view` 결과의 `closingIssuesReferences`에 대상 Issue #{N}이 포함
- merge 승인 요청에 현재 PR `headRefOid`와 검증 결과 포함
- PR 생성 후 실제 충돌이 발생했다면 `origin/main` merge, 전체 재검증, 정상 push와 새 head merge 승인 재확인 완료
- merge 직전 승인된 SHA와 현재 `headRefOid`가 일치하고 필수 검증 통과
- `gh pr view` 결과가 `MERGED`이며 squash 결과 `mergeCommit` 존재
- `gh issue view` 결과에서 대상 Issue #{N}이 `CLOSED`이며 PR `closingIssuesReferences`에 연결됨
- PR 본문 `변경 내역`의 Stage별 요약이 단계 보고서 링크와 짧은 commit SHA 링크를 함께 사용
- PR 본문 `변경 내역`의 작업 문서 항목이 commit SHA 고정 URL과 `[파일명](URL)` 표시 형식을 사용
- PR 본문 작업 문서 항목에 raw GitHub blob URL, 상대 링크, `blob/publish/task{N}` 링크 없음
- PR 본문 `검증` 섹션이 `자동 검증`, `수동/시나리오 검증`, `CI/원격 검증`, `검증 한계` 구조를 따름
- PR 본문에 실행하지 않은 검증 체크리스트가 남아 있지 않고, 미수행 항목은 `검증 한계` 또는 `남은 리스크`로 분리됨

## 절대 하지 말 것

- 통합 검증 실패 상태에서 PR 생성
- merge 미완료 또는 미해결 충돌 상태에서 push나 PR 생성
- `local/task{N}` 브랜치를 원격에 직접 push (반드시 `publish/task{N}`로 명명)
- PR 생성 후 origin/main merge가 끝나지 않은 head를 push
- `--merge` 또는 `--rebase` merge 방식 사용
- `git rebase origin/main` 또는 `git pull --rebase`를 origin/main 동기화에 사용
- 작업지시자가 승인한 SHA와 현재 PR head가 다른 상태에서 merge
- 작업지시자 명시 지시 없이 Draft PR로 생성하거나 self-merge

## 호출 방법

- Codex: `$task-final-report` 또는 `/skills` 메뉴
- Claude Code: `/task-final-report`
