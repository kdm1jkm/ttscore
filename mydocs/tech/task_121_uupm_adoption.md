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
- Stage 4 허용 경로는 package.json, mydocs/plans, mydocs/skills 아래의 승인된 7개 UUPM Skill, mydocs/tech, mydocs/working으로 제한하며 skills-lock.json은 변경하지 않는다. package.json의 lint는 제품 코드·테스트·운영 스크립트·Next/PostCSS 설정만 검사하고, UUPM 생성 파일 자체는 수정하지 않는다.
- UUPM을 실제 제품 화면 구현에 사용할 때도 저장소 로컬 Skill과 기존 frontend-design·TTScore 토큰 우선순위를 유지한다.

## Stage 3 파일럿 평가

2026-07-19에 UUPM 검색 결과를 TTScore 홈 화면과 대조했다. 평가 범위는 `src/app/page.tsx`, `src/app/new-room-form.tsx`, `src/components/ttscore/app-chrome.tsx`, `src/components/ui/button.tsx`, `src/app/globals.css`, `src/app/layout.tsx`이다. 이번 단계에서는 제품 소스를 수정하지 않고 조사·검증 문서만 변경했다.

### UUPM 검색 결과와 적용 판단

| 검색 범위 | 확인한 지침 | TTScore 적용 판단 |
|---|---|---|
| `--design-system` + 탁구 대회·실시간 순위 키워드 | Real-Time / Operations Landing 패턴, 상태 색상, 스캔 가능한 정보 계층, 과도한 그림자·3D 배제 | 홈 화면의 단순한 제목·설명·주요 CTA 구조와 방향이 맞는다. 상태표와 순위 화면을 추가할 때만 상태 색상을 제한적으로 확장한다. |
| 같은 결과의 AI-Native 스타일·Cinzel/Josefin Sans 글꼴 제안 | 검색 데이터의 일반적 추천이지만 TTScore 제품 맥락과 불일치 | 채택하지 않는다. 기존 Pretendard와 TTScore 토큰, `frontend-design`의 제품 고유성 지침을 우선한다. |
| Next.js `responsive layout` | 루트 레이아웃의 폰트 일관성, 반응형 이미지 컨테이너, 레이아웃 시프트 방지 | 로컬 폰트를 `layout.tsx`에서 적용한 현재 구조를 유지한다. 향후 이미지·비동기 콘텐츠를 추가하면 공간 예약 또는 skeleton을 적용한다. |
| Next.js `form validation` | 서버 입력 검증, Zod 등 검증 계층, Server Actions | 현재 홈 CTA에는 즉시 수정하지 않는다. 방 생성 입력이 비동기화될 때 서버 검증과 필드 인접 오류·재시도 안내를 별도 구현 범위로 등록한다. |
| UX `animation accessibility z-index loading` | 비동기 피드백, stacking context, 장식 목적의 무한 애니메이션 금지 | 현재 정적 홈에 애니메이션을 추가하지 않는다. 실시간 갱신이나 제출 상태를 표현할 때만 로딩 피드백과 reduced-motion을 함께 설계한다. |
| Chart `real-time tournament standings scoreboard` | 실시간 KPI의 가시성, 일시정지, 색상 외 식별 수단, 표 대체 | 홈 화면에는 차트가 없어 적용 대상이 없다. 순위·현황표 화면에서 차트가 필요해질 때 접근 가능한 표와 reduced-motion을 함께 검토한다. |
| Product `table tennis sports scoreboard` | 스포츠 제품의 에너지감, 팀 색상, 데이터 중심 화면 | 향후 경기 현황 화면의 보조 방향으로만 기록한다. 홈 화면의 여백과 단순한 진입 흐름을 바꾸지는 않는다. |

### 현재 UI 대조 결과

- 유지: `layout.tsx`의 Pretendard 로컬 폰트, `globals.css`의 의미 기반 토큰, 한국어 안내 문구, `/create`로 연결되는 명확한 CTA, 44px 높이의 홈 CTA, 복잡한 그림자·3D·이모지 아이콘이 없는 현재 홈 화면.
- 유지: 홈 화면은 `max-width`와 모바일 폭 보정을 사용하며, 공통 Shell과 페이지 Shell이 같은 반응형 계약을 공유한다.
- 후속 후보: 기본 primary 색상 `#14936b`에 흰색 텍스트를 조합한 대비율은 약 `3.88:1`로, 일반 텍스트 기준 4.5:1에 미달한다. `#667085`/`#f6f7f9`는 약 `4.64:1`, `#111827`/`#f6f7f9`는 약 `16.55:1`, 다크 모드의 `#06281f`/`#34d399`는 약 `8.21:1`이다. primary 색상 또는 버튼 텍스트 조합 변경은 별도 승인된 UI 작업으로 분리한다.
- 후속 후보: 공통 Button의 기본 높이는 40px이고 일부 아이콘 변형은 44px 미만이다. 모바일 터치 화면에 아이콘 버튼을 추가할 때 최소 터치 영역을 별도로 감사한다.
- 후속 후보: 전역 reduced-motion 정책은 아직 추가하지 않았다. 실제 모션을 도입하는 작업에서 전역 또는 컴포넌트 단위의 `prefers-reduced-motion` 처리를 함께 설계한다.
- 후속 후보: 비동기 방 생성으로 전환할 때 제출 중 상태, 오류 메시지, 재시도 흐름, 서버 측 입력 검증을 추가한다.

### 검증 방법과 한계

- 저장소 의존성이 없는 상태에서 `pnpm with current install --frozen-lockfile`로 저장소 로컬 `node_modules`를 준비했다. 패키지 매니저 버전 불일치로 일반 `pnpm` 실행이 대기하는 환경이어서 개발 서버는 동일한 저장소 의존성의 `node_modules/.bin/next.cmd dev -p 10121`로 기동했다. npm/npx는 사용하지 않았다.
- 개발 서버에서 `/` 요청이 `200`으로 응답했고, 320×800, 375×800, 768×900, 1280×900 뷰포트 모두 문서 가로 오버플로가 없었다. 홈 제목·설명·CTA의 폭이 각 화면에 맞게 줄어들었고 CTA 높이는 44px, 링크 목적지는 `/create`였다.
- 브라우저 자동화 하네스는 키 입력 뒤 포커스를 `BODY`로 유지해 실제 Tab 포커스 이동을 확정하지 못했다. 다만 소스에는 링크의 `href`, `a:focus-visible` 외곽선, Button의 `focus-visible` 링 계약이 있다. 키보드 전용 검증은 Stage 4 또는 별도 브라우저 검증에서 재확인한다.
- 개발 서버는 검증 후 종료했으며 포트 `10121`을 점유한 프로세스를 남기지 않았다.

### Skill 간 우선순위

UUPM은 검색 가능한 패턴·접근성 체크리스트·anti-pattern 탐지에 사용하고, `frontend-design`은 TTScore의 탁구 제품 맥락과 시각적 개성을 판단하는 기준으로 사용한다. 두 지침이 일반 추천과 기존 제품 계약 사이에서 충돌할 때는 사용자 요구, 저장소의 기존 토큰·접근성 계약, 승인된 작업 범위, 그 다음 UUPM의 일반 추천 순서로 판단한다. 따라서 이번 파일럿은 UUPM의 검색 결과를 기록하되 전역 디자인 토큰 교체나 홈 화면 재설계를 승인하지 않는다.

## 참고 링크

- [UUPM v2.11.0 release](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/releases/tag/v2.11.0)
- [UUPM skill.json](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/v2.11.0/skill.json)
- [UUPM Codex template](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/v2.11.0/cli/assets/templates/platforms/codex.json)
- [TTScore Skill structure](../skills/README.md)
