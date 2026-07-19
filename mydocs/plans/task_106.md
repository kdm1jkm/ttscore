# 수행계획서

GitHub Issue: [#106](https://github.com/kdm1jkm/ttscore/issues/106)

## 목적

하이퍼-워터폴에서 공유 날짜 파일인 `mydocs/orders/{yyyymmdd}.md`를 작업 상태
추적의 필수 산출물에서 제거한다. 앞으로 작업 상태는 GitHub Issue, 수행계획서,
단계 보고서, 최종 결과보고서, PR을 기준으로 확인한다.

기존 `mydocs/orders/`의 날짜별 오늘할일 기록과 폴더 안내·템플릿·todo Skill도
삭제해 동일한 파일을 여러 워크트리가 수정하면서 발생하는 merge conflict 경로를
없앤다. 계획서·단계 보고서·최종 결과보고서 자체는 과거 작업 이력으로 보존한다.

## 배경

현재 절차는 task 시작, 단계 전환, 최종 보고, PR merge 후 정리에서 같은 날짜의
`mydocs/orders/{yyyymmdd}.md`를 반복 수정한다. 워크트리별 task 브랜치를 사용해도
공유 날짜 파일은 여러 브랜치에 동시에 변경되어 충돌 hotspot이 된다.

오늘할일에 기록되는 상태와 완료 시각은 Issue, 계획서, 단계 보고서, 최종 보고서,
PR에 중복되며, 후속 작업자가 확인해야 할 상세 근거는 이미 다른 산출물에 있다.

## 범위

### 포함

- `AGENTS.md`의 오늘할일 필수 절차 제거
- 하이퍼-워터폴 매뉴얼의 오늘할일·orders 전제와 절차 갱신
- `task-register`, `task-start`, `task-final-report`, `pr-merge-cleanup`의
  오늘할일 생성·갱신·확인 단계 제거
- `todo` Skill과 오늘할일 템플릿 제거
- 기존 `mydocs/orders/*.md` 날짜별 기록과 `mydocs/orders/README.md` 제거
- 활성 문서에서 삭제된 산출물 경로를 요구하는 참조 정리
- 계획서·단계 보고서·최종 결과보고서의 기존 내용 보존 여부 검증

### 제외

- 기존 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` 문서의 대량 재작성
- 기존 계획서·단계 보고서·최종 결과보고서의 작업 이력 삭제
- 제품 소스, 테스트 코드, 런타임 동작 변경
- PR merge 시 Issue 자동 종료를 다루는 Issue #105의 범위 변경

## 설계 방향

- 오늘할일은 새로운 작업 절차에서 생성하지 않으며, 과거 오늘할일 파일도 보존하지
  않는다.
- Issue 번호와 PR을 작업 식별자로 사용하고, 계획서는 작업 전 합의, 단계 보고서는
  단계별 검증, 최종 보고서는 완료 결과와 통합 검증의 기준으로 유지한다.
- 과거 계획서·단계 보고서·최종 보고서의 본문은 보존한다. 삭제 대상은 오늘할일
  산출물과 그것을 생성·관리하는 규정·템플릿·Skill로 한정한다.
- Issue #105가 `pr-merge-cleanup`을 수정 중이므로 해당 파일의 변경은 #105의
  Issue 자동 종료 범위를 보존하면서 충돌 없이 통합할 수 있게 분리한다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서를 변경하지
않고, 저장소의 내부 운영 매뉴얼과 작업 산출물 규칙만 변경한다. 따라서 공식 제품
문서 루트 판단은 해당 없음이며 `AGENTS.md`, `mydocs/manual/`, `mydocs/skills/`,
`mydocs/_templates/`에 반영한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| 해당 없음 | 공식 제품 문서 | 사용자·기여자 | 해당 없음 | `mydocs/manual/` | 제품 계약이나 사용자 안내가 아닌 내부 운영 규칙 변경이다. |
| 운영 매뉴얼·Skill | 운영 규칙 | 에이전트·내부 작업자 | `AGENTS.md`, `mydocs/manual/`, `mydocs/skills/` | `docs/` | 현재 저장소가 하이퍼-워터폴 운영 규칙과 Skill의 기준 위치로 선택한 경로다. |

## 예상 변경 파일

삭제:

- `mydocs/orders/*.md`
- `mydocs/orders/README.md`
- `mydocs/_templates/orders.md`
- `mydocs/skills/todo/SKILL.md`

수정:

- `AGENTS.md`
- `mydocs/manual/agent_code_hyperfall_rule_conflict.md`
- `mydocs/manual/document_structure_guide.md`
- `mydocs/manual/framework_lifecycle_guide.md`
- `mydocs/manual/release_update_protocol.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/README.md`
- `mydocs/skills/README.md`
- `mydocs/skills/task-register/SKILL.md`
- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`
- `mydocs/_templates/task_plan.md`
- 필요 시 `mydocs/tech/README.md`

이번 task 산출물:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_106.md`
- `mydocs/plans/task_106_impl.md`
- `mydocs/working/task_106_stage{N}.md`
- `mydocs/report/task_106_report.md`

## 잠정 단계

- **Stage 1 — 활성 절차와 문서 계약 갱신**
  - task 시작·최종 보고·merge cleanup·관련 매뉴얼에서 오늘할일 의존성을 제거한다.
  - Issue, 계획서, 단계 보고서, 최종 보고서, PR 추적 흐름이 대체 기준으로 일관되는지 확인한다.
- **Stage 2 — 오늘할일 산출물과 전용 Skill 제거**
  - 과거 날짜별 `orders` 파일, 폴더 README, 오늘할일 템플릿, `todo` Skill을 삭제한다.
  - 계획서·단계 보고서·최종 보고서 본문은 보존되는지 확인한다.
- **Stage 3 — 잔여 참조 정리와 통합 검증**
  - 활성 문서의 잔여 orders·오늘할일 지시를 검색하고 정리한다.
  - 문서 diff, 삭제 목록, 작업 추적 흐름을 종합 검증한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -i "오늘할일|오늘 할일|mydocs/orders|orders/" AGENTS.md mydocs/manual mydocs/skills mydocs/_templates/task_plan.md`
  - Issue·계획서·단계 보고서·최종 결과보고서·PR을 통한 대체 추적 흐름을 문서 교차 검토한다.
- Stage 2
  - `Test-Path`와 `git status --short`로 지정된 orders 파일·템플릿·todo Skill 삭제를 확인한다.
  - `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`의 기존 파일이 삭제되지 않았는지 확인한다.
- Stage 3
  - 활성 규칙에 남은 오늘할일 생성·갱신·확인 지시가 없는지 `rg`로 확인한다.
  - `git diff --check`를 실행한다.

### 통합 검증

- 신규 task 시작·단계 보고·최종 보고·merge cleanup 절차가 오늘할일 파일 없이 이어진다.
- `mydocs/orders/`의 기존 날짜별 기록과 전용 지원 파일이 삭제된다.
- 계획서·단계 보고서·최종 결과보고서의 과거 작업 기록은 보존된다.
- PR 준비 전 `git status --short`가 비어 있다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **기존 문서의 삭제 경로 참조**: 과거 계획서·보고서에 오늘할일 경로가 남아 있을 수
  있다. 과거 산출물 본문은 보존하되 활성 규정과 신규 작업 경로에서만 해당 참조를 제거한다.
- **Issue #105와 파일 중첩**: `pr-merge-cleanup`을 함께 수정하므로 #105의 변경 내용을
  보존하고 최신 main rebase 단계에서 충돌을 재검증한다.
- **작업 상태 복원 방식 변경**: 날짜별 요약이 사라지므로 Issue·계획서·단계 보고서·최종
  보고서의 상태·승인·검증 기록을 빠짐없이 유지한다.

## 승인 요청 사항

- 오늘할일 파일을 신규·과거 기록까지 모두 제거하는 범위
- 계획서·단계 보고서·최종 결과보고서의 기존 작업 이력은 보존하는 범위
- Issue #105와 겹치는 `pr-merge-cleanup` 변경을 분리·통합하는 방향

승인되면 `task_106_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
