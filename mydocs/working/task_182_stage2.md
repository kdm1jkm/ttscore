# Task #182 Stage 2 완료보고서 — competition tree 들여쓰기 정적 CSS 전환

GitHub Issue: [#182](https://github.com/kdm1jkm/ttscore/issues/182)
구현계획서: [`task_182_impl.md`](../plans/task_182_impl.md)
Stage: 2

## 단계 목적

competition node의 depth 기반 `marginInlineStart` React inline style을 유한한 정적 class와 external CSS로 옮겨 production strict CSP에서도 SSR·client navigation 결과가 같도록 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/competition-console.tsx` | depth를 0~6 index로 정규화하고 명시적 `competition-node-depth-*` class를 선택한다. |
| `src/app/globals.css` | 0~7.2rem의 logical margin을 7개 정적 class로 정의한다. |
| `tests/ui/csp-safe-layout.test.ts` | React inline style 0개 계약과 depth class·margin 매핑을 검증한다. |

## 본문 변경 정도 / 본문 무손실 여부

tree 데이터, 정렬, node markup, marker, 링크와 상태 표시는 변경하지 않았다. depth 1~7 이상의 기존 들여쓰기 값 0·1.2·2.4·3.6·4.8·6·7.2rem을 유지하고, 비정상적인 0 이하 depth는 0으로 안전하게 제한한다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/csp-safe-layout.test.ts tests/event-competition-ui.test.ts tests/ui/room-mobile-layout.test.ts tests/http/content-security-policy.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 4 suites, 14 tests, 14 pass, 0 fail
- OK — `src/app`, `src/components`의 React `style` prop과 `CSSProperties` 사용 0개
- OK — competition depth 0~6 class와 0~7.2rem logical margin 매핑 확인
- OK — matrix 정적 CSS와 production nonce CSP 비완화 계약 유지
- OK — Biome 311 files, 오류 없음
- OK — `git diff --check` 경고 없음

## 잔여 위험

- 정적 소스 검사는 선언과 class 선택 계약을 검증한다. 실제 production CSS 포함과 렌더 경로별 computed geometry는 Stage 3에서 확인한다.

## 다음 단계 영향

- Stage 3은 production build·전체 테스트를 수행하고, matrix와 competition tree의 경로별 geometry 및 CSP console을 확인한다.

## 승인 요청

- 작업지시자가 최종보고서까지 승인했으므로 Stage 3으로 연속 진행한다.
