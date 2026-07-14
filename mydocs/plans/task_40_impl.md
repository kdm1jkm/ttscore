# Hyper-Waterfall 방법론 적용 구현계획서

수행계획서: [`task_40.md`](task_40.md)
GitHub Issue: [#40](https://github.com/kdm1jkm/ttscore/issues/40)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 운영 진입점과 적용 메타데이터 구성 | `AGENTS.md`, `CLAUDE.md`, `.github/**`, `.hyper-waterfall/version.json` | 규칙 병합, JSON/YAML 구조, placeholder 확인 |
| 2 | 운영 매뉴얼과 문서 템플릿 구성 | `mydocs/_templates/**`, `mydocs/manual/**`, 산출물 폴더 README | Issue 기반 파일명 계약과 문서 링크 확인 |
| 3 | 스킬 통합과 전체 적용 검증 | `mydocs/skills/**`, `.agents/skills`, `.claude/skills` | 기존 스킬 보존, 링크 target, manifest 대상과 버전 상태 확인 |

## 문서 위치 확인

수행계획서에서 정한 에이전트 운영 문서 경계를 그대로 따른다. 제품 문서 루트는 만들거나 수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 에이전트 진입 규칙 | 저장소 루트 | `AGENTS.md`, `CLAUDE.md` | OK | 에이전트 자동 탐색 위치 |
| GitHub 작업 템플릿 | `.github/` | `.github/ISSUE_TEMPLATE/task.yml`, `.github/pull_request_template.md` | OK | GitHub 자동 인식 위치 |
| 운영 매뉴얼과 문서 템플릿 | `mydocs/` | `mydocs/manual/**`, `mydocs/_templates/**` | OK | 제품 문서와 분리 |
| Agent Skills | `mydocs/skills/` | `mydocs/skills/**` | OK | 에이전트별 경로는 링크로 연결 |

## Stage 1 - 운영 진입점과 적용 메타데이터 구성

### 산출물

신규:

- `CLAUDE.md`
- `.github/ISSUE_TEMPLATE/task.yml`
- `.github/pull_request_template.md`
- `.hyper-waterfall/version.json`
- `mydocs/working/task_40_stage1.md`

수정:

- `AGENTS.md`

### 변경 내용

- Hyper-Waterfall 핵심 승인·Issue·Stage·보고·PR 규칙을 `AGENTS.md`에 병합한다.
- 기존 Next.js 에이전트 규칙과 로컬 서버 종료 규칙은 유지하고, 승인된 TTScore data consistency 규칙 제거를 반영한다.
- 내부 문서명은 GitHub Issue 번호만 사용하는 `task_{issue}` 계약으로 명시한다.
- Claude Code가 `AGENTS.md`를 단일 진실 원천으로 참조하게 한다.
- Issue Form과 PR 템플릿을 TTScore 저장소 정보와 Issue 기반 문서명에 맞춘다.
- Hyper-Waterfall v0.3.0, release `v0.3.0`, locale `ko` 설치 상태를 기록한다.

### 검증

```powershell
Get-Content .hyper-waterfall/version.json -Raw | ConvertFrom-Json
rg -n "\{PROJECT_|\{BASE_BRANCH\}|\{RELEASE_BRANCH\}|\{REPO_NAME\}|\{REPO_SLUG\}|\{PR_TEMPLATE_PATH\}" AGENTS.md CLAUDE.md .github
rg -n "TTScore data consistency|RoomSnapshot" AGENTS.md
git diff --check
```

두 `rg` 명령은 결과 없음(exit 1)을 기대한다.

### 커밋

```text
Task #40 Stage 1: 운영 진입점과 적용 메타데이터 구성
```

## Stage 2 - 운영 매뉴얼과 문서 템플릿 구성

### 산출물

신규:

- `mydocs/_templates/**`
- `mydocs/manual/**`
- `mydocs/{feedback,orders,plans,pr,report,tech,troubleshootings,working}/README.md`
- manifest가 지정한 빈 디렉터리 placeholder
- `mydocs/working/task_40_stage2.md`

### 변경 내용

- 계획, 구현계획, 단계 보고, 최종 보고, 피드백과 기술 기록용 중앙 템플릿을 배치한다.
- 신규 내부 타스크 문서명을 `task_{issue}` 계열로 통일한다.
- 오늘할일을 단일 `작업` 표로 단순화한다.
- Issue 등록부터 PR 게시와 정리까지의 운영 매뉴얼에서 버전 기반 상위 분류 의존성을 제거한다.
- Hyper-Waterfall lifecycle, Git/PR 절차와 문서 위치 경계를 한국어 매뉴얼로 제공한다.

### 검증

```powershell
rg -n "task_[m]" AGENTS.md .github mydocs
rg -n "\{BASE_BRANCH\}|\{RELEASE_BRANCH\}|\{REPO_NAME\}|\{REPO_SLUG\}|\{PR_TEMPLATE_PATH\}" mydocs
git diff --check
```

두 `rg` 명령은 결과 없음(exit 1)을 기대한다.

### 커밋

```text
Task #40 Stage 2: 운영 매뉴얼과 문서 템플릿 구성
```

## Stage 3 - 스킬 통합과 전체 적용 검증

### 산출물

신규:

- `mydocs/skills/**`
- `.agents/skills` 심볼릭 링크
- `.claude/skills` 심볼릭 링크
- `mydocs/working/task_40_stage3.md`

대체:

- 기존 `.agents/skills/frontend-design/**`
- 기존 `.agents/skills/security-review/**`

### 변경 내용

- Hyper-Waterfall 절차 스킬과 기존 프로젝트 스킬을 `mydocs/skills`에 통합한다.
- `task-register`, `task-start`, `todo`, 단계·최종 보고 스킬을 Issue 번호 전용 흐름으로 맞춘다.
- Codex와 Claude Code 기본 스킬 경로가 동일한 `mydocs/skills`를 가리키게 한다.
- 기존 두 프로젝트 스킬의 파일 내용이 이동 후에도 동일한지 Git 기준 blob과 비교한다.
- Hyper-Waterfall doctor와 로컬 검사를 함께 실행해 target, version, locale, symlink 상태를 확인한다.

### 검증

```powershell
Get-Item -Force .agents\skills,.claude\skills | Select-Object FullName,LinkType,Target
Get-ChildItem mydocs\skills -Directory | Select-Object -ExpandProperty Name
git show HEAD^:.agents/skills/frontend-design/SKILL.md
git show HEAD^:.agents/skills/security-review/SKILL.md
node C:\path\to\hyper-waterfall\bin\hyper-waterfall.js doctor --repo .
git diff --check
```

- 기존 스킬 비교는 파일별 hash 또는 `git diff --no-index`로 판정한다.
- doctor의 target, version-state, locale, symlink 진단은 통과해야 한다.
- 외부 release 체크아웃을 source로 사용할 때 발생하는 비지역화 source-path 진단은 target 적용 결과와 분리해 기록한다.

### 커밋

```text
Task #40 Stage 3: 스킬 통합과 전체 적용 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 문서 위치나 Stage 파일 소유 경계가 달라지면 구현계획서를 먼저 갱신하고 승인을 받는다.
- 단계 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 커밋

- Stage 1: 진입 규칙, GitHub 템플릿, 버전 상태와 `task_40_stage1.md`
- Stage 2: 운영 매뉴얼, 중앙 템플릿, 산출물 폴더와 `task_40_stage2.md`
- Stage 3: 스킬 원본, 두 심볼릭 링크와 `task_40_stage3.md`
- 커밋 메시지는 `Task #40 Stage {N}: {핵심 내용}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 진입 규칙과 파일명 계약 승인 후 진행한다.
- Stage 3은 Stage 2의 매뉴얼·템플릿 검증과 단계 보고서 승인 후 진행한다.
- 최종 보고서는 Stage 3 승인 후 작성한다.

## 위험과 대응

- **부트스트랩 순서**: 적용 초안이 계획보다 먼저 작성됐다. Stage별 파일만 선택적으로 스테이징하고 각 경계의 검증·보고·승인을 지켜 정상화한다.
- **스킬 이동 손실**: 기존 Git blob과 `mydocs/skills` 파일을 비교해 내용 보존을 검증한다.
- **Windows 링크 표현**: PowerShell LinkType, target과 Git mode를 함께 확인한다.
- **Upstream 업데이트 충돌**: 프로젝트별 Issue 전용 정책을 업데이트 검토 항목으로 기록한다.
- **Doctor source 진단**: 외부 체크아웃의 locale source 해석 오류와 실제 target 상태를 구분해 보고한다.

## 승인 요청 사항

- 3개 Stage의 파일 소유 경계
- Stage별 검증 명령과 기대 결과
- 각 Stage 산출물과 단계 보고서를 함께 커밋하는 방식
- 외부 release source 진단 한계를 별도 위험으로 기록하는 방식
