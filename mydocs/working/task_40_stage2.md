# Stage 2 완료 보고서 - 운영 매뉴얼과 문서 템플릿 구성

GitHub Issue: [#40](https://github.com/kdm1jkm/ttscore/issues/40)
구현계획서: [`task_40_impl.md`](../plans/task_40_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 Issue 기반 타스크 식별과 문서 위치 정책을 Hyper-Waterfall 운영 매뉴얼, 중앙 템플릿과 산출물 폴더 전체에 적용한다. 제품 문서와 내부 운영 문서를 분리하면서 계획·검증·보고·PR 절차가 같은 파일명 계약을 사용하게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/_templates/**` | 계획, 구현계획, 단계·최종 보고, 피드백, 기술 조사와 외부 PR 검토용 중앙 템플릿 12개 |
| `mydocs/manual/**` | 문서 구조, 타스크·Git·PR 흐름, lifecycle과 에이전트 충돌 규칙을 다루는 한국어 매뉴얼 11개 |
| `mydocs/orders/README.md` | 날짜별 단일 작업 표와 상태 기록 위치 정의 |
| `mydocs/plans/README.md` | `task_{issue}.md`, `task_{issue}_impl.md` 계획 산출물 위치 정의 |
| `mydocs/working/README.md` | `task_{issue}_stage{N}.md` 단계 보고서 위치 정의 |
| `mydocs/report/README.md` | `task_{issue}_report.md` 최종 보고서 위치 정의 |
| `mydocs/feedback/README.md`, `mydocs/tech/README.md`, `mydocs/troubleshootings/README.md` | 지원 문서의 역할과 파일명 정의 |
| `mydocs/pr/README.md` | 외부 PR 검토 산출물 위치 정의 |
| 각 산출물 하위 디렉터리 `.gitkeep` | 빈 작업 디렉터리를 Git에서 보존 |
| `mydocs/orders/20260714.md` | Stage 2 완료와 승인 대기 상태 반영 |

## 본문 변경 정도 / 본문 무손실 여부

Hyper-Waterfall v0.3.0 한국어 locale 템플릿을 기준으로 TTScore 저장소 정보와 `main` 브랜치를 치환했다. 프로젝트에 없는 버전 기반 상위 분류 절차는 제거하고 모든 내부 타스크 파일명을 GitHub Issue 번호 기반으로 변경했다.

오늘할일은 별도 상위 구획 없이 하나의 `작업` 표로 단순화했다. 제품 문서 위치를 새로 만들지 않았으며 `mydocs/manual`은 에이전트 운영 절차만 담도록 원본 경계를 유지했다.

## 검증 결과

실행 명령:

```powershell
rg -n "task_[m]" AGENTS.md .github mydocs
rg -n "\{BASE_BRANCH\}|\{RELEASE_BRANCH\}|\{REPO_NAME\}|\{REPO_SLUG\}|\{PR_TEMPLATE_PATH\}" mydocs
Test-Path mydocs/_templates/task_plan.md
Test-Path mydocs/_templates/task_impl_plan.md
Test-Path mydocs/_templates/stage_report.md
Test-Path mydocs/_templates/final_report.md
Test-Path mydocs/manual/document_structure_guide.md
Test-Path mydocs/manual/task_workflow_guide.md
git diff --check
```

결과:

- OK: 제거된 상위 분류 용어와 이전 파일명 패턴 참조 0건
- OK: 저장소별 치환 대상 placeholder 0건
- OK: 필수 Stage 2 경로 12개 모두 존재
- OK: 중앙 템플릿 12개, 운영 매뉴얼 11개 확인
- OK: `git diff --check` 경고 없음

## 잔여 위험

- 운영 매뉴얼이 참조하는 Hyper-Waterfall 스킬은 Stage 3에서 커밋해야 링크가 완성된다.
- upstream 업데이트 시 프로젝트별 Issue 전용 파일명과 단일 오늘할일 표 정책을 다시 병합해야 한다.

## 다음 단계 영향

- Stage 3은 `mydocs/skills`를 단일 스킬 원본으로 구성하고 Codex·Claude Code 탐색 경로를 연결한다.
- Stage 3에서 task 관련 스킬이 이번 Stage의 `task_{issue}` 파일명과 단일 작업 표 계약을 따르는지 재검증한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 스킬 통합과 전체 적용 검증으로 진행한다.
