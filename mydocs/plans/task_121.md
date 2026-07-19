# 수행계획서

GitHub Issue: [#121](https://github.com/kdm1jkm/ttscore/issues/121)

## 목적

UUPM(UI/UX Pro Max)을 TTScore 저장소 안에서만 사용할 수 있는 로컬 Agent Skill로 도입하고, 기존 UI 기준과 충돌하지 않는 적용 경계를 확정한다. 외부 전역 환경이나 다른 저장소에는 설치·설정 변경을 전파하지 않는다.

도입 후에는 홈 화면과 공통 UI를 대표 표면으로 삼아 UUPM의 디자인 시스템 검색·스택별 가이드·UX 점검을 파일럿 실행하고, 후속 UI task에서 재사용할 수 있는 판단 근거와 체크리스트를 남긴다. 이번 task에서는 제품 화면 코드를 직접 재설계하지 않으며, 화면 구현은 별도 승인 task로 분리한다.

## 배경

Issue #121은 저장소 범위의 UUPM 기준 도입과 파일럿 적용을 요청한다. 현재 저장소에는 `frontend-design` Skill과 TTScore 고유 디자인 토큰이 있으나 UUPM은 아직 없다. 기존 Skill은 저장소의 `mydocs/skills/`를 진실 원천으로 하고 `.agents/skills`와 `.claude/skills`가 이를 공유하므로, UUPM도 같은 저장소 로컬 경로에 두는 것이 범위와 운영 규칙에 맞다.

공식 UUPM 저장소는 Codex를 지원 플랫폼으로 명시하고, CLI를 통한 프로젝트별 설치 경로와 MIT 라이선스를 제공한다. 현재 조사 시점의 upstream `skill.json` 버전은 `2.11.0`이다. 실제 도입 시 release·파일 목록·해시를 다시 확인해 고정하며, 전역 설치 명령은 사용하지 않는다.

TTScore의 기존 공개 디자인 파라미터는 `src/app/globals.css`에 있고, 공통 UI는 `src/components/ui/`와 `src/components/ttscore/`에 있다. UUPM이 제안하는 색상·서체·레이아웃을 기존 토큰보다 우선하지 않으며, 기존 UI 전용 `frontend-design` Skill과의 역할도 분리한다. 경기방 만들기 화면의 직접 개편은 열린 Issue #120의 범위를 침범하지 않는다.

## 범위

### 포함

- upstream UUPM의 버전, 라이선스, Codex용 생성 산출물, 설치 경로 검토
- `mydocs/skills/ui-ux-pro-max/`를 저장소 내 UUPM Skill 진실 원천으로 사용하는 도입
- 기존 `.agents/skills`·`.claude/skills` 심볼릭 링크를 통한 저장소 로컬 인식 검증
- 기존 `frontend-design` Skill, `skills-lock.json`, `AGENTS.md`·`CLAUDE.md`와의 충돌 및 중복 검토
- `src/app/page.tsx`, `src/components/ttscore/app-chrome.tsx`, `src/components/ui/button.tsx`, `src/app/globals.css`를 대표 UI 표면으로 한 파일럿 평가
- Next.js·React·Tailwind 스택 가이드, 반응형, 접근성, 포커스, 상태 변화, UI anti-pattern 점검
- 조사·결정·보류 사항을 `mydocs/tech/task_121_uupm_adoption.md`에 기록
- 저장소 범위 및 허용 파일 목록 검증, 린트·테스트·빌드 검증

### 제외

- `npm install -g`, 사용자 홈 디렉터리, 전역 Codex/Claude Skill·플러그인 설정 변경
- 다른 저장소나 저장소 밖 파일에 대한 설치·수정
- `package.json` 의존성 및 제품 런타임 동작 변경
- `src/app/create/**` 및 Issue #120 대상 화면의 직접 구현·전면 재디자인
- 경기 규칙, 데이터 모델, Server Action, Supabase, 저장 구조 변경
- UUPM 결과를 근거로 한 신규 색상 체계·폰트·외부 UI 라이브러리 도입
- 이번 task에서 공식 사용자·기여자 문서 루트를 새로 선택하거나 생성하는 작업

## 설계 방향

- upstream UUPM은 검토된 release를 기준으로 프로젝트 로컬에 생성·보존한다. `.agents/skills` 또는 `.claude/skills`에 별도 복사본을 만들지 않고, 기존 심볼릭 링크가 가리키는 `mydocs/skills/` 아래의 단일 진실 원천을 사용한다.
- UUPM은 디자인 시스템 검색, 스택별 구현 지침, UX anti-pattern 점검을 담당하고 `frontend-design`은 TTScore 화면의 미감·타이포그래피·시각적 개성 검토를 담당한다. 두 기준이 충돌하면 사용자 요구, 기존 TTScore 토큰·접근성 계약, 승인된 task 범위를 우선한다.
- UUPM의 생성형 디자인 시스템 출력은 이번 task에서 제품 공식 문서나 전역 디자인 토큰으로 승격하지 않는다. 파일럿 결과는 기술 조사 문서에 보존하고, 제품 디자인 시스템 공식화가 필요하면 별도 task에서 문서 위치와 변경 범위를 승인받는다.
- UUPM 설치 CLI의 정확한 release와 생성 파일 목록은 Stage 1에서 확인한다. `skills-lock.json`은 기존 source/hash 형식으로 추적할 수 있는지 검토하되, 검증되지 않은 upstream 경로나 해시를 임의로 추가하지 않는다.

## 문서 위치 판단

이번 task는 사용자·기여자·외부 통합자를 위한 제품 공식 문서를 생성하지 않는다. Agent Skill은 기존 진실 원천인 `mydocs/skills/`에 두고, upstream 검토 및 파일럿 판단은 아직 공식화되지 않은 기술 조사이므로 `mydocs/tech/`에 둔다. `docs/`에 제품 디자인 시스템을 추가하는 것은 이번 task에서 보류한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/skills/ui-ux-pro-max/**` | Agent Skill | Codex·Claude Code·내부 작업자 | `mydocs/skills/` | `AGENTS.md`·`CLAUDE.md` | 저장소 Skill의 단일 진실 원천이며 기존 심볼릭 링크로 두 에이전트가 공유한다. |
| `mydocs/tech/task_121_uupm_adoption.md` | 기술 조사·설계 판단 | 내부 작업자 | `mydocs/tech/` | `docs/` | upstream 비교, 도입 결정, 보류 사항을 기록하는 비공식 조사 문서다. |

## 예상 변경 파일

신규:

- `mydocs/skills/ui-ux-pro-max/**` — 검증된 UUPM Codex용 로컬 Skill 산출물
- `mydocs/tech/task_121_uupm_adoption.md` — upstream·저장소 구조·파일럿 조사 기록

수정:

- 없음으로 시작한다. Stage 1에서 `skills-lock.json`의 검증 가능한 source/hash 추적 필요성이 확인될 때만 해당 파일을 수정 대상으로 확정한다.

이번 task 산출물:

- `mydocs/plans/task_121.md`
- `mydocs/plans/task_121_impl.md`
- `mydocs/working/task_121_stage{N}.md`
- `mydocs/report/task_121_report.md`

## 잠정 단계

- **Stage 1 — upstream 검토와 저장소 적용 계약 확정**
  - UUPM release·라이선스·Codex 생성 산출물·CLI 동작을 확인하고 기존 `frontend-design`, Skill 심볼릭 링크, `skills-lock.json`과의 관계를 결정한다.
  - `mydocs/tech/task_121_uupm_adoption.md`에 조사 근거, 허용 파일, 버전·해시·보류 사항을 기록한다.
  - 검증 관점: upstream 파일 목록과 로컬 Skill 경로가 일치하고 전역 설치를 사용하지 않는지 확인한다.
- **Stage 2 — 저장소 로컬 UUPM Skill 도입**
  - 승인된 release를 `mydocs/skills/ui-ux-pro-max/`에 생성·반영하고, 기존 `.agents/skills`·`.claude/skills` 링크를 통한 인식과 파일 범위를 검증한다.
  - 필요성이 확정된 경우에만 `skills-lock.json`에 검증된 source/hash를 반영한다.
  - 검증 관점: Skill frontmatter, 실행 스크립트, 데이터 파일, 라이선스와 저장소 경로의 정합성을 확인한다.
- **Stage 3 — TTScore 대표 UI 파일럿 평가**
  - UUPM의 Next.js·React·Tailwind 지침과 디자인 시스템 검색을 사용해 홈 화면·공통 Shell·Button·전역 토큰을 평가한다.
  - 기존 토큰과 접근성·반응형 계약을 보존하면서 개선 후보와 별도 후속 task 후보를 `mydocs/tech/task_121_uupm_adoption.md`에 정리한다.
  - 검증 관점: 320px·375px·768px·1280px 폭, 키보드 포커스, 주요 상태와 UI anti-pattern을 수동 확인한다.
- **Stage 4 — 통합 검증과 인계**
  - 변경 허용 목록, 문서·Skill 경계, 기존 `frontend-design`과의 역할 분리를 최종 확인한다.
  - `git diff --check`, `pnpm lint`, `pnpm test`, 필요 시 `pnpm build`와 저장소 로컬 실행을 검증하고 최종 보고에 반영한다.
  - 검증 관점: 제품 코드·전역 환경·다른 저장소에 의도하지 않은 변경이 없고 후속 UI task가 분리되어 있는지 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 공식 upstream 저장소의 `skill.json`, README, release와 설치 문서를 대조한다.
  - `rg -n -i "ui-ux-pro-max|uupm|frontend-design|skills-lock" AGENTS.md CLAUDE.md skills-lock.json mydocs/skills mydocs/manual`
  - `Get-Item -Force .agents/skills,.claude/skills | Format-List FullName,LinkType,Target`
- Stage 2
  - `Get-ChildItem -Recurse mydocs/skills/ui-ux-pro-max`
  - `git diff --name-only -- mydocs/skills skills-lock.json`
  - Skill frontmatter·파일명·라이선스·실행 경로와 `.agents/skills`, `.claude/skills`의 동일 대상 여부를 확인한다.
- Stage 3
  - `pnpm dev -p 10121`을 사용해 대표 화면을 확인하고 검증 후 서버가 종료되었는지 기록한다.
  - 320px·375px·768px·1280px viewport, 키보드 탐색, 포커스 표시, 상태별 UI, 긴 텍스트·오버플로를 수동 확인한다.
  - `mydocs/tech/task_121_uupm_adoption.md`에 개선 후보와 제외 근거를 기록한다.
- Stage 4
  - `git diff --check`
  - `pnpm lint`
  - `pnpm test`
  - 필요 시 `pnpm build`
  - `git status --short`, `git diff --stat`, 허용 경로 대조

### 통합 검증

- 저장소 내부 Skill 경로에서만 UUPM을 읽고 전역 설치·설정 변경이 없다.
- 기존 `frontend-design`과 TTScore 디자인 토큰·접근성 계약을 침범하지 않는다.
- 대표 UI 파일럿의 결과와 후속 task 후보가 기술 조사 문서에 남아 있다.
- Issue #120의 경기방 만들기 화면 구현을 직접 변경하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **upstream 생성 경로와 저장소 Skill 구조 충돌**: UUPM CLI가 `.agents/skills` 또는 `.claude/skills`에 생성하는 경로가 현재 심볼릭 링크 구조와 다를 수 있다. Stage 1에서 임시 디렉터리와 실제 저장소 경로를 분리 검증하고 단일 진실 원천으로 정리한다.
- **Skill 산출물 규모와 유지보수 부담**: UUPM의 데이터·스크립트·템플릿이 크거나 업데이트 주기가 빠를 수 있다. release·해시·라이선스를 기록하고 필요한 파일만 도입할지 전체 로컬 Skill을 보존할지 승인받는다.
- **기존 `frontend-design`과 지침 중복**: 두 Skill이 서로 다른 디자인 기본값을 제안할 수 있다. 역할 분리와 우선순위를 Skill·기술 조사 문서에 명시하고 기존 TTScore 토큰을 기준으로 삼는다.
- **파일럿이 제품 UI 개편으로 확장**: 대표 화면 평가가 실제 코드 수정으로 번질 수 있다. 이번 task는 평가·기록까지만 수행하고 구현 후보는 별도 Issue로 분리한다.
- **타스크별 서버 포트 충돌**: Issue #121의 포트는 `10121`이다. 점유 중이면 다른 포트로 바꾸지 않고 충돌을 보고한다.

## 승인 요청 사항

- upstream UUPM을 검토된 release 기준으로 `mydocs/skills/ui-ux-pro-max/`에 저장소 로컬 도입하는 범위
- 전역 설치·사용자 홈 설정·다른 저장소 변경을 제외하는 경계
- 기존 `frontend-design`과 TTScore 디자인 토큰을 우선 보존하는 충돌 해결 원칙
- 홈 화면·공통 Shell·Button·전역 토큰을 파일럿 평가 대상으로 삼고 제품 UI 직접 수정은 별도 task로 분리하는 범위
- Stage 1~4의 순서와 `10121` 포트 검증 계획

승인되면 `task_121_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
