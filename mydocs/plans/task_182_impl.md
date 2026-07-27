# Task #182 구현계획서 — CSP 안전한 정적 UI 레이아웃 계약

수행계획서: [`task_182.md`](task_182.md)
GitHub Issue: [#182](https://github.com/kdm1jkm/ttscore/issues/182)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 인라인 레이아웃 사용처와 금지 계약 확정 | `tests/ui/csp-safe-layout.test.ts` | 표적 정적 검사, CSP 테스트 |
| 2 | competition tree 들여쓰기 정적 CSS 전환 | `competition-console.tsx`, `globals.css` | 표적 UI 테스트, lint |
| 3 | production CSP 통합 검증 | Stage 3 보고서, 필요 시 테스트 보정 | 전체 test/build, port 10182 브라우저 시나리오 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_182.md`, `task_182_impl.md` | OK | 승인 범위와 단계 계약이다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_182_stage1.md` ~ `task_182_stage3.md` | OK | 단계별 구현·검증 근거다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_182_report.md` | OK | 수용 기준 결과를 장기 보관한다. |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 사용자·기여자용 계약을 변경하지 않는다. |

## Stage 1 — 인라인 레이아웃 사용처와 금지 계약 확정

### 산출물

신규:

- `tests/ui/csp-safe-layout.test.ts`
- `mydocs/working/task_182_stage1.md`

확인 대상:

- `src/app/**/*.{ts,tsx}`
- `src/components/**/*.{ts,tsx}`
- `src/app/globals.css`
- `src/server/csp.ts`
- `tests/ui/room-mobile-layout.test.ts`
- `tests/http/content-security-policy.test.ts`

### 변경 내용

- React `style` prop과 `CSSProperties` 사용처를 전수 조사해 유한 레이아웃 계산, 불가피한 연속 동적 값, 비대상으로 분류한다.
- 현재 확인된 유일한 `style` prop인 competition node 깊이 계산을 금지 대상으로 고정한다.
- matrix가 `matrix-members-{N}` 정적 utility와 aggregate class를 사용하고 runtime inline style을 사용하지 않는 계약을 통합 정적 검사에 포함한다.
- strict production CSP에 `unsafe-inline` 또는 `style-src-attr`이 추가되지 않는 기존 보안 계약을 함께 확인한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/csp-safe-layout.test.ts tests/ui/room-mobile-layout.test.ts tests/http/content-security-policy.test.ts
git diff --check
```

### 커밋

```text
Task #182 Stage 1: CSP 안전한 레이아웃 정적 검사 추가
```

## Stage 2 — competition tree 들여쓰기 정적 CSS 전환

### 산출물

수정:

- `src/app/competition-console.tsx`
- `src/app/globals.css`
- `tests/ui/csp-safe-layout.test.ts`

신규:

- `mydocs/working/task_182_stage2.md`

### 변경 내용

- 현재 `Math.min(node.depth - 1, 6) * 1.2rem` 계산을 깊이 1~7 이상에 대응하는 유한 class mapping으로 옮긴다.
- component는 depth를 정규화해 정적 class를 선택하고, 실제 margin 값은 stylesheet가 소유한다.
- 기존 최대 7.2rem 들여쓰기, logical `margin-inline-start`, tree marker와 markup을 보존한다.
- React inline `style`과 `CSSProperties`를 제거하고, Tailwind production CSS 생성에서 모든 class가 보존되는 형태를 사용한다.

### 검증

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/csp-safe-layout.test.ts tests/event-competition-ui.test.ts tests/ui/room-mobile-layout.test.ts tests/http/content-security-policy.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #182 Stage 2: competition 들여쓰기를 정적 CSS로 전환
```

## Stage 3 — production CSP 통합 검증

### 산출물

신규:

- `mydocs/working/task_182_stage3.md`

수정:

- Stage 1~2 테스트가 실제 production 결과와 어긋나는 경우에만 관련 테스트를 최소 보정

### 변경 내용

- production build 결과에서 matrix member utility와 competition depth class가 생성되는지 확인한다.
- 대표 모바일·데스크톱 viewport에서 matrix의 직접 진입·경기 입력 복귀·새로고침 geometry를 비교한다.
- competition tree의 직접 진입·클라이언트 전환·뒤로가기·새로고침에서 node 들여쓰기와 CSP console 위반을 비교한다.
- 검증 종료 후 port `10182`와 local Supabase 실행 상태가 남지 않았는지 확인한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

production 수동 검증:

- `pnpm local:final -- 182`로 production 서버와 격리된 local Supabase를 기동한다.
- 앱 HTTP port는 `10182`를 사용하며 점유 중이면 다른 port로 전환하지 않는다.
- 390px와 대표 desktop viewport에서 matrix direct·return·reload geometry를 비교한다.
- competition tree direct·client navigation·back·reload의 computed `margin-inline-start`를 비교하고 CSP 위반이 없는지 확인한다.
- 앱과 `ttscore-local-final-182` local Supabase가 종료되었는지 확인한다.

### 커밋

```text
Task #182 Stage 3: production CSP 레이아웃 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- matrix 서버 렌더와 client 복귀 후 계산 폭이 같아야 한다.
- competition node 들여쓰기는 진입 경로와 관계없이 같아야 한다.
- production CSP에 `unsafe-inline` 또는 `style-src-attr` 완화가 없어야 한다.
- `src/app`, `src/components`에서 예외로 승인되지 않은 React inline `style`이 없어야 한다.

## 커밋

- 단계 산출물과 `mydocs/working/task_182_stage{N}.md`를 같은 단계 커밋에 묶는다.
- 최종보고서는 모든 Stage 커밋과 통합 검증 후 `Task #182: 최종 보고서 작성`으로 별도 커밋한다.

## 단계 의존성

- Stage 2는 Stage 1에서 금지 대상과 테스트 계약을 확정한 뒤 진행한다.
- Stage 3은 Stage 2 정적 CSS 전환과 표적 검증 통과 후 진행한다.
- 작업지시자가 최종보고서까지 명시 승인했으므로 승인된 범위와 설계 안에서는 Stage 사이를 연속 진행한다.
- 최종보고서 커밋 이후 PR 게시·push·merge는 별도 명시 승인 전 수행하지 않는다.

## 위험과 대응

- **정적 class 생성 누락**: 유한 class를 소스에 명시하고 production build 산출물에서 각 margin 값이 생성되는지 확인한다.
- **정적 검사 과잉 차단**: 검사 범위를 `src/app`, `src/components`의 React style prop과 `CSSProperties`로 한정하고, 새 예외는 이유가 코드에 드러나야만 허용한다.
- **브라우저 fixture 제약**: competition tree 또는 matrix 데이터 생성이 어려우면 자동 계약과 production CSS 산출물을 우선 검증하고 미수행 시나리오는 최종보고서의 검증 한계로 명시한다.
- **서버 잔류**: production 검증 후 port와 Compose project를 확인한다.

## 승인 기록

- 2026-07-27 작업지시자가 “최종보고서까지 승인”하여 구현계획, Stage 1~3, 최종보고서 작성까지 연속 진행한다.
- PR 게시, 원격 push, merge, Issue 종료는 승인 범위에서 제외한다.
