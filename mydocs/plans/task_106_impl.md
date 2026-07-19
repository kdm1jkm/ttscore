# 구현계획서

수행계획서: [`task_106.md`](task_106.md)
GitHub Issue: [#106](https://github.com/kdm1jkm/ttscore/issues/106)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 활성 절차와 문서 계약 갱신 | `AGENTS.md`, `mydocs/manual/`, `mydocs/skills/`, `mydocs/_templates/task_plan.md` | 활성 규정에서 orders·오늘할일 의존성 제거 여부 검색 |
| 2 | 오늘할일 산출물과 전용 지원 파일 제거 | `mydocs/orders/`, `mydocs/_templates/orders.md`, `mydocs/skills/todo/` | 지정 파일 삭제와 계획·단계·최종 보고서 보존 확인 |
| 3 | 잔여 참조 정리와 통합 검증 | 활성 문서 전체, Stage 보고서 | 활성 참조 검색·diff 점검·작업 추적 흐름 교차 검토 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵
문서는 변경하지 않고, 저장소 내부 운영 규칙은 `AGENTS.md`, `mydocs/manual/`,
`mydocs/skills/`, `mydocs/_templates/`에 반영한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 운영 규칙 | `AGENTS.md`, `mydocs/manual/` | `AGENTS.md`, `mydocs/manual/` | OK | 내부 운영 절차의 기준 위치다. |
| Agent Skill | `mydocs/skills/` | `mydocs/skills/` | OK | Codex·Claude Code가 공유하는 Skill 진실 원천이다. |
| 문서 템플릿 | `mydocs/_templates/` | `mydocs/_templates/` | OK | 작업 산출물 형식의 중앙 위치다. |
| 과거 작업 산출물 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | 기존 파일 보존 | OK | 오늘할일 파일만 삭제하고 작업 이력은 보존한다. |

## Stage 1 — 활성 절차와 문서 계약 갱신

### 산출물

수정:

- `AGENTS.md`
- `mydocs/manual/agent_code_hyperfall_rule_conflict.md`
- `mydocs/manual/document_structure_guide.md`
- `mydocs/manual/framework_lifecycle_guide.md`
- `mydocs/manual/release_update_protocol.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/README.md`
- `mydocs/skills/task-register/SKILL.md`
- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`
- `mydocs/_templates/task_plan.md`
- 필요 시 `mydocs/tech/README.md`

### 변경 내용

- 핵심 lifecycle에서 `이슈 -> 브랜치 -> 오늘할일 -> 계획서`를
  `이슈 -> 브랜치 -> 계획서`로 변경한다.
- `task-register`와 `task-start`에서 오늘할일 생성·커밋·검증을 제거한다.
- `task-final-report`와 `pr-merge-cleanup`에서 오늘할일 갱신·확인을 제거한다.
- 문서 구조 매뉴얼과 템플릿 산출물 목록에서 오늘할일을 활성 산출물로 취급하지 않는다.
- Issue·계획서·단계 보고서·최종 보고서·PR을 상태·검증·추적의 기준으로 명시한다.

### 검증

```bash
rg -n -i "오늘할일|오늘 할일|mydocs/orders|orders/" AGENTS.md mydocs/manual mydocs/skills mydocs/_templates/task_plan.md
git diff --check
```

검증 결과는 활성 파일에 남은 참조가 의도된 제거·역사 보존 설명뿐인지 확인하는 데 사용한다.

### 커밋

```text
Task #106 Stage 1: 오늘할일 없는 작업 절차로 갱신
```

## Stage 2 — 오늘할일 산출물과 전용 지원 파일 제거

### 산출물

삭제:

- `mydocs/orders/20260714.md`
- `mydocs/orders/20260715.md`
- `mydocs/orders/20260716.md`
- `mydocs/orders/20260717.md`
- `mydocs/orders/20260718.md`
- `mydocs/orders/20260719.md`
- `mydocs/orders/README.md`
- `mydocs/_templates/orders.md`
- `mydocs/skills/todo/SKILL.md`

### 변경 내용

- 과거 날짜별 오늘할일 기록을 모두 삭제한다.
- 오늘할일 폴더 안내, 중앙 템플릿, 전용 Skill을 삭제한다.
- `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`의 기존 산출물은 삭제하거나
  대량 재작성하지 않는다.

### 검증

```bash
Test-Path mydocs/orders
Test-Path mydocs/_templates/orders.md
Test-Path mydocs/skills/todo/SKILL.md
rg --files mydocs/plans mydocs/working mydocs/report | Measure-Object
git diff --check
```

`mydocs/orders`는 Git에서 추적 파일이 없어져 디렉터리 자체가 남지 않을 수 있으며,
계획·단계·최종 보고서 파일 수가 Stage 시작 전보다 줄지 않아야 한다.

### 커밋

```text
Task #106 Stage 2: 오늘할일 기록과 전용 지원 파일 제거
```

## Stage 3 — 잔여 참조 정리와 통합 검증

### 산출물

수정:

- Stage 1에서 누락된 활성 운영 문서·Skill·템플릿 참조
- `mydocs/working/task_106_stage3.md`

검증:

- `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` 기존 산출물 보존 목록
- 작업 추적 기준의 Issue·계획서·단계 보고서·최종 보고서·PR 일관성 확인

### 변경 내용

- 활성 문서에서 오늘할일 생성·갱신·완료 확인을 요구하는 잔여 문구를 제거한다.
- 과거 보고서에 남은 오늘할일 경로·완료 기록은 작업 이력으로 보존하고, 활성 절차의
  요구사항으로 오인되지 않도록 분류한다.
- `task_106`의 수용 기준과 계획서·구현계획서의 범위를 대조한다.

### 검증

```bash
rg -n -i "오늘할일|오늘 할일|mydocs/orders|orders/|todo Skill" AGENTS.md mydocs/manual mydocs/skills mydocs/_templates
rg -l -i "오늘할일|오늘 할일|mydocs/orders|orders/" mydocs/plans mydocs/working mydocs/report | Measure-Object
git diff --check
git status --short
```

활성 경로 검색 결과에는 오늘할일을 새로 요구하는 절차가 없어야 하며, 과거 산출물의
참조는 보존 대상임을 확인한다. 최종 단계의 작업 트리는 Stage 보고서 커밋 직전에 clean이어야 한다.

### 커밋

```text
Task #106 Stage 3: 오늘할일 제거 통합 검증과 잔여 참조 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 활성 문서의 잔여 참조와 과거 보고서의 보존 참조를 구분한다.
- Issue #105와 중첩되는 `pr-merge-cleanup` 변경은 해당 task의 자동 종료 규칙을 보존한다.

## 커밋

- 구현계획서 작성 커밋: `Task #106: 구현계획서 작성`
- 각 Stage는 단계 산출물과 `mydocs/working/task_106_stage{N}.md`를 하나의 커밋으로 묶는다.
- 커밋 메시지는 위 Stage별 형식을 사용한다.

## 단계 의존성

- Stage 1은 오늘할일을 참조하는 활성 절차의 새 기준을 확정한다.
- Stage 2는 Stage 1에서 기준을 제거한 뒤 실제 날짜별 파일·템플릿·Skill을 삭제한다.
- Stage 3은 Stage 2의 삭제와 기존 작업 기록 보존을 함께 확인한다.

## 위험과 대응

- **문서 간 잔여 참조**: 활성 경로와 과거 산출물 경로를 별도 검색해 과거 이력은 보존하고
  신규 절차만 정리한다.
- **Issue #105와 파일 중첩**: Stage 1에서 `pr-merge-cleanup`의 Issue 자동 종료 문구를
  보존하면서 오늘할일 단계만 제거하고, 최종 rebase에서 다시 확인한다.
- **현재 task 시작 행 삭제**: Stage 2에서 `mydocs/orders/20260719.md`를 삭제해 시작
  산출물도 제거하며, 이후 상태는 Issue #106과 단계 보고서로 추적한다.

## 승인 요청 사항

- Stage 1~3의 산출물·검증 명령·커밋 메시지
- 오늘할일 과거 기록과 전용 지원 파일의 삭제
- 계획서·단계 보고서·최종 보고서 본문 보존
