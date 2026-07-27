# Task #182 최종 결과보고서 — CSP 안전한 정적 UI 레이아웃 계약

GitHub Issue: [#182](https://github.com/kdm1jkm/ttscore/issues/182)

## 작업 요약

- 대상 이슈: #182
- 단계 수: 3
- 작업 목적: 유한하거나 CSS로 계산 가능한 UI 레이아웃을 React inline style에서 정적 CSS로 옮기고, production CSP를 완화하지 않은 채 SSR·client navigation geometry를 일치시킨다.

`src/app`, `src/components`를 전수 조사한 결과 남은 React inline style은 competition node depth 계산 한 곳이었다. 이 값을 0~6의 명시적 class mapping과 external CSS로 전환했다. Task #176에서 병합된 matrix 정적 utility는 별도 자동 검사와 production 브라우저 시나리오로 재검증했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/competition-console.tsx` | depth를 0~6 index로 제한하고 정적 class를 선택 | competition runtime tree 들여쓰기 |
| `src/app/globals.css` | depth별 0~7.2rem logical margin class 정의 | production external CSS |
| `tests/ui/csp-safe-layout.test.ts` | inline style 전수 검사, competition depth mapping, matrix static utility, strict CSP 계약 추가 | 저장소 수준 회귀 방어 |
| `mydocs/plans/task_182.md` | 수행 범위·설계·검증 기준 | 내부 작업 계획 |
| `mydocs/plans/task_182_impl.md` | 3개 Stage 산출물·검증·커밋 계약 | 내부 구현 계획 |
| `mydocs/working/task_182_stage1.md` | 인라인 스타일 전수 조사와 테스트 결과 | 단계 이력 |
| `mydocs/working/task_182_stage2.md` | 정적 CSS 전환과 표적 검증 결과 | 단계 이력 |
| `mydocs/working/task_182_stage3.md` | 전체·production 브라우저 검증과 종료 결과 | 단계 이력 |
| `mydocs/report/task_182_report.md` | 수용 기준과 최종 결과 통합 | 최종 보고 |

데이터 구조, 경기 기능, Realtime, 접근 코드, 사용자 입력, 권한 경계와 CSP 헤더는 변경하지 않았다.

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. 개발 규칙은 코드 테스트에 두고 이슈별 근거는 승인된 `mydocs/` 작업 산출물에 남겼다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_182*.md` | OK | 계획 문서 명명·폴더 규칙 일치 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_182_stage1.md`~`stage3.md` | OK | 단계별 결과 위치 일치 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_182_report.md` | OK | 최종 결과 위치 일치 |
| 공식 제품 문서 | 해당 없음 | 변경 없음 | OK | 외부 공개 계약 변경 없음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| `src/app`, `src/components` React `style` prop 사용처 | 1 | 0 |
| `CSSProperties` 사용처 | 0 | 0 |
| competition depth 정적 class | 0 | 7 |
| 지원 들여쓰기 범위 | runtime 계산 0~7.2rem | external CSS 0~7.2rem |
| CSP-safe layout 자동 테스트 | 0 | 4 |
| 전체 자동 테스트 | 516개(Task #176 기준) | 521개, 전부 통과 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| matrix의 서버 렌더와 클라이언트 복귀 후 계산 너비가 같다. | OK — 390px에서 direct·back·reload 모두 table 404px, wrapper 369/404px |
| competition node 들여쓰기가 진입 경로와 관계없이 동일하다. | OK — root 0px, child 19.2px가 direct·back·reload 및 desktop·mobile에서 동일 |
| production CSP 위반으로 핵심 레이아웃 값이 무효화되지 않는다. | OK — 두 대상 모두 style attribute 없음, 브라우저 error·warning 로그 0건 |
| 가능한 UI 계산에 React inline `style`을 사용하지 않는다. | OK — `src/app`, `src/components` 전수 검사 결과 0개 |
| CSP 정책은 현재 강도를 유지한다. | OK — nonce `style-src` 유지, `unsafe-inline`·`style-src-attr` 없음 |
| 관련 자동 테스트와 production 브라우저 시나리오가 통과한다. | OK — origin/main 통합 후 521/521 test, lint, build 통과; port 10182 시나리오 통과 |
| 대표 모바일·데스크톱 viewport에서 레이아웃을 확인한다. | OK — 390×844와 1280×900 확인 |
| 검증 환경을 종료한다. | OK — `PORT_10182_FREE`, `NO_TASK182_CONTAINERS` |

자동 검증:

- `pnpm lint`: 311 files, 오류 없음
- `pnpm test`: origin/main 통합 후 87 suites, 521 tests, 521 pass, 0 fail
- `pnpm build`: Next.js 16.2.10 Turbopack production build 성공
- `git diff --check`: 경고 없음
- production CSS: depth class 0~6과 0·1.2·2.4·3.6·4.8·6·7.2rem 모두 생성

보안 검토:

- production CSP를 완화하지 않았다.
- 새 inline style, 사용자 제공 HTML, secret, API endpoint, 인증·인가 또는 데이터 전송 경계를 추가하지 않았다.
- React가 선택하는 값은 유한한 내부 depth index뿐이며 external CSS class 이름으로 제한된다.

### 단계별 검증 결과

- Stage 1: [task_182_stage1.md](../working/task_182_stage1.md) — 유일한 inline style을 식별하고 matrix·CSP 계약을 9/9 표적 테스트로 고정
- Stage 2: [task_182_stage2.md](../working/task_182_stage2.md) — competition depth 정적 CSS 전환, 14/14 표적 테스트와 lint 통과
- Stage 3: [task_182_stage3.md](../working/task_182_stage3.md) — 520/520 전체 테스트, build, production geometry·CSP·종료 검증 통과

## `origin/main` 통합과 충돌 검토

GitHub branch protection이 PR #192의 최신 base 반영을 요구해 승인된 merge가 거부되었으므로, 진행 불가능 조건에 따라 최신 `origin/main`을 merge commit으로 통합했다.

- 통합 기준: `origin/main` `f16f98f2`
- 통합 커밋: `bd6a091a` (`Merge remote-tracking branch 'origin/main' into local/task182`)
- 텍스트 충돌: 없음
- 변경 inventory: Task #187의 경기방 참가자 이름 입력·검증 코드, 테스트와 작업 문서
- 의미 충돌: 없음 — Task #182의 competition/CSP 변경 파일과 Task #187의 제품 코드 변경 파일이 겹치지 않았다.
- targeted 검증: CSP-safe layout·competition UI·matrix mobile layout·HTTP CSP 14/14 통과
- 통합 검증: lint 311 files, 521/521 tests, Next.js 16.2.10 production build, `git diff --check` 통과

Task #187이 전체 테스트 1개를 추가해 최초 게시 전 520개에서 통합 후 521개로 증가했다. Task #182의 production 브라우저 geometry 결과와 정적 CSS 계약은 변경되지 않았다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 competition browser fixture는 depth 0·1을 렌더했다. depth 2~6은 source mapping 테스트와 production CSS 산출물로 검증했지만 각 depth를 실제 UI fixture에서 렌더하지는 않았다.
- 정적 검사는 React의 `style` prop과 `CSSProperties`를 방어한다. DOM API로 직접 `style`을 조작하는 새로운 코드 패턴까지 일반 검사하지는 않는다. 현재 대상 디렉터리 조사에서는 해당 사용처가 없었다.

### 후속 작업 후보

- 없음. 더 깊은 competition fixture가 제품 시나리오에 추가되면 기존 `csp-safe-layout` mapping 계약과 함께 브라우저 depth 2~6 geometry를 보강할 수 있다.

## 작업지시자 승인 요청

- Task #182의 구현, 3개 Stage 보고서, production 검증과 최종 결과보고서 작성까지 완료했다.
- 작업지시자가 승인한 범위는 최종보고서까지이므로 원격 push와 PR 게시·merge는 수행하지 않았다.
- 다음 단계인 `publish/task182` 원격 push와 PR 게시를 진행하려면 별도 지시가 필요하다.
