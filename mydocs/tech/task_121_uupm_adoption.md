# UUPM 저장소 로컬 도입 조사

## 조사 배경

Issue #121은 UI/UX Pro Max(UUPM)을 TTScore 저장소 범위에 한정해 도입하고 대표 UI를 파일럿 평가하는 작업이다. upstream UUPM의 Codex 생성 경로가 현재 저장소의 Skill 진실 원천과 다를 가능성이 있어, 실제 생성 결과와 보존할 파일 범위를 먼저 확인한다.

## 조사 질문

- UUPM의 승인 대상 release, CLI 패키지명, 라이선스, Codex 생성 경로는 무엇인가?
- pnpx로 실행한 Codex 설치 결과에 어떤 Skill 디렉터리와 파일이 생성되는가?
- TTScore의 mydocs/skills, .agents/skills, .claude/skills 구조와 어떻게 결합해야 저장소 범위를 지키는가?
- skills-lock.json을 수정해야 하는가?

## 조사 대상

| 대상 | 이유 | 위치 |
|---|---|---|
| UUPM skill.json | 이름, 버전, 플랫폼, 설치 계약 확인 | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/v2.11.0/skill.json |
| UUPM v2.11.0 release | upstream release 기준과 공개 시점 확인 | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/releases/tag/v2.11.0 |
| Codex 플랫폼 템플릿 | 생성 root와 Skill 경로 확인 | https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/v2.11.0/cli/assets/templates/platforms/codex.json |
| ui-ux-pro-max-cli registry metadata | pnpx 실행 패키지와 실제 최신 버전 확인 | pnpm view ui-ux-pro-max-cli version license dist-tags --json |
| temporary pnpx probe | 실제 Codex 생성 디렉터리와 파일 집합 확인 | 저장소 밖 임시 디렉터리 |
| TTScore Skill 구조 | 로컬 진실 원천과 링크 정책 확인 | mydocs/skills/, .agents/skills, .claude/skills |
| Skill lock | 기존 외부 Skill source/path/hash 규칙과 비교 | skills-lock.json |

## 발견 내용

### upstream release와 CLI

- UUPM skill.json의 v2.11.0은 name ui-ux-pro-max, license MIT, platform에 codex를 포함한다.
- GitHub v2.11.0 release는 2026-07-13에 게시되었다.
- 공식 skill.json의 install metadata는 ui-ux-pro-max-cli를 사용한다. 이 저장소의 실행 규칙에 따라 실제 명령은 pnpx로 사용한다.
- pnpm view 결과 ui-ux-pro-max-cli의 latest와 version은 2.11.0이며 license는 MIT다.
- GitHub v2.11.0 tag의 cli/package.json은 version 2.5.0으로 표시되어 GitHub source metadata와 registry package version 사이에 차이가 있다. 따라서 Stage 2는 registry package ui-ux-pro-max-cli@2.11.0을 기준으로 고정하고, GitHub tag의 CLI package.json 버전은 source 참고로만 기록한다.
- GitHub 저장소 metadata와 skill.json의 license는 MIT로 확인되었다. 실제 도입 산출물에도 upstream license 파일과 출처를 보존한다.

### Codex 생성 결과

- pnpx --yes ui-ux-pro-max-cli@2.11.0 init --ai codex를 저장소 밖 임시 디렉터리에서 실행했다.
- Installer는 .codex/skills/를 생성 root로 사용했다.
- 생성된 top-level Skill은 banner-design, brand, design, design-system, slides, ui-styling, ui-ux-pro-max였다.
- ui-ux-pro-max에는 SKILL.md, data, data/stacks, scripts가 포함되며 search.py, core.py, design_system.py가 핵심 실행 파일이다.
- 생성 결과의 ui-ux-pro-max/SKILL.md frontmatter는 name ui-ux-pro-max, description UI/UX design intelligence with searchable database를 사용한다.
- 임시 디렉터리는 probe 종료 후 제거했으며 TTScore 저장소에는 생성 파일이 남지 않았다.

### TTScore 로컬 구조

- TTScore에는 .codex 디렉터리가 없다.
- .agents/skills와 .claude/skills는 모두 ../mydocs/skills를 가리키는 심볼릭 링크다.
- 저장소 루트에는 .codex 심볼릭 링크나 추적 경로가 없다.
- mydocs/skills/README.md는 mydocs/skills/{skill-name}/SKILL.md를 Agent Skill 진실 원천으로 규정한다.
- 현재 mydocs/skills와 skills-lock.json에는 UUPM 항목이 없다. skills-lock.json은 외부 source와 원래 skillPath를 기록하지만, upstream Codex 생성 경로 .codex/skills와 TTScore local path를 동시에 표현하는 기존 항목은 없다.
- 기존 frontend-design Skill과 src/app/globals.css의 TTScore 디자인 토큰은 유지 대상이다.

## 결정

- Stage 2에서 registry package ui-ux-pro-max-cli@2.11.0을 pnpx로 실행한다.
- pnpx 실행은 저장소 밖의 명시적인 임시 staging directory에서만 수행한다. 저장소 루트에서 CLI를 직접 실행하지 않는다.
- 임시 staging 결과 중 .codex/skills 아래의 banner-design, brand, design, design-system, slides, ui-styling, ui-ux-pro-max 7개 디렉터리를 mydocs/skills/로 복사한다.
- 저장소 루트에는 .codex 심볼릭 링크가 없으므로 upstream 경로가 자동으로 연결된다고 가정하지 않는다. pnpx는 임시 staging directory에서만 실행하고, 생성 결과를 저장소의 기존 mydocs/skills 진실 원천으로 반영한다.
- .agents/skills와 .claude/skills의 기존 심볼릭 링크를 수정하지 않고, mydocs/skills 아래의 승인된 7개 Skill을 두 경로가 함께 인식하게 한다.
- skills-lock.json은 이번 task에서 수정하지 않는다. 기존 lock의 source/path 규칙으로 local path를 임의 등록하면 upstream source와 재현 계약이 왜곡되므로, release·package·local 파일 hash를 이 기술 조사와 단계 보고서에 기록한다.
- UUPM은 검색 가능한 UI/UX 지침과 anti-pattern 검토에 사용하고, frontend-design은 TTScore의 미감·타이포그래피·시각적 개성 검토에 사용한다. 충돌 시 사용자 요구, 기존 TTScore 토큰과 접근성 계약, 승인된 task 범위를 우선한다.

## 비결정 / 보류

- UUPM이 제안한 디자인 시스템을 TTScore 공식 문서나 전역 디자인 토큰으로 승격할지는 결정하지 않는다. 이번 task의 파일럿 평가와 후속 task 후보로만 기록한다.
- UUPM 생성 파일의 장기 업데이트 자동화는 결정하지 않는다. 이후 upstream release 변경 시 별도 task에서 source, hash, migration 영향을 검토한다.
- 대표 UI 평가에서 발견되는 제품 코드 수정은 이번 task에서 구현하지 않고 별도 Issue 후보로 분리한다.

## 적용 영향

- Stage 2는 upstream이 생성한 7개 UUPM Skill 디렉터리를 추가하며 .codex 디렉터리는 추가하지 않는다.
- Stage 3은 TTScore의 홈 화면, 공통 Shell, Button, 전역 토큰을 UUPM 기준으로 평가하고 결과를 이 문서에 추가한다.
- Stage 4 허용 경로는 mydocs/plans, mydocs/skills 아래의 승인된 7개 UUPM Skill, mydocs/tech, mydocs/working으로 제한하며 skills-lock.json은 변경하지 않는다.
- UUPM을 실제 제품 화면 구현에 사용할 때도 저장소 로컬 Skill과 기존 frontend-design·TTScore 토큰 우선순위를 유지한다.

## 참고 링크

- [UUPM v2.11.0 release](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/releases/tag/v2.11.0)
- [UUPM skill.json](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/v2.11.0/skill.json)
- [UUPM Codex template](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/v2.11.0/cli/assets/templates/platforms/codex.json)
- [TTScore Skill structure](../skills/README.md)
