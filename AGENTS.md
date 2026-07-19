# AGENTS.md

본 저장소에서 작업하는 모든 코딩 에이전트(Codex, Claude Code 등)가 따르는 운영 규칙이다. 매 턴 시스템 프롬프트로 적재되므로 항상 필요한 정책, 제약, 인덱스만 두고 절차 상세는 매뉴얼과 SKILL로 분리한다.

## 프로젝트 개요

TTScore는 탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면 현황표와 순위를 실시간으로 공유하는 Next.js 애플리케이션이다.

## 하이퍼-워터폴 핵심 규칙

이 프로젝트는 **하이퍼-워터폴** 방법론을 적용한다. 에이전트의 기본 동작과 충돌할 수 있으므로 반드시 숙지한다. 상세: [`agent_code_hyperfall_rule_conflict.md`](mydocs/manual/agent_code_hyperfall_rule_conflict.md).

- 소스 수정 전 반드시 작업지시자 승인을 요청한다.
- 작업은 GitHub Issue 기준으로 추적한다.
- 새 기능, 버그 수정, 구조 변경은 `이슈 -> 브랜치 -> 계획서 -> 구현 -> 검증 -> 최종 보고서 -> PR` 순서를 생략하지 않는다.
- `origin/main` 동기화는 `git fetch origin` 후 `git merge origin/main`을 표준으로 한다. 새 작업 브랜치는 fetch 직후의 `origin/main`에서 만들고, 진행 중인 브랜치 최신화와 최초 게시 전 통합에도 merge를 사용하며 rebase로 대체하지 않는다. 작업 브랜치 merge와 최종 PR의 squash merge는 별도 절차로 구분한다.
- 각 단계 완료 후 승인 없이 다음 단계로 진행하지 않는다.
- 범위가 불명확하거나 기존 작업과 충돌할 가능성이 있으면 먼저 확인한다.
- 사용자나 다른 작업자가 만든 변경은 되돌리지 않는다.
- Issue 상태는 PR 본문에 연결된 closing keyword에 따라 PR merge 후 GitHub가 자동 종료한 결과로만 완료 처리한다. 자동 종료되지 않은 Issue는 수동으로 상태를 변경하지 않고 원인과 후속 조치를 보고한다.
- 문서 수정은 기존 내용을 먼저 읽고 필요한 부분만 수정하며, 불가피할 때만 내용을 추가한다.
- 제품, 사용자, 기여자, 외부 통합, API, 아키텍처, 로드맵 문서를 생성, 이동, 수정할 때는 수행계획서에 문서 위치 판단을 기록하고 승인받는다.
- `mydocs/manual`은 대상 프로젝트 제품 문서 위치가 아니다. 공식 문서 루트(`docs/`, `specs/`, `site/`, `website/`, `adr/` 등)는 별도 task에서 명시적으로 선택한다.
- 작업 완료 후 다음 작업에 필요하지 않은 로컬 및 원격 부산물은 정리한다.
- PR merge와 대상 Issue의 자동 종료 상태를 확인한 후에는 `worktrunk`의 `wt remove local/task{번호} --foreground`로 대상 작업 worktree와 `local/task{번호}` 브랜치를 정리한다. `publish/task{번호}`는 GitHub 정책에 따라 PR merge 후 자동 삭제되므로 직접 삭제하지 않는다. 대상이 아닌 작업 폴더와 분리 worktree 디렉터리는 삭제하지 않는다.

**승인 간주 조건**: 작업지시자가 같은 스레드에서 "계속 진행", "다음 단계 진행"처럼 명시 지시한 경우에만 해당 단계 승인으로 간주한다.

## 명명 규칙

- 브랜치: `local/task{이슈번호}`(작업), `publish/task{이슈번호}`(`main` 대상 PR 게시용)
- 커밋 메시지:
  - 기본형: `Task #{번호}: 내용`
  - 단계: `Task #{번호} Stage {N}: 내용`
  - 하위 단계: `Task #{번호} [Stage {N.M}]: 내용`
  - 보고서 묶음: `Task #{번호} Stage {N} + 최종 보고서: 내용`
- 문서 파일명: `task_{이슈번호}{_impl|_stage{N}|_report}?.md`. 상세: [`document_structure_guide.md`](mydocs/manual/document_structure_guide.md)
- 모든 문서는 이 저장소에 선택된 Hyper-Waterfall locale인 한국어로 작성한다.

## 핵심 강제 규칙 (변경 전 매뉴얼 확인 필수)

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

### Local server workflow

- 검증 중 로컬 개발 서버를 시작해도 되지만 작업 완료 후 실행 상태로 남겨 두지 않는다.

## 필수 참조 문서

- [`README.md`](README.md) - 프로젝트 개요, 초기 설정, 빌드
- [`mydocs/manual/document_structure_guide.md`](mydocs/manual/document_structure_guide.md) - `mydocs/` 폴더 역할, 문서 파일명, 외부 PR 폴더 정책, Skills 위치 정책
- [`mydocs/manual/task_workflow_guide.md`](mydocs/manual/task_workflow_guide.md) - task 진행 단계, 커밋 메시지 규칙, 작업 시간 규칙
- [`mydocs/manual/git_workflow_guide.md`](mydocs/manual/git_workflow_guide.md) - 브랜치 정책, Git 흐름, 메인테이너 및 기여자 워크플로
- [`mydocs/manual/pr_process_guide.md`](mydocs/manual/pr_process_guide.md) - 내부 및 외부 PR 처리 절차
- [`mydocs/manual/agent_code_hyperfall_rule_conflict.md`](mydocs/manual/agent_code_hyperfall_rule_conflict.md) - 하이퍼-워터폴과 에이전트 기본 동작 충돌 규칙

## Agent Skills

하이퍼-워터폴 절차의 정형 시점은 SKILL로 분리한다. 진실 원천은 `mydocs/skills/`이며, Codex(`.agents/skills`)와 Claude Code(`.claude/skills`)는 심볼릭 링크로 동일 본문을 인식한다. 상세: [`document_structure_guide.md`](mydocs/manual/document_structure_guide.md)의 "Agent Skills 위치 정책".

## 작업 규칙

- 작업 시간의 시작과 종료는 작업지시자가 결정한다. 에이전트가 임의로 작업 종료를 제안하거나 시간을 한정하지 않는다.
- 채팅에서 이 저장소의 Markdown 파일을 안내할 때는 상대 경로를 사용하는 Markdown 링크로 제공한다. 예: `[운영 규칙](AGENTS.md)`, `[단계 보고서](mydocs/working/task_40_stage1.md)`.
