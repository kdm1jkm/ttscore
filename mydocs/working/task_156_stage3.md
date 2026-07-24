# Task #156 Stage 3 완료보고서

GitHub Issue: [#156](https://github.com/kdm1jkm/ttscore/issues/156)
구현계획서: [`task_156_impl.md`](../plans/task_156_impl.md)
Stage: 3

## 단계 목적

Stage 3은 Stage 2에서 재현된 실제 사용자 영향 결함만 최소 수정하고 targeted 검증을 수행하는 단계다. Stage 2 production smoke에서 dynamic route load, hydration, 저장, authoritative snapshot, no-refresh Realtime이 모두 OK였고 CSP violation은 사용자 영향 없음으로 분리됐으므로 소스 수정은 수행하지 않았다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_156_stage3.md` | 수정 필요성 판단, Next.js 문서 확인 결과, lint/build 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

문서 신규 작성만 수행했다. 제품 소스, 설정, 테스트, 운영 DB schema, migration, 공식 제품/운영 문서는 수정하지 않았다. `corepack pnpm install --frozen-lockfile`로 gitignored `node_modules`를 준비했지만 추적 파일은 변경하지 않았다.

## 수정 필요성 판단

| Stage 2 항목 | 판정 | Stage 3 조치 |
|---|---|---|
| Dynamic route load | OK | 수정 없음 |
| Hydration/runtime | OK | 수정 없음 |
| 저장 경로 | OK | 수정 없음 |
| authoritative snapshot | OK | 수정 없음 |
| no-refresh Realtime | OK | 수정 없음 |
| CSP inline style violation | 영향 분리 완료, 사용자 영향 미관측 | 보안 완화를 위한 소스 수정 없음 |

CSP console error는 남아 있지만, production smoke에서 화면 load, share menu, route navigation, 점수 저장, Realtime 갱신 실패와 연결되지 않았다. 보안 검토 지침과 Next.js CSP 문서 기준으로 전역 `unsafe-inline` 또는 과도한 `style-src` 완화는 보안 회귀가 될 수 있으므로 이번 Stage에서 적용하지 않았다.

## Next.js 문서 확인

Stage 1 당시 없던 `node_modules`를 `corepack pnpm install --frozen-lockfile`로 준비한 뒤 repository-local Next.js 16.2.10 문서를 확인했다.

| 문서 | 확인한 판단 |
|---|---|
| `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md` | nonce 기반 CSP는 dynamic rendering이 필요하며 Next.js가 framework scripts, page bundles, inline styles/scripts에 nonce를 자동 적용한다. nonce 사용은 static optimization·CDN caching 비용이 있고, nonces가 필요한 보안 요구가 있을 때 선택한다. |
| `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/dynamic-routes.md` | App Router dynamic segment는 `params` prop으로 전달되며, 현재 `/r/[roomCode]`와 `/r/[roomCode]/m/[matchIndex]` 패턴이 해당 규칙과 일치한다. |
| `node_modules/next/dist/docs/01-app/02-guides/production-checklist.md` | production 전 `next build`와 `next start`로 production-like 검증을 수행할 수 있고, CSP는 보안 checklist에 포함된다. |
| `node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md` | strict CSP에서는 inline script가 nonce 없이 차단될 수 있으며, hydration mismatch는 사용자 flash/error로 이어질 수 있다. 이번 smoke에서는 hydration fatal error가 관측되지 않았다. |

## 검증 결과

실행 명령:

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm lint
corepack pnpm build
git diff --check
```

결과:

- OK: `corepack pnpm install --frozen-lockfile` 통과. lockfile 변경 없이 462개 패키지를 `node_modules`에 준비했다.
- OK: Next.js 16.2.10 local docs를 확인했다.
- OK: `corepack pnpm lint` 통과. `biome check src tests scripts next.config.ts postcss.config.mjs`, 294개 파일 검사, 수정 사항 없음.
- OK: `corepack pnpm build` 통과. Next.js 16.2.10 Turbopack production build, TypeScript, static page generation 완료.
- OK: Route summary에서 `/r/[roomCode]`, `/r/[roomCode]/[tab]`, `/r/[roomCode]/m/[matchIndex]`가 dynamic server-rendered route로 확인됐다.
- OK: `git diff --check`는 Stage 3 보고서 작성 전 통과했다.

## 잔여 위험

- CSP inline style violation은 console error로 남아 있다. 이번 task의 smoke 기준에서는 사용자 영향이 관측되지 않았으므로 보안 완화 없이 잔여 위험으로 기록한다.
- Stage 3는 제품 소스 변경이 없어 targeted behavior test 추가 대상이 없다.
- `node_modules`는 gitignored 로컬 설치물이다. 커밋 대상에 포함하지 않는다.

## 다음 단계 영향

- Stage 4는 Stage 2에서 만든 production room을 다시 확인해 최종 수용 기준을 정리한다.
- 최종 보고서에는 CSP violation이 남았지만 사용자 영향이 없었다는 판단과, 전역 inline 완화를 적용하지 않은 이유를 명시한다.

## 승인 요청

- 작업지시자가 "최종보고서 작성까지 승인"을 명시했으므로 Stage 3 산출물과 검증 결과를 기록하고 Stage 4로 연속 진행한다.
