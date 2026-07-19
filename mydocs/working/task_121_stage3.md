# Task #121 Stage 3 단계 보고서

GitHub Issue: [#121](https://github.com/kdm1jkm/ttscore/issues/121)
구현계획서: [`task_121_impl.md`](../plans/task_121_impl.md)
Stage: 3

## 단계 목적

저장소 로컬에 도입한 UI/UX Pro Max(UUPM)를 TTScore 대표 UI에 파일럿 적용해 검색 결과의 유효성, 기존 디자인 계약과의 충돌, 후속 UI 개선 후보를 확인한다. 이번 단계의 범위는 조사와 검증 문서화이며 제품 소스 수정은 포함하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/tech/task_121_uupm_adoption.md` | UUPM 검색 결과, TTScore UI 대조 결과, 접근성·반응형 검증 결과, Skill 간 우선순위를 추가했다. |
| `mydocs/working/task_121_stage3.md` | Stage 3 목적, 검증 명령, 결과, 잔여 위험, 다음 단계 영향을 기록했다. |
| 제품 소스 | 변경하지 않았다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 조사 문서는 원문을 보존하고 `적용 영향` 뒤에 Stage 3 파일럿 평가 절을 추가했다. 제품 소스, API, 동작, `skills-lock.json`, upstream Skill 본문은 변경하지 않았다. 브라우저 검증을 위해 생성된 저장소 로컬 `node_modules`는 Git 추적 대상이 아니며 보고서 산출물에 포함하지 않는다.

## 검증 결과

실행 명령:

```text
$bundledPython = "C:\Users\kdm1j\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
pnpx --yes ui-ux-pro-max-cli@2.11.0 init --ai codex
& $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "table tennis tournament scoreboard real-time standings" --design-system -f markdown -p TTScore
& $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "responsive layout" --stack nextjs
& $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "form validation" --stack nextjs
& $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "animation accessibility z-index loading" --domain ux
& $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "real-time tournament standings scoreboard" --domain chart
& $bundledPython .agents/skills/ui-ux-pro-max/scripts/search.py "table tennis sports scoreboard" --domain product
pnpm with current install --frozen-lockfile
node_modules/.bin/next.cmd dev -p 10121
GET /
viewport: 320x800, 375x800, 768x900, 1280x900
git diff --check
```

결과:

- OK — UUPM의 design-system 검색에서 실시간 운영형 패턴, 상태 색상, 스캔 가능한 정보 계층, 복잡한 그림자·3D 배제를 확인했다. AI-Native 스타일과 Cinzel/Josefin Sans 글꼴 추천은 TTScore 맥락과 맞지 않아 채택하지 않았다.
- OK — Next.js 검색에서 루트 폰트 일관성, 반응형 컨테이너, 레이아웃 시프트 방지, 서버 입력 검증과 비동기 제출 피드백 지침을 확인했다.
- OK — UX 검색에서 비동기 로딩 피드백, stacking context, 장식 목적의 무한 애니메이션 금지 지침을 확인했다. Chart/Product 검색 결과는 현재 홈이 아닌 향후 순위·현황표 화면의 참고로 제한했다.
- OK — 저장소 로컬 개발 서버에서 `/`가 `200`으로 응답했다. 320×800, 375×800, 768×900, 1280×900에서 가로 오버플로가 없었고 CTA 높이는 44px, 링크 목적지는 `/create`였다.
- OK — Pretendard 로컬 폰트와 의미 기반 TTScore 토큰이 유지되고, 현재 홈의 제목·설명·CTA 계층이 UUPM의 스캔 가능한 운영형 방향과 충돌하지 않음을 확인했다.
- MISS — 기본 primary `#14936b`와 흰색 텍스트의 대비율은 약 `3.88:1`로 일반 텍스트 기준 4.5:1에 미달한다. 제품 코드 수정 없이 별도 UI 개선 후보로 기록했다.
- MISS — 브라우저 자동화 하네스의 키 입력 검증에서는 활성 요소가 `BODY`에 남아 실제 Tab 포커스 이동을 확정하지 못했다. 소스의 링크 `href`, `a:focus-visible` 외곽선, Button `focus-visible` 링은 확인했으며 Stage 4에서 재검증한다.
- OK — 검증 후 개발 서버를 종료해 포트 `10121`을 점유한 프로세스를 남기지 않았다.
- OK — Stage 3 진입 전 최신 `origin/main`을 rebase가 아닌 merge로 `local/task121`에 반영했다. 충돌은 없었고 merge commit은 `b4c797b8`이다.
- OK — `git diff --check`가 통과했으며 제품 소스와 `skills-lock.json` 변경은 없다.

## 잔여 위험

- primary 버튼 대비율 3.88:1 문제는 시각 토큰 또는 버튼 조합 변경이 필요할 수 있다. 별도 승인 없이 수정하지 않는다.
- 실제 Tab 키 포커스 이동은 현재 브라우저 하네스에서 확정하지 못했다. 브라우저 기반 수동 또는 더 직접적인 키보드 검증이 필요하다.
- 향후 실시간 갱신·비동기 방 생성·순위 차트가 추가되면 로딩 상태, 서버 검증, 오류·재시도, reduced-motion, 표 대체 표현을 함께 설계해야 한다.
- Stage 2에서 `origin/main`을 merge했으므로 Stage 4 변경 목록에는 Task #109에서 유입된 upstream 변경이 함께 보일 수 있다. 이를 Task #121 제품 변경으로 오인하지 않도록 기준 커밋과 변경 소유권을 구분한다.

## 다음 단계 영향

- Stage 4에서는 UUPM 검색 스크립트가 저장소 로컬 Skill에서 재현되는지, 기존 `frontend-design`과의 우선순위 문서가 유지되는지, 허용 경로 밖 변경이 없는지 검증한다.
- 이번 단계에서 발견한 대비율·키보드 포커스·reduced-motion·비동기 오류 처리는 제품 수정이 아니라 후속 작업 후보로 전달한다.
- Stage 4에서 제품 소스를 수정하려면 별도 단계 승인과 작업 범위 확인을 먼저 받는다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4 통합 검증으로 진행한다.
