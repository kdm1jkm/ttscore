# Task #182 Stage 1 완료보고서 — 인라인 레이아웃 사용처와 금지 계약 확정

GitHub Issue: [#182](https://github.com/kdm1jkm/ttscore/issues/182)
구현계획서: [`task_182_impl.md`](../plans/task_182_impl.md)
Stage: 1

## 단계 목적

`src/app`, `src/components`의 React 인라인 style 사용처를 전수 조사하고, 남은 사용처와 이미 정적 CSS로 전환된 matrix 계약, production CSP 비완화 조건을 자동 테스트로 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/ui/csp-safe-layout.test.ts` | React style prop·CSSProperties 전수 검색, matrix 정적 utility, production CSP strict style 계약을 검사한다. |

조사 결과:

- React `style` prop: `src/app/competition-console.tsx` 1개
- `CSSProperties`: 0개
- matrix runtime style: 0개
- 남은 인라인 값: competition node depth의 `marginInlineStart`

## 본문 변경 정도 / 본문 무손실 여부

제품 코드는 변경하지 않았다. 테스트만 추가해 현재 상태와 Stage 2의 제거 대상을 명시했다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/csp-safe-layout.test.ts tests/ui/room-mobile-layout.test.ts tests/http/content-security-policy.test.ts
git diff --check
```

결과:

- OK — 3 suites, 9 tests, 9 pass, 0 fail
- OK — competition console만 남은 inline style 사용처로 식별했다.
- OK — matrix `matrix-members-{1..64}` generated utility와 무인라인 style 계약을 확인했다.
- OK — production `style-src`가 nonce 기반이고 `unsafe-inline`, `style-src-attr`이 없음을 확인했다.
- OK — `git diff --check` 경고 없음

## 잔여 위험

- Stage 1 테스트는 남은 competition style을 추적하도록 작성되어 있으므로 Stage 2에서 무인라인 style 최종 계약으로 갱신해야 한다.

## 다음 단계 영향

- Stage 2는 competition node depth를 유한 정적 class로 바꾸고, 전수 검사 기대값을 React inline style 0개로 강화한다.

## 승인 요청

- 작업지시자가 최종보고서까지 승인했으므로 Stage 2로 연속 진행한다.
