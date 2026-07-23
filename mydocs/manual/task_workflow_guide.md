# 타스크 진행 절차 매뉴얼

본 매뉴얼은 하이퍼-워터폴 방법론에서 타스크를 진행하는 절차, 타스크 번호와 커밋 메시지 명명 규칙, 작업 시간 결정 규칙, 승인 간주 조건을 정의한다. GitHub Issue를 받아 작업을 시작하거나 단계 종료, 최종 보고, PR 게시를 수행하기 전에 읽는다. 문서 폴더 위치는 `document_structure_guide.md`, 브랜치 세부 운용은 `git_workflow_guide.md`에서 다룬다.

## 핵심 용어

- **수행계획서**: 작업 목적, 범위, 예상 단계, 검증 계획을 정리하고 첫 승인 요청에 사용하는 문서.
- **구현계획서**: 승인된 수행계획을 실제 단계 단위로 나누고 각 단계의 산출물·검증·커밋 메시지를 정리한 문서.
- **단계별 완료보고서**: 한 단계가 끝났을 때 `mydocs/working/`에 남기는 `_stage{N}.md` 보고서.
- **최종 결과보고서**: 모든 단계가 끝난 뒤 `mydocs/report/`에 남기는 `_report.md` 보고서.
- **승인 간주 조건**: 작업지시자가 같은 스레드에서 다음 단계 진행을 명시한 경우에만 해당 단계 승인을 인정하는 기준.

## 문서 출력 형식

계획서, 단계 보고서, 최종 보고서, 외부 PR 검토 문서는 `mydocs/_templates/`의 중앙 템플릿을 기준으로 작성한다. Skill은 절차와 검증을 정의하고, 중앙 템플릿은 출력 형식을 정의한다. 둘이 어긋나면 같은 PR에서 함께 수정한다.

GitHub Issue와 Pull Request는 GitHub 플랫폼 산출물이다. 새 task 이슈는 `.github/ISSUE_TEMPLATE/task.yml`을 입력 프롬프트 형식으로 사용하고, PR 본문은 `.github/pull_request_template.md`를 출력 형식으로 사용한다.

PR 본문의 `검증` 섹션은 `.github/pull_request_template.md`의 `자동 검증`, `수동/시나리오 검증`, `CI/원격 검증`, `검증 한계` 구조를 따른다. 실행한 명령만 나열하지 않고 검증 결과와 근거를 함께 적으며, 실행하지 않은 검증은 표에 남기지 않고 `검증 한계` 또는 `남은 리스크`로 분리한다.

## 프레임워크 lifecycle 작업

Hyper-Waterfall 방법론 자체를 새 저장소에 설치하거나 기존 적용 저장소를 새 version으로 업데이트하는 작업은 먼저 framework lifecycle 판단을 거친다. 판단 기준과 일반 task 전환 규칙은 [`framework_lifecycle_guide.md`](framework_lifecycle_guide.md)를 따른다.

- 신규 적용 판단: `docs/agent-entrypoint.md`, `docs/lifecycle/adoption.md`, `templates/manifest.json`
- 기존 업데이트 판단: `docs/agent-entrypoint.md`, `docs/lifecycle/update.md`, `.hyper-waterfall/version.json`, 목표 GitHub Release/tag의 manifest, `docs/migrations/`
- 업데이트 PR 전환: `docs/lifecycle/update_pr.md`
- release/tag와 update protocol: [`release_update_protocol.md`](release_update_protocol.md)

Lifecycle 판단 결과가 승인되어 실제 파일 변경으로 넘어가면, 그때부터 이 매뉴얼의 일반 타스크 절차를 적용한다. 승인 전에는 manifest diff에 포함된 파일을 대상 저장소에 적용하지 않는다.

## 타스크 번호 관리

- **GitHub Issues**를 타스크 번호로 사용한다. 자동 채번으로 중복 방지.
- 새 타스크 등록: 이슈가 없는 작업은 [`task-register`](../skills/task-register/SKILL.md) Skill로 중복 이슈와 label을 확인하고 생성 전 승인을 받은 뒤 GitHub Issue를 만든다.
- 타스크 시작: 이미 생성된 이슈 번호가 있으면 [`task-start`](../skills/task-start/SKILL.md) Skill로 브랜치와 수행계획서를 만든다.
- 브랜치명: `local/task{issue번호}` (예: `local/task1`)
- PR 생성용 원격 브랜치명: `publish/task{issue번호}` (예: `publish/task1`)
- 커밋 메시지 규칙:
  - 기본형: `Task #{issue번호}: 내용`
  - 단계 커밋: `Task #{issue번호} Stage {N}: 내용`
  - 세부 하위 단계 허용: `Task #{issue번호} [Stage {N.M}]: 내용`
  - 단계 완료보고서 또는 최종 보고서와 함께 묶는 커밋: `Task #{issue번호} Stage {N} + 최종 보고서: 내용`
- merge commit subject: task PR은 `Task #{task}: {task 제목} (PR #{pr})`, release PR은 `Release: {version} (PR #{pr})`
- merge commit body: `요약 / 주요 변경 / 검증 / 추적`을 짧게 작성하며, 실행하지 않은 검증은 적지 않는다.
- 타스크 완료 시: PR 본문에 `Closes #번호`를 포함하고 PR merge 후 대상 Issue가 GitHub에 의해 자동 종료되었는지 확인한다. 자동 종료되지 않은 Issue는 수동으로 닫지 않고 원인과 후속 조치를 보고한다.

### `origin/main` 동기화 정책

- 새 작업 브랜치는 `git fetch origin` 직후 확인한 최신 `origin/main`에서 만든다.
- 진행 중인 작업 브랜치에서 `origin/main` merge는 작업지시자의 명시 요청이 있거나 진행이 불가능한 경우에만 수행한다.
- `git rebase origin/main`과 `git pull --rebase`는 동기화 표준으로 사용하지 않는다. 작업 브랜치의 예외적 `origin/main` merge와 최종 PR의 `--merge --match-head-commit` merge commit은 목적과 승인 경계가 다른 별도 절차다.

### Merge conflict 처리 기준

진행 중인 작업 브랜치에서 `origin/main` merge 예외가 발생하고 충돌이 생기면 [`git_workflow_guide.md`](git_workflow_guide.md)의 Semantic conflict resolution 기준을 먼저 적용한다.

- 충돌 해결 전 conflict inventory를 작성하고, 양쪽 변경이 해결하려던 이슈·단계 문서·주변 코드 또는 문서를 확인한다.
- `ours`, `theirs`, conflict marker 삭제, formatter 실행만으로 해결 완료 처리하지 않는다.
- 충돌 파일 밖의 callsite, import/export, 문서 링크, workflow 순서, 테스트 계약을 함께 대조한다.
- 충돌 해결 후에는 전체 검증 전에 충돌 계약을 직접 방어하는 targeted 검증을 실행한다.
- 단계 보고서에는 conflict inventory, resolution summary, targeted 검증 결과, 새 head 재승인 필요 여부를 남긴다.
- 의미 충돌을 판정하지 못했거나 targeted 검증이 실패하면 다음 단계, PR head 갱신, merge 승인 요청으로 진행하지 않는다.


### 저장소 로컬 정책 검증

문서 정책은 `scripts/`의 별도 해석기가 아니라 다음 `git grep` 검색과 수동 문맥 검토로 확인한다.

```bash
git grep -n -i -e "git fetch origin" -e "git merge origin/main" -e "merge commit" -e "squash" -e "rebase" -- AGENTS.md mydocs/manual mydocs/skills
git grep -n -i -e "git rebase origin/main" -e "git pull --rebase" -e "rebase.*origin/main" -e "origin/main.*rebase" -- AGENTS.md mydocs/manual mydocs/skills
```

첫 번째 결과에서 예외적 `origin/main` merge와 PR merge commit 구분을 확인하고, 두 번째 결과에서 `rebase`가 금지·오류 설명인지 활성 표준 절차인지 수동으로 판정한다. `mydocs/troubleshootings/`의 회귀 기록은 활성 절차 검사 대상에서 제외한다.

## 타스크 검증 서버 포트

타스크의 Next.js 개발·운영 서버를 검증할 때는 GitHub Issue 번호를 `N`이라고 하여
HTTP 포트를 `10000 + N`으로 계산한다. 계산한 포트는 두 서버 명령에 명시적으로
전달한다.

```bash
pnpm dev -p {포트}
pnpm start -p {포트}
```

타스크별 검증 기록에는 Issue 번호, 계산한 포트, 실행한 서버 종류(`dev` 또는 `start`),
HTTP 응답 확인 결과와 서버 종료 결과를 남긴다. 계산한 포트가 점유 중이면 Next.js가
다른 포트로 이동한 상태를 성공으로 인정하지 않는다. 점유 프로세스를 확인해 충돌을
해결하거나, 해결할 수 없으면 포트 충돌을 보고하고 검증을 중단한다.

이 규칙은 Next.js HTTP 서버에만 적용한다. 로컬 Supabase의 API·DB 포트는 별도의 자동
선택 규칙을 따르며, 이 규칙의 계산 대상이나 대체 대상이 아니다.

## 타스크 진행 절차

1. 이슈가 없는 작업은 `task-register`로 GitHub Issue 등록. 기존 이슈가 있으면 해당 번호 사용
2. 작업지시자가 지정한 이슈를 `task-start`로 시작하고, `git fetch origin` 직후 최신 `origin/main`을 기준으로 `local/task{issue번호}` 브랜치를 생성한 후 진행
3. 수행 전 수행계획서 작성 → 승인 요청
4. 구현 계획서 작성 (최소 3단계, 최대 6단계) → 승인 요청
5. 단계별 진행 시작
6. 각 단계 완료 후 단계별 완료보고서 작성 → 승인 요청
7. **단계별 완료보고서(`_stage{N}.md`)는 해당 단계 소스 커밋과 함께 타스크 브랜치에서 커밋한다.**
8. 승인 후 다음 단계 진행
9. 모든 단계 완료 시 최종 결과 보고서 작성 → 승인 요청
10. **최종 결과보고서(`_report.md`)를 타스크 브랜치에서 커밋한다. 최초 게시 전 반드시 `git status`로 미커밋 파일이 없는지 확인한다.**
11. 최초 게시 전 `git fetch origin`과 `git status --short`로 상태를 확인하고, clean working tree와 통합 검증 통과를 확인한다. 단순히 `origin/main`이 전진했다는 이유만으로 merge하지 않는다. 작업지시자가 명시 요청했거나 진행이 불가능한 경우에만 15번의 조건부 `origin/main` merge 절차로 진입한다.
12. `publish/task{issue번호}`로 최초 원격 push 후 `main` 대상 Open PR 생성
13. PR URL, 현재 head SHA, 검증 결과를 보고하고 작업지시자의 리뷰·merge 승인을 기다린다. 피드백이 있으면 `mydocs/feedback/`에 등록하고, 모든 테스트 통과와 피드백 없음도 명시한다.
14. merge 승인 후 현재 PR head가 승인된 SHA와 같은지, PR이 merge 가능한지, 필수 검증이 통과했는지 다시 확인한다.
15. 작업지시자가 명시 요청했거나 PR 상태 확인에서 충돌이 확인되거나 `gh pr merge`가 실제 충돌로 거부되면 `git fetch origin` 후 최신 `origin/main`을 `local/task{issue번호}`에 merge한다. 충돌 해결과 전체 검증 후 일반 push로 기존 `publish/task{issue번호}`를 갱신하고, 새 head SHA와 검증 결과를 보고해 merge 승인을 다시 확인한다. 충돌이 재발하면 이 단계를 반복한다. 단순히 `origin/main`이 전진했다는 이유만으로 게시된 PR head를 갱신하지 않는다.
16. 승인된 최신 head가 merge 가능하고 검증을 통과했을 때 `gh pr merge {PR번호} --merge --match-head-commit {승인된 head SHA} --subject "Task #{task번호}: {task 제목} (PR #{PR번호})" --body-file {merge body 파일}`로 merge commit 병합한다. 일반 `--force`, squash merge, rebase merge는 사용하지 않는다.
17. PR의 `MERGED` 상태, merge commit 결과 `mergeCommit`, `closingIssuesReferences`, 대상 Issue의 `CLOSED` 상태를 확인하고 결과를 보고한 뒤 타스크 절차를 종료한다. 대상 Issue가 자동 종료되지 않았으면 수동으로 닫지 않고 원인과 후속 조치를 보고한다.

## 작업 규칙

- 작업 시간의 시작과 종료는 작업지시자가 결정한다. 에이전트가 임의로 작업 종료를 제안하거나 시간을 한정하지 않는다.

## 승인 간주 조건

- 작업지시자가 같은 스레드에서 "계속 진행", "다음 단계 진행"처럼 명시 지시한 경우에만 해당 단계 승인으로 간주한다.

## FAQ / 흔한 실수

### 단계 검증이 실패했을 때

검증 실패 상태로 단계 보고서와 커밋을 만들지 않는다. 실패한 명령, 오류 요약, 수정 방향을 먼저 확인하고 같은 단계 안에서 회복한다. 단계 범위가 커져 계획서와 맞지 않게 되면 작업지시자에게 단계 재분할 또는 구현계획서 보정을 요청한다.

### 단계를 몇 개로 나눌지 애매할 때

기본은 3~6단계다. 한 단계는 한 번에 검증하고 보고할 수 있는 크기로 둔다. 공유 규칙 변경, 코드 변경, 문서/검증 정리처럼 위험도가 다른 작업은 단계로 분리하는 편이 추적하기 쉽다. 단순 문서 보강처럼 위험이 낮은 작업은 문서 단위로 단계를 나눌 수 있다.

### 단계 승인 없이 다음 단계 작업을 시작했을 때

즉시 멈추고 현재 변경 범위를 확인한다. 아직 커밋 전이면 변경을 분리해 현재 승인된 단계에 속하는 것만 남긴다. 이미 커밋했다면 작업지시자에게 상황을 보고하고 보정 커밋 또는 계획서 갱신 방향을 확인한다.

## SKILL 호출 표시 안내

하이퍼-워터폴 SKILL 절차를 적용할 때는 실제 절차 실행 전에 사용자에게 한 줄로 알린다. 이는 묵시 호출을 허용한다는 뜻이 아니라, 작업지시자의 명시 지시나 단계 승인에 따라 해당 절차를 적용한다는 사실을 투명하게 표시하는 안내다.

권장 형식:

- `task-register 스킬을 호출합니다.`
- `task-start 스킬을 호출합니다.`
- `task-stage-report 스킬을 호출합니다.`
- `task-final-report 스킬로 진행합니다.`
- `external-pr-review 스킬을 호출합니다.`

이 표시는 해당 하이퍼-워터폴 절차를 적용할 때 사용한다.

README의 "핵심 SKILL 상세" 표는 각 Skill의 사용자-facing 요약이고, 이 섹션은 실제 호출 표시 원칙이다. Skill 추가, 삭제, 이름 변경, 호출 시점 변경이 생기면 README 표와 이 섹션을 같은 PR에서 함께 확인한다.

문서 구조 정책 검토나 manual 문서 중립성 판단은 그 자체로 별도 SKILL 호출 표시 대상이 아니다. 그 판단 결과로 이슈 등록, 타스크 시작, 단계 종료 같은 core Skill 절차를 실행할 때만 해당 Skill 호출 표시를 사용한다.

`task-final-report`는 최종 보고서와 PR 본문 검증 구조를 맞추고, clean 상태·통합 검증을 확인한 뒤 Open PR을 게시하며, 작업지시자 요청 또는 실제 충돌이 발생한 경우에만 `origin/main` merge·재검증·정상 push·승인 재확인을 반복해 merge commit 완료까지 확인하는 절차다.

설치·업데이트 lifecycle 판단 자체는 별도 하이퍼-워터폴 절차 호출 표시 대상이 아니다. 다만 그 결과로 GitHub Issue를 등록하거나 타스크를 시작하면 `task-register`, `task-start` 등 실제로 적용하는 core Skill의 호출 표시 원칙을 따른다.

## 관련 매뉴얼

- [`document_structure_guide.md`](document_structure_guide.md): 수행계획서, 단계 보고서, 최종 보고서 위치, 파일명, 중앙 템플릿 정책.
- [`git_workflow_guide.md`](git_workflow_guide.md): `local/taskN`, `publish/taskN`, `main` 브랜치 운용과 PR 게시.
- [`framework_lifecycle_guide.md`](framework_lifecycle_guide.md): 신규 적용, 기존 업데이트, 업데이트 PR 전환 기준.
- [`release_update_protocol.md`](release_update_protocol.md): release/tag와 update protocol.
- [`agent_code_hyperfall_rule_conflict.md`](agent_code_hyperfall_rule_conflict.md): 하이퍼-워터폴 규칙과 에이전트 기본 동작이 충돌하는 지점.
