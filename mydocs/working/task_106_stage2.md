# 단계 보고서

GitHub Issue: [#106](https://github.com/kdm1jkm/ttscore/issues/106)
구현계획서: [`task_106_impl.md`](../plans/task_106_impl.md)
Stage: 2

## 단계 목적

활성 절차에서 이미 제거한 오늘할일 체계에 맞춰 과거 날짜별 `orders` 기록과
오늘할일 템플릿·전용 `todo` Skill을 실제 저장소에서 제거한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/orders/.gitkeep` | 더 이상 유지하지 않는 orders 폴더 표식 삭제 |
| `mydocs/orders/20260714.md` | 과거 오늘할일 기록 삭제 |
| `mydocs/orders/20260715.md` | 과거 오늘할일 기록 삭제 |
| `mydocs/orders/20260716.md` | 과거 오늘할일 기록 삭제 |
| `mydocs/orders/20260717.md` | 과거 오늘할일 기록 삭제 |
| `mydocs/orders/20260718.md` | 과거 오늘할일 기록 삭제 |
| `mydocs/orders/20260719.md` | 현재 task 시작 행을 포함한 오늘할일 기록 삭제 |
| `mydocs/orders/README.md` | orders 폴더 규칙 문서 삭제 |
| `mydocs/_templates/orders.md` | 오늘할일 중앙 템플릿 삭제 |
| `mydocs/skills/todo/SKILL.md` | 오늘할일 작성·갱신 전용 Skill 삭제 |

## 본문 변경 정도 / 본문 무손실 여부

사용자 승인 범위에 따라 과거 오늘할일 기록은 보존하지 않고 삭제했다. 계획서,
단계 보고서, 최종 결과보고서의 기존 파일과 본문은 삭제·재작성하지 않았다.
오늘할일 파일을 추적하기 위한 빈 폴더 표식 `.gitkeep`도 함께 제거했다.

## 검증 결과

실행 명령:

```bash
Test-Path mydocs/orders
Test-Path mydocs/_templates/orders.md
Test-Path mydocs/skills/todo/SKILL.md
rg --files mydocs/plans mydocs/working mydocs/report | Measure-Object
git diff --check
```

결과:

- OK — 날짜별 `mydocs/orders` 파일, README, 템플릿, `todo` Skill의 `Test-Path`가
  모두 `False`가 됐다.
- OK — orders 폴더는 빈 상태가 되어 물리적으로 제거했고, 새 Stage 2 보고서를
  포함한 계획·단계·최종 보고서 산출물은 203개로 확인됐다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 과거 계획서·단계 보고서·최종 보고서에는 삭제된 오늘할일 경로가 역사적 기록으로
  남아 있다. Stage 3에서 활성 문서와 과거 기록을 구분해 잔여 참조를 검토한다.

## 다음 단계 영향

- Stage 3은 활성 규정·Skill·템플릿에 남은 오늘할일 요구가 없는지 재확인한다.
- 기존 작업 산출물의 보존 상태와 Issue·계획서·단계 보고서·최종 보고서·PR 추적
  흐름을 통합 검증한다.

## 승인 요청

- Stage 2의 과거 오늘할일 기록과 전용 지원 파일 삭제 결과를 승인하고 Stage 3으로 진행한다.
