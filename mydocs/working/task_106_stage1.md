# 단계 보고서

GitHub Issue: [#106](https://github.com/kdm1jkm/ttscore/issues/106)
구현계획서: [`task_106_impl.md`](../plans/task_106_impl.md)
Stage: 1

## 단계 목적

오늘할일 파일을 작업 lifecycle의 필수 산출물로 다루던 활성 운영 규칙과 Skill을
Issue·계획서·단계 보고서·최종 보고서·PR 중심의 추적 흐름으로 전환한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `AGENTS.md` | 기본 task 흐름에서 오늘할일 단계를 제거했다. |
| `mydocs/manual/agent_code_hyperfall_rule_conflict.md` | 충돌 규칙의 기본 흐름을 갱신했다. |
| `mydocs/manual/document_structure_guide.md` | orders 폴더·파일명·템플릿·상세 규칙 항목을 제거했다. |
| `mydocs/manual/framework_lifecycle_guide.md` | lifecycle task 시작 산출물에서 오늘할일을 제거했다. |
| `mydocs/manual/release_update_protocol.md` | 최종 보고 커밋 메시지에서 오늘할일 완료 처리를 제거했다. |
| `mydocs/manual/task_workflow_guide.md` | task 시작·최종 보고·merge cleanup 흐름과 호출 목록을 갱신했다. |
| `mydocs/manual/README.md` | 매뉴얼에서 오늘할일 상태표 항목을 제거했다. |
| `mydocs/skills/task-register/SKILL.md` | task-start 전달 설명과 금지 항목을 갱신했다. |
| `mydocs/skills/task-start/SKILL.md` | 오늘할일 생성·커밋·검증 절차를 제거했다. |
| `mydocs/skills/task-final-report/SKILL.md` | 오늘할일 갱신·커밋·검증과 관련 번호를 제거했다. |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | merge 후 오늘할일 확인 단계를 제거했다. |
| `mydocs/_templates/task_plan.md` | task 산출물 목록에서 오늘할일 파일을 제거했다. |
| `mydocs/tech/README.md` | 기술 조사 폴더 금지 항목에서 오늘할일 상태표를 제거했다. |

## 본문 변경 정도 / 본문 무손실 여부

운영 규칙과 Skill의 오늘할일 관련 절차만 삭제·대체했다. 제품 문서와 기존
`mydocs/plans/`, `mydocs/working/`, `mydocs/report/`의 과거 작업 산출물은 변경하지
않았다. `task-final-report`의 단계 번호와 재검증 참조는 오늘할일 단계 제거에 맞춰
연속되도록 조정했다.

## 검증 결과

실행 명령:

```bash
rg -n -i "오늘할일|오늘 할일|mydocs/orders|orders/|todo Skill" AGENTS.md mydocs/manual mydocs/skills/task-register mydocs/skills/task-start mydocs/skills/task-final-report mydocs/skills/pr-merge-cleanup mydocs/_templates/task_plan.md mydocs/tech/README.md
git diff --check
```

결과:

- OK — 활성 규정·관련 Skill·계획서 템플릿·기술 조사 README 검색에서 오늘할일 관련
  참조가 없었다. `rg`의 no-match 결과를 성공 조건으로 확인했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 과거 날짜별 `mydocs/orders/*.md`, 폴더 README, 템플릿, `todo` Skill은 아직 남아
  있으며 Stage 2에서 삭제해야 한다.
- 과거 계획서·단계 보고서·최종 보고서에는 오늘할일 경로가 기록으로 남아 있다.

## 다음 단계 영향

- Stage 2는 활성 절차가 이미 오늘할일을 요구하지 않는 상태에서 기존 날짜별 파일과
  전용 지원 파일을 삭제한다.
- 현재 task 시작 과정에서 추가한 `mydocs/orders/20260719.md`의 #106 행도 Stage 2
  삭제 대상에 포함된다.

## 승인 요청

- Stage 1 산출물과 활성 절차 전환 결과를 승인하고 Stage 2로 진행한다.
