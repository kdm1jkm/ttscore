# Hyper-Waterfall 방법론 적용 수행계획서

GitHub Issue: [#40](https://github.com/kdm1jkm/ttscore/issues/40)

## 목적

TTScore 저장소에 Hyper-Waterfall v0.3.0 한국어 운영 체계를 적용한다. 에이전트 작업을 GitHub Issue, 승인된 계획, 단계별 검증과 보고, PR 순서로 추적할 수 있게 하고 Codex와 Claude Code가 동일한 스킬 원본을 사용하게 한다.

TTScore는 별도 버전 또는 릴리스 단위로 작업을 묶지 않는 웹 프로젝트이므로 Hyper-Waterfall 원본의 상위 분류 의존성을 제거한다. 모든 내부 타스크 산출물은 GitHub Issue 번호만으로 식별한다.

## 배경

기존 [#40](https://github.com/kdm1jkm/ttscore/issues/40)은 Hyper-Waterfall 적용 링크만 기록해 작업 범위와 수용 기준이 부족했다. 이번 대화에서 Issue Form에 맞게 본문을 보강하고 Hyper-Waterfall v0.3.0 신규 적용 범위를 승인했다.

초기 적용 과정에서 원본 방법론이 모든 작업에 버전 기반 상위 분류를 요구한다는 점이 확인됐다. TTScore에는 이에 대응하는 릴리스 계획이 없으므로, 사용하지 않는 분류를 만들기보다 Issue 번호를 유일한 타스크 식별자로 사용하는 프로젝트 규칙이 승인됐다.

## 범위

### 포함

- Hyper-Waterfall v0.3.0 한국어 템플릿과 버전 상태 적용
- `AGENTS.md`, `CLAUDE.md`, GitHub Issue/PR 템플릿 구성
- `mydocs/` 매뉴얼, 문서 템플릿, 작업 산출물 디렉터리와 스킬 구성
- 기존 `frontend-design`, `security-review` 스킬 보존 및 `mydocs/skills`로 진실 원천 통합
- `.agents/skills`, `.claude/skills` 심볼릭 링크 구성
- 버전 기반 상위 분류와 조회 절차 제거
- 내부 문서 파일명을 `task_{issue}` 계열로 통일
- #40 본문과 label을 실제 작업 범위에 맞게 정리

### 제외

- `src/**` 제품 코드와 사용자 기능 변경
- Supabase 스키마와 데이터 처리 방식 변경
- 제품 문서, API 문서, 아키텍처 문서 생성
- `package.json`, `tsconfig.json`과 애플리케이션 의존성 변경
- GitHub 상위 작업 묶음 생성 또는 운영
- Hyper-Waterfall upstream 저장소 변경

## 설계 방향

- GitHub Issue 번호를 브랜치, 계획서, 단계 보고서와 최종 보고서의 단일 식별자로 사용한다.
- 산출물 이름은 `task_{issue}.md`, `task_{issue}_impl.md`, `task_{issue}_stage{N}.md`, `task_{issue}_report.md`로 고정한다.
- 오늘할일은 별도 상위 구획 없이 하나의 `작업` 표로 관리한다.
- Hyper-Waterfall 원본과 다른 프로젝트별 정책은 매뉴얼, 템플릿, 관련 SKILL 전체에 일관되게 반영한다.
- `mydocs/skills`를 스킬 진실 원천으로 두고 에이전트별 기본 탐색 경로는 심볼릭 링크로 연결한다.
- 기존 Next.js 에이전트 규칙과 로컬 서버 종료 규칙은 유지하고, 요청에 따라 기존 TTScore data consistency 규칙은 제거한다.

## 문서 위치 판단

이번 task의 문서는 제품 사용법이나 외부 API 문서가 아니라 에이전트 운영 매뉴얼과 내부 작업 산출물이다. 따라서 Hyper-Waterfall manifest가 정한 `mydocs/`와 저장소 진입점인 `AGENTS.md`, `CLAUDE.md`, `.github/`에 배치한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| Hyper-Waterfall 매뉴얼과 스킬 | 운영 매뉴얼 | 에이전트와 내부 작업자 | `mydocs/` | `docs/` | 제품 문서와 운영 절차를 분리하기 위해 manifest 위치를 사용 |
| 에이전트 진입 규칙 | 운영 정책 | Codex와 Claude Code | `AGENTS.md`, `CLAUDE.md` | `mydocs/manual/` | 에이전트가 작업 시작 시 자동으로 읽는 진입점 |
| Issue/PR 템플릿 | 기여 절차 | 저장소 작업자 | `.github/` | `mydocs/_templates/` | GitHub가 자동 인식하는 표준 위치 |

## 예상 변경 파일

신규:

- `.hyper-waterfall/version.json`
- `CLAUDE.md`
- `.github/ISSUE_TEMPLATE/task.yml`
- `.github/pull_request_template.md`
- `mydocs/**`
- `.agents/skills`, `.claude/skills` 심볼릭 링크

수정:

- `AGENTS.md`
- GitHub Issue #40

이동:

- 기존 `.agents/skills/frontend-design`과 `.agents/skills/security-review` 내용을 `mydocs/skills/`로 통합

이번 task 산출물:

- `mydocs/orders/20260714.md`
- `mydocs/plans/task_40.md`
- `mydocs/plans/task_40_impl.md`
- `mydocs/working/task_40_stage{N}.md`
- `mydocs/report/task_40_report.md`

## 잠정 단계

- **Stage 1 - 방법론 적용과 프로젝트 규칙 조정**
  - v0.3.0 한국어 템플릿, 스킬, 에이전트 진입 규칙, 버전 상태 적용
  - 상위 분류 제거와 Issue 기반 문서명 계약 반영
- **Stage 2 - 통합 검증**
  - manifest 대상 경로, 버전 상태, locale, 심볼릭 링크와 기존 스킬 보존 검증
  - 미치환 placeholder와 이전 파일명 규칙 잔여 참조 검사
- **Stage 3 - 최종 보고와 PR 준비**
  - 수용 기준 결과, 변경 영향과 잔여 위험 기록
  - 최종 보고서 작성 및 PR 게시 준비

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n "task_[m]" AGENTS.md .github mydocs`가 결과 없이 종료
  - `git diff --check`
- Stage 2
  - Hyper-Waterfall doctor로 version-state, manifest target, locale, symlink 확인
  - 두 심볼릭 링크의 target과 `mydocs/skills` 스킬 목록 확인
  - 기존 스킬 파일의 보존 여부 확인
- Stage 3
  - Issue #40 상태와 필수 본문 섹션 확인
  - 계획·단계·최종 보고서 경로가 Issue 번호 기반 규칙을 따르는지 확인

### 통합 검증

- Hyper-Waterfall v0.3.0, locale `ko`가 기록된다.
- manifest 대상 경로가 모두 존재한다.
- 운영 규칙에 버전 기반 상위 분류 또는 이전 파일명 참조가 남지 않는다.
- 제품 코드와 패키지 설정은 변경되지 않는다.
- `git diff --check`가 경고 없이 통과한다.
- PR 준비 시 `git status --short`가 빈 출력이다.

## 리스크

- **Upstream 차이**: 프로젝트별 상위 분류 제거 규칙은 Hyper-Waterfall upstream 업데이트 시 충돌할 수 있다. 업데이트 때 manifest diff와 로컬 정책을 함께 검토한다.
- **Windows 심볼릭 링크**: 권한 또는 Git 설정에 따라 링크가 일반 파일이나 디렉터리로 바뀔 수 있다. LinkType과 Git mode를 검증한다.
- **절차 부트스트랩**: 방법론 적용이 이슈와 계획서 정비보다 먼저 시작됐다. 기존 변경을 #40 범위로 고정하고 계획 산출물만 먼저 분리 커밋해 이후 단계를 정상 순서로 진행한다.

## 승인 요청 사항

- 버전 기반 상위 분류를 완전히 제거하고 GitHub Issue 번호만 타스크 식별자로 사용하는 규칙
- Hyper-Waterfall v0.3.0 한국어 적용 파일과 기존 스킬 통합 범위
- 잠정 3개 Stage와 단계별 검증 계획
- 제품 코드, 제품 문서, 패키지 설정을 제외하는 범위

승인되면 `task_40_impl.md`에서 단계별 산출물, 검증 명령과 커밋 메시지를 구체화한다.
