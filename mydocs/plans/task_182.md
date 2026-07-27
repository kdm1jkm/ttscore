# 수행계획서: Task #182 동적 UI 레이아웃 계산의 CSP 안전한 정적 CSS 전환

GitHub Issue: [#182](https://github.com/kdm1jkm/ttscore/issues/182)

## 목적

production CSP에서 서버 렌더링 결과와 hydration·클라이언트 전환 결과가 달라지지 않도록, 유한하거나 CSS로 계산 가능한 UI 레이아웃 값을 React 인라인 `style`이 아닌 생성된 정적 CSS로 표현한다. CSP를 완화하지 않은 채 현황 matrix 폭과 competition tree 들여쓰기의 렌더 경로별 geometry를 일치시키고, 같은 유형의 인라인 레이아웃 계산이 재도입되지 않게 한다.

## 배경

Task #176 재검증에서 production CSP가 서버 렌더링된 인라인 CSS 변수를 차단하고, 클라이언트 전환에서 React가 같은 값을 적용하면서 현황 UI의 크기가 달라지는 문제가 확인되었다. 현재 `origin/main`에는 Task #176의 matrix 폭 정적 utility 전환이 병합되어 있으므로, 본 task는 이를 별도 기준으로 검사하고 검증한다. 이슈에서 명시한 대로 Task #176의 기존 브랜치 변경을 검토 없이 승계하지 않는다.

현재 `src/app/competition-console.tsx`에는 node 깊이를 `marginInlineStart` 인라인 스타일로 계산하는 사용처가 남아 있다. 깊이는 최대 6으로 제한되는 유한 값이므로 정적 CSS utility 또는 class mapping으로 대체할 수 있다.

## 범위

### 포함

- `src/app`, `src/components`의 런타임 React 인라인 스타일 사용처를 조사·분류한다.
- 참가자 수 기반 matrix 폭이 생성된 정적 CSS utility로만 표현되는지 회귀 검증한다.
- competition node 깊이 기반 들여쓰기를 CSP 안전한 정적 CSS로 전환한다.
- 유한한 레이아웃 값에 React 인라인 `style`을 쓰지 않도록 표적 정적 검사를 추가한다.
- production CSP를 유지한 상태에서 직접 진입·클라이언트 전환·뒤로가기·새로고침의 대표 viewport geometry를 비교한다.

### 제외

- `style-src 'unsafe-inline'`, `style-src-attr` 등 CSP 완화
- canvas·SVG 좌표·연속 사용자 입력처럼 정적 CSS로 표현할 수 없는 값의 강제 전환
- 현황표 또는 competition console의 시각 재설계
- 데이터 구조, 경기 기능, Realtime 계약 변경
- Task #176 브랜치의 변경을 검토 없이 가져오는 작업

## 설계 방향

- Tailwind v4의 `@source inline`, `@utility`, 정적 class mapping, data attribute 중 값의 유한성과 표현 범위에 맞는 방식을 선택한다.
- competition tree 깊이는 현재 상한(6)을 유지하고, 컴포넌트는 계산 결과에 대응하는 정적 class만 선택하게 한다. CSS는 여백 값을 소유한다.
- matrix의 참가자 수 utility(1~64)와 aggregate 열 보정은 기존 생성 CSS 계약을 정적 테스트로 확인한다.
- 인라인 스타일은 조사 결과를 명시적으로 분류한다. 예외가 꼭 필요하면 값의 성격과 CSP 영향, 대체 불가 사유를 테스트 또는 개발 규칙에서 확인 가능하게 남긴다.
- CSP 헤더의 강도는 변경하지 않으며, 브라우저 검증은 Task #182 포트 `10182`의 production `start`를 사용한다.

## 문서 위치 판단

이번 task의 개발 규칙은 특정 이슈의 조사·승인·검증 맥락에 종속되므로 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`의 작업 산출물로 남긴다. 사용자·기여자용 공식 문서나 API 계약을 새로 만들지 않는다. 재발 방지 규칙은 코드 테스트로 표현하며 `mydocs/manual`은 변경하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_182.md` 등 | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/` | `docs/` | 이슈별 계획·단계 결과·최종 보고의 추적 기록이다. |
| 해당 없음 | 공식 문서 | 사용자·기여자 | 해당 없음 | `docs/` | 외부 공개 계약이나 사용 방법을 변경하지 않는다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_182.md`
- `mydocs/plans/task_182_impl.md`
- `mydocs/working/task_182_stage{N}.md`
- `mydocs/report/task_182_report.md`
- `tests/ui/csp-safe-layout.test.ts` 또는 기존 CSP/UI 테스트 확장

수정:

- `src/app/competition-console.tsx`
- `src/app/globals.css`
- matrix·CSP 관련 기존 테스트 파일(조사 결과에 따라 선택)

## 잠정 단계

- **Stage 1 — 인라인 스타일 전수 조사와 재발 방지 계약 확정**
  - 사용처를 유한 레이아웃 값·불가피한 동적 값·비대상으로 분류하고 정적 검사 테스트를 추가한다.
  - 검증: 대상 디렉터리 검색 결과와 새 테스트가 의도한 허용·금지 경계를 검증한다.
- **Stage 2 — competition tree 들여쓰기 정적 CSS 전환**
  - 깊이 상한을 보존하는 정적 class/CSS utility를 구현하고 기존 시각 구조를 유지한다.
  - 검증: 컴포넌트 소스와 CSS 생성 계약, 관련 UI 테스트를 검증한다.
- **Stage 3 — matrix 회귀와 production CSP 브라우저 시나리오 검증**
  - matrix 폭 static utility 계약을 확인하고 production CSP에서 대표 모바일·데스크톱 viewport의 직접 진입·전환·뒤로가기·새로고침 geometry를 비교한다.
  - 검증: 표적 테스트, `pnpm lint`, `pnpm test`, `pnpm build`, Task #182 포트 `10182` production 시나리오 및 서버 종료 기록을 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n 'style=\\{' src/app src/components` 결과를 분류하고 정적 검사 테스트를 실행한다.
- Stage 2
  - competition console·CSS·UI 표적 테스트를 실행한다.
- Stage 3
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `pnpm start -p 10182`에서 production CSP 브라우저 시나리오를 실행하고 종료를 확인한다.

### 통합 검증

- matrix의 SSR·클라이언트 전환·뒤로가기·새로고침 뒤 폭이 같은지 확인한다.
- competition node 들여쓰기가 진입 경로와 무관하게 같은지 확인한다.
- production CSP에 `unsafe-inline` 또는 `style-src-attr` 완화가 추가되지 않았는지 확인한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **Tailwind 생성 누락**: 동적으로 조합한 class가 CSS에 생성되지 않을 수 있다. `@source inline` 또는 명시 mapping과 소스 기반 회귀 테스트로 방어한다.
- **정적 검사 과잉 차단**: 정당한 비레이아웃 동적 스타일을 차단할 수 있다. 조사 결과에 따라 검사 범위와 예외 기준을 최소화한다.
- **production 브라우저 재현 환경**: CSP·라우팅 시나리오는 로컬 데이터와 브라우저 상태에 영향을 받는다. Task 포트와 viewport·경로·관측 geometry를 단계 보고서에 기록한다.

## 승인 요청 사항

- Task #176의 이미 병합된 matrix 정적 CSS 구현은 현 기준에서 회귀 검증하되, 이 task의 구현 범위는 남은 인라인 레이아웃 전환과 재발 방지에 둡니다.
- 유한 depth 들여쓰기는 정적 CSS class/utility로 전환하고 CSP 정책은 변경하지 않습니다.
- 공식 문서 변경 없이 이슈별 작업 산출물과 코드 테스트만 추가·수정합니다.

승인되면 `task_182_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
