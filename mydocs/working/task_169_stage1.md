# 단계 보고서 — Task #169 Stage 1

GitHub Issue: [#169](https://github.com/kdm1jkm/ttscore/issues/169)
구현계획서: [`task_169_impl.md`](../plans/task_169_impl.md)
Stage: 1

## 단계 목적

승인된 수행계획과 구현계획의 첫 단계로 Event/Competition Realtime refresh boundary, Task #163 의존 산출물, Next.js 16 client refresh 문서, polling fallback 계약을 확정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_169_stage1.md` | Stage 1 조사·검증 결과 기록 |
| `local/task169` merge commit | `origin/main`의 Task #163 산출물을 반영. 현재 checkout에 #163 provider가 없으면 #169 구현이 불가능하므로 예외적 `origin/main` merge 조건에 해당 |

## 본문 변경 정도 / 본문 무손실 여부

코드 구현 변경은 수행하지 않았다. 단, Task #163 산출물이 `origin/main`에 존재하고 현재 task가 그 provider 위에 쌓이는 작업이라 진행 불가능 조건에 해당해 `git fetch origin` 후 `origin/main`을 `local/task169`에 merge했다. 충돌은 없었다.

## 확인 결과

- Task #163 최종 보고서가 `origin/main:mydocs/report/task_163_report.md`에 존재함을 확인했다.
- Task #163 provider가 `src/app/_live/event-competition-realtime.tsx`에 존재함을 확인했다.
- Event page와 Competition page는 각각 `realtimeKey`를 client console로 전달한다.
- `EventConsole`은 `EventCompetitionRealtimeRefresh`로 Event target과 snapshot 내 Competition targets를 감싼다.
- `CompetitionConsole`은 `EventCompetitionRealtimeRefresh`로 Competition target을 감싼다.
- 기존 provider는 Realtime 이벤트 수신 시 `router.refresh()`를 호출하고, `refreshPendingRef`로 짧은 in-flight 중복 호출을 막는다.
- 현재 provider에는 polling fallback, 10초 기본 interval, capped exponential backoff, jitter, visibility 복귀 refresh, 마지막 수신 성공 기준 timer reset이 아직 없다. Stage 2 구현 대상이다.
- Next.js 16 docs 확인:
  - `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-router.md`: App Router client component는 `next/navigation`의 `useRouter`를 사용하며, `router.refresh()`는 현재 route를 서버에 재요청하고 Server Component payload를 병합한다. 이때 영향받지 않는 client `useState`와 browser state는 유지된다.
  - `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/refresh.md`: `next/cache`의 `refresh()`는 Server Action 안에서만 호출 가능하며 Client Component에서는 사용할 수 없다.
  - `node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md`: Server Action 후 `refresh()`는 client router refresh를 보장하지만 tagged data revalidation은 별도 `revalidatePath`/`revalidateTag` 대상이다.
- 보안 확인:
  - 이번 Stage에서는 secrets를 읽거나 기록하지 않았다.
  - 이후 diagnostics에는 token/session/secret 원문을 포함하지 않는 계약을 유지한다.

## 검증 결과

실행 명령:

```bash
corepack pnpm install --frozen-lockfile
git diff --check
```

결과:

- OK — 전역 `pnpm` 9.15.3은 lockfile override config mismatch로 실패했지만, `corepack pnpm --version`이 `11.7.0`을 제공했고 `corepack pnpm install --frozen-lockfile`이 성공했다.
- OK — `node_modules/next/dist/docs/`를 설치 후 확인했다.
- OK — `git diff --check` 경고 없음.

## 잔여 위험

- `local/task169`는 Task #163 반영을 위해 `origin/main` merge commit을 포함한다. 충돌은 없었지만 Stage 4 최종 보고서에 예외 merge 사유를 다시 기록한다.
- Browser smoke는 Stage 4에서 실제 서버와 브라우저 조건으로 확인해야 한다.

## 다음 단계 영향

- Stage 2는 `src/app/_live/event-competition-realtime.tsx`의 existing `EventCompetitionRealtimeRefresh`를 확장하거나 내부 hook/model로 분리해 polling fallback을 구현한다.
- Next.js client 경계는 `router.refresh()`를 유지한다. `next/cache`의 `refresh()`는 Client Component에서 사용하지 않는다.

## 승인 요청

작업지시자가 “최종보고서까지 진행”을 명시했으므로 Stage 2로 계속 진행한다.
