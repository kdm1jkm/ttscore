# 구현계획서 — Task #121 저장소 범위 UUPM 기준 도입 및 파일럿 적용

수행계획서: task_121.md
GitHub Issue: #121 (https://github.com/kdm1jkm/ttscore/issues/121)

## 기준점 및 사전 전제

- local/task121은 git fetch origin 직후의 origin/main 커밋에서 생성되었고, 수행계획서 커밋 1c4eee6이 현재 브랜치의 기준점이다.
- 공식 UUPM upstream의 현재 release·CLI 패키지명·Codex 생성 경로·라이선스는 Stage 1에서 다시 확인한다. 확인되지 않은 버전·경로·해시를 임의로 고정하지 않는다.
- UUPM은 전역 설치하지 않는다. 프로젝트 로컬 mydocs/skills/에만 생성하며, 기존 .agents/skills·.claude/skills 심볼릭 링크를 단일 인식 경로로 사용한다.
- frontend-design Skill, src/app/globals.css의 기존 공개 디자인 파라미터, src/components/ui/의 접근성·상태 계약을 기준으로 삼는다.
- Stage 시작 전 git status --short --branch와 git log --oneline -3 --decorate를 확인한다. 다른 변경이나 범위 밖 파일이 발견되면 해당 Stage를 멈추고 보고한다.
- Stage 승인 전에는 다음 Stage의 파일을 생성하거나 수정하지 않는다.

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | UUPM upstream 검토와 저장소 도입 계약 확정 | mydocs/tech/task_121_uupm_adoption.md, mydocs/working/task_121_stage1.md | upstream release·license·Codex 경로·생성 파일과 기존 Skill 구조 대조 |
| 2 | 저장소 로컬 UUPM Skill 도입 | mydocs/skills/{banner-design,brand,design,design-system,slides,ui-styling,ui-ux-pro-max}/**, mydocs/working/task_121_stage2.md | frontmatter·파일 목록·심볼릭 링크·전역 변경 부재·실행 smoke check |
| 3 | TTScore 대표 UI UUPM 파일럿 평가 | mydocs/tech/task_121_uupm_adoption.md, mydocs/working/task_121_stage3.md | UUPM 검색 결과·Next.js/Tailwind 가이드·반응형·접근성·기존 토큰 대조 |
| 4 | 통합 검증과 최종 적용 경계 확인 | mydocs/working/task_121_stage4.md | lint·test·build·diff·허용 경로·clean 상태·후속 task 분리 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 이번 task는 저장소 로컬 Agent Skill과 비공식 기술 조사만 다루며, 제품 공식 문서 루트에는 산출물을 추가하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| UUPM Skill 산출물 | mydocs/skills/ | mydocs/skills/{banner-design,brand,design,design-system,slides,ui-styling,ui-ux-pro-max}/** | OK | 기존 .agents/skills·.claude/skills 심볼릭 링크의 공통 진실 원천 |
| UUPM 도입 조사 | mydocs/tech/ | mydocs/tech/task_121_uupm_adoption.md | OK | upstream 비교·결정·보류·파일럿 근거를 기록 |
| 단계 보고서 | mydocs/working/ | mydocs/working/task_121_stage{N}.md | OK | Stage별 검증 결과와 승인 요청을 기록 |

## Stage 1 — UUPM upstream 검토와 저장소 도입 계약 확정

### 산출물

신규:

- mydocs/tech/task_121_uupm_adoption.md
- mydocs/working/task_121_stage1.md

수정:

- package.json

### 변경 내용

- 공식 UUPM 저장소의 skill.json, README, release asset, LICENSE, CLI package metadata를 확인한다.
- 현재 release와 설치 문서에서 Codex 플랫폼 이름, 생성 대상 디렉터리, CLI 패키지명을 확인한다. CLI가 project-local pnpx 실행을 지원하는지와 전역 설치 없이 같은 산출물을 만들 수 있는지 검증한다. upstream Codex 템플릿이 .codex/skills를 대상으로 하는지와 TTScore의 mydocs/skills 구조에 옮길 수 있는지도 확정한다.
- temporary directory에서 --offline 또는 동등한 dry-run/생성 명령을 사용해 생성 구조를 확인한다. 실제 저장소에는 Stage 1에서 UUPM 파일을 생성하지 않는다.
- upstream 생성 경로를 TTScore의 mydocs/skills/ 진실 원천 및 .agents/skills, .claude/skills 심볼릭 링크와 대조한다.
- skills-lock.json의 기존 source/hash 형식이 UUPM 생성 산출물을 재현 가능하게 기록할 수 있는지 확인한다. 경로·해시를 검증할 수 없으면 파일을 수정하지 않고 그 이유를 조사 문서에 적는다.
- UUPM과 기존 frontend-design의 역할을 UUPM = 검색·스택별 지침·anti-pattern 점검, frontend-design = TTScore 화면의 미감·타이포그래피·시각적 개성으로 분리하고 충돌 시 우선순위를 확정한다.

### 검증

    git status --short --branch
    git log --oneline -3 --decorate
    gh api repos/nextlevelbuilder/ui-ux-pro-max-skill/contents/skill.json --jq '.content'
    rg -n -i "ui-ux-pro-max|uupm|frontend-design|skills-lock" AGENTS.md CLAUDE.md skills-lock.json mydocs/skills mydocs/manual
    Get-Item -Force .agents/skills,.claude/skills | Format-List FullName,LinkType,Target
    git diff --check

- API 조회가 불가능하면 공식 GitHub 페이지의 확인 결과를 사용하되, version·license·path를 단정할 수 없는 항목은 보류한다.
- mydocs/tech/task_121_uupm_adoption.md가 기술 조사 템플릿의 배경·질문·대상·발견·결정·보류·적용 영향·참고 링크를 모두 포함하는지 확인한다.
- Stage 2에서 사용할 정확한 release, CLI 명령, 생성 경로, 허용 파일 목록을 단계 보고서에 고정한다.

### 커밋

    Task #121 Stage 1: UUPM upstream·저장소 도입 계약 확정

커밋 대상은 mydocs/tech/task_121_uupm_adoption.md와 mydocs/working/task_121_stage1.md로 한정한다.

## Stage 2 — 저장소 로컬 UUPM Skill 도입

### 산출물

신규:

- mydocs/skills/{banner-design,brand,design,design-system,slides,ui-styling,ui-ux-pro-max}/**
- mydocs/working/task_121_stage2.md

수정:

- 없음 — upstream source·path가 기존 lock 형식과 다르고 local Skill 경로를 별도 lock 항목으로 임의 추가하지 않는다.

### 변경 내용

- Stage 1에서 승인한 release와 CLI 명령으로 저장소 밖의 정확한 임시 staging directory에 Codex용 UUPM Skill 묶음을 생성한 뒤, .codex/skills 아래의 banner-design, brand, design, design-system, slides, ui-styling, ui-ux-pro-max 디렉터리만 mydocs/skills/로 복사한다. 전역 pnpm add -g, 전역 uipro init, 사용자 홈 경로, 저장소 루트에서의 직접 CLI 실행은 사용하지 않는다.
- 저장소 루트에는 현재 .codex 심볼릭 링크가 없으므로 이를 전제로 하지 않는다. .agents/skills·.claude/skills 심볼릭 링크가 mydocs/skills 아래의 전체 UUPM Skill 묶음을 공유하게 한다.
- upstream에서 제공한 SKILL.md, scripts, data, templates, license 중 실제 Codex 실행에 필요한 파일을 보존하고, 생성 결과를 수동으로 재작성하지 않는다. 불필요한 플랫폼별 산출물은 도입하지 않는다.
- 기존 frontend-design 파일과 mydocs/skills/README.md의 규칙을 보존한다. 기존 Skill을 수정하거나 UUPM 내용을 덮어쓰지 않는다.
- skills-lock.json은 기존 외부 Skill 설치 기록의 source/path 형식과 upstream 생성 경로가 일치하지 않으므로 이번 Stage에서는 수정하지 않는다. 이 결정과 local Skill의 upstream release·hash는 기술 조사 문서에 기록한다.

### 검증

    git status --short --branch
    Get-ChildItem -Recurse mydocs/skills
    Get-Item -Force .agents/skills,.claude/skills | Format-List FullName,LinkType,Target
    rg -n -i "^name:|^description:|codex|next\.js|tailwind|accessib|responsive|anti-pattern" mydocs/skills
    git diff --name-only -- mydocs/skills
    git diff --check

- 승인된 7개 디렉터리의 SKILL.md frontmatter와 저장소 Skill 규칙의 필수 항목을 확인한다.
- .agents/skills와 .claude/skills가 같은 mydocs/skills를 가리키고, 그 아래의 전체 UUPM Skill 묶음이 두 경로에서 보이는지 확인한다. upstream probe의 .codex/skills 경로는 저장소에 남지 않는지 확인한다.
- UUPM search script의 --help 또는 표준 샘플 검색을 실행해 로컬 Skill이 Python 표준 라이브러리 범위에서 동작하는지 확인한다. PATH에 Python이 없으면 Codex workspace bundled Python을 사용하고, bundled runtime도 없을 때만 설치하지 않고 작업지시자에게 보고한다.
- 변경 파일이 Stage 1에서 확정한 허용 목록 밖으로 나가지 않았는지 확인한다.

### 커밋

    Task #121 Stage 2: 저장소 로컬 UUPM Skill 도입

커밋 대상은 승인된 7개 UUPM Skill 디렉터리와 mydocs/working/task_121_stage2.md로 한정한다.

## Stage 3 — TTScore 대표 UI UUPM 파일럿 평가

### 산출물

수정:

- mydocs/tech/task_121_uupm_adoption.md

신규:

- mydocs/working/task_121_stage3.md

제품 코드 수정:

- 없음. 개선 후보가 발견되면 조사 문서에 후속 task 후보로 기록하고 이번 Stage에서는 구현하지 않는다.

### 변경 내용

- UUPM search script의 design-system 검색을 사용해 TTScore의 도메인(탁구 경기방·대진·실시간 점수판)에 맞는 디자인 시스템 후보를 생성하되 --persist나 제품 공식 문서 저장은 사용하지 않는다.
- src/app/page.tsx, src/components/ttscore/app-chrome.tsx, src/components/ui/button.tsx, src/app/globals.css를 대상으로 UUPM의 Next.js/React/Tailwind 지침과 현재 구현을 대조한다.
- 색상·서체·간격·반응형·상태·포커스·접근성·문구·motion/anti-pattern 관점에서 “유지”, “후속 개선 후보”, “이번 task에서 제외”를 구분한다.
- 기존 frontend-design의 시각적 개성 기준과 UUPM의 검색 결과가 충돌하는 지점을 기록하고, TTScore 기존 토큰·Issue #120 제외 범위·사용자 요구를 우선하는 근거를 남긴다.
- 대표 화면의 실제 UI는 pnpm dev -p 10121로 실행해 확인한다. 서버는 Stage 검증 후 종료하며 포트가 점유 중이면 다른 포트로 바꾸지 않는다.

### 검증

    $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "table tennis tournament scoreboard real-time standings" --design-system -f markdown -p "TTScore"
    $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "responsive layout" --stack react
    $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "form validation" --stack react
    pnpm dev -p 10121

- 실제 지원 stack key는 Stage 1의 search.py --help 결과를 기준으로 사용한다. nextjs가 지원되면 --stack nextjs를 추가하고, 아니면 react와 html-tailwind 결과를 함께 사용한다.
- 320px·375px·768px·1280px viewport에서 홈 화면의 가로 overflow, 텍스트 줄바꿈, 버튼 크기, 포커스 표시를 수동 확인한다.
- 대표 UI에 대해 키보드만으로 주요 조작에 접근할 수 있는지, disabled·hover·focus·error 상태가 읽히는지 확인한다.
- 실행 후 개발 서버와 관련 프로세스가 종료되었는지, 10121 포트가 점유된 채 남지 않았는지 확인한다.
- 파일럿 결과와 후속 후보를 기술 조사 문서에 기록하고 Stage 2에서 도입한 Skill 묶음 외 제품 소스가 변경되지 않았는지 확인한다.

### 커밋

    Task #121 Stage 3: TTScore UI UUPM 파일럿 평가

커밋 대상은 mydocs/tech/task_121_uupm_adoption.md와 mydocs/working/task_121_stage3.md로 한정한다.

## Stage 4 — 통합 검증과 최종 적용 경계 확인

### 산출물

신규:

- mydocs/working/task_121_stage4.md

수정:

- 없음

### 변경 내용

- UUPM Skill·기술 조사·단계 보고서·계획서의 경로와 설명이 서로 일치하는지 교차 검토한다.
- upstream으로 보존하는 저장소 로컬 Skill payload가 제품 코드 lint 범위에 섞이지 않도록 package.json의 lint 대상 경계를 명시한다. UUPM 생성 파일 자체는 수정하지 않는다.
- 제품 코드, 공식 문서 루트, 전역 설정, 다른 저장소가 변경되지 않았는지 확인한다.
- frontend-design과 UUPM의 역할 분리, 기존 TTScore 토큰 보존, Issue #120 제외, 후속 UI task 분리가 최종 결과에 반영됐는지 확인한다.
- 최종 보고서에 변경 파일, upstream version/license 근거, 검증 결과, 남은 리스크, 후속 task 후보를 인계한다.

### 검증

    git diff --check
    pnpm lint
    pnpm test
    pnpm build
    git diff --name-only origin/main...HEAD
    git diff --stat origin/main...HEAD
    git status --short --branch

- pnpm lint, pnpm test, pnpm build는 실제 실행 결과를 기록하며 실행하지 못한 항목을 성공으로 적지 않는다.
- git diff --name-only origin/main...HEAD 결과가 계획서의 허용 경로(package.json, mydocs/plans/, mydocs/skills/{승인된 7개 UUPM Skill}/, mydocs/tech/, mydocs/working/, skills-lock.json 제외)와 일치하는지 확인한다.
- PR 준비 전 git status --short가 빈 출력인지 확인한다.

### 커밋

    Task #121 Stage 4: UUPM 적용 통합 검증

커밋 대상은 package.json과 mydocs/working/task_121_stage4.md로 한정한다.

## 공통 검증 및 커밋 규칙

- 각 Stage는 시작 전에 이전 Stage 승인과 clean 상태를 확인한다.
- 각 Stage의 검증 명령을 실행하고 결과를 mydocs/working/task_121_stage{N}.md에 기록한 뒤 변경 파일과 단계 보고서를 하나의 Stage 커밋으로 묶는다.
- 검증 실패·범위 밖 변경·upstream 경로 불일치가 있으면 단계 보고서와 커밋을 만들지 않고 원인을 보고한다.
- Stage 1에서 결정된 release·경로·파일 목록이 수행계획서와 달라지면 Stage 2 전에 구현계획서를 갱신하고 승인을 다시 받는다.
- 제품 코드 수정이 필요해지면 이번 task에서 직접 진행하지 않고 후속 Issue 후보로 기록한다.
- 각 커밋 전 git diff --check, git status --short를 확인하고, 커밋 후 git show --stat --oneline HEAD와 git status --short --branch를 기록한다.
- publish/task121 push와 PR 생성은 모든 Stage·최종 보고서 승인 후 task-final-report에서만 진행한다.

## 단계 의존성

- Stage 1은 수행계획서와 본 구현계획서 승인 후 시작하며, UUPM upstream과 저장소 적용 계약을 먼저 확정한다.
- Stage 2는 Stage 1의 조사 문서·단계 보고서·커밋 승인 후 시작한다.
- Stage 3은 Stage 2의 Skill 도입·smoke check·단계 보고서·커밋 승인 후 시작한다.
- Stage 4는 Stage 3의 파일럿 평가·문서·커밋 승인 후 시작한다.
- Stage 4 완료 후 최종 결과 보고서 작성·승인과 PR 준비는 task-final-report 절차로 넘긴다.

## 위험과 대응

- **CLI 패키지명·release 불일치**: Stage 1에서 공식 README·release·package metadata를 대조하고, 최신 명칭과 버전을 승인된 값으로 고정한다.
- **CLI 또는 Skill 라이선스 범위 혼동**: 저장소에 보존하는 생성 산출물과 임시 실행 도구의 LICENSE를 각각 확인하고, 불명확하면 도입을 멈춘다.
- **upstream Codex 경로와 저장소 Skill 경로 불일치**: 임시 디렉터리에서 .codex/skills 생성 결과를 확인한 뒤 승인된 7개 Skill 디렉터리만 mydocs/skills/로 복사하고, .codex는 저장소에 남기지 않는다.
- **UUPM 데이터·스크립트 규모 과다**: Stage 1의 파일 목록과 해시를 기준으로 승인된 7개 UUPM Skill만 도입하고, 플랫폼별 미승인 산출물은 제외한다.
- **기존 Skill·토큰과 충돌**: 제품 요구와 기존 TTScore 토큰·접근성 계약을 우선하고, 충돌 결과를 기술 조사 문서에 기록한다.
- **파일럿의 제품 UI 개편 확장**: 코드 수정은 허용하지 않고 후속 Issue 후보로만 기록한다.
- **Python 또는 로컬 실행 환경 부족**: 새 의존성을 자동 설치하지 않고 작업지시자에게 환경 부족과 영향을 보고한다.
- **타스크 서버 포트 충돌**: Issue #121의 계산 포트 10121만 사용하고, 점유 중이면 다른 포트로 전환하지 않는다.

## 승인 요청 사항

- Stage 1~4의 분할과 각 Stage의 산출물·검증·커밋 메시지
- 공식 upstream 확인 후에만 release·CLI·license·파일 목록을 확정하는 순서
- UUPM이 생성하는 7개 Skill을 mydocs/skills/ 아래에 도입하고 전역 설치·userspace Skill 경로·제품 코드 수정을 제외하는 범위
- 홈 화면·공통 UI·전역 토큰을 파일럿 평가하되 실제 UI 변경은 후속 task로 분리하는 범위
- 각 Stage 완료 후 보고서 커밋과 승인을 거쳐 다음 Stage로 이동하는 절차

승인되면 Stage 1의 upstream 조사와 도입 계약 확정을 시작한다.
