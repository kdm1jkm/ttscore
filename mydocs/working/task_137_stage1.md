# Task #137 Stage 1 완료보고서

GitHub Issue: [#137](https://github.com/kdm1jkm/ttscore/issues/137)
구현계획서: [`task_137_impl.md`](../plans/task_137_impl.md)
Stage: 1

## 단계 목적

진행 중 상세 점수 읽기 전용 화면이 현재 활성 세트 포인트 대신 세트 승수를 표시하던 결함을 자동 테스트로 고정하고, `MatchInputClient`의 read-only 분기에 진행 중일 때만 `scoreboardScore`를 연결해 복구한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 진행 중 조회(`room.access === "view"`, 미완료, final match 아님)에서 `readOnlyScoreboardScore`를 계산해 `MatchReadOnlyScreen`에 전달한다. 완료 상태는 `undefined`를 전달해 기존 `setWinsForDisplay` fallback을 유지한다. |
| `tests/domain/match/match-read-only-model.test.ts` | 현재 활성 세트 포인트 `1:0`이 `scoreboardPointScore`에서는 보존되고 `setWinsForDisplay`에서는 세트 승수 `0:0`으로 남는 대조 테스트를 추가했다. swapped 방향도 확인한다. |
| `tests/ui/room-access-ui.test.ts` | 진행 중 read-only 분기와 로컬 scoreboard 분기가 같은 active point score 계약을 사용하고, read-only screen의 fallback이 남아 있음을 source-level 회귀 테스트로 고정했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 저장 모델, Supabase schema, 점수 규칙, `MatchReadOnlyScreen` API는 변경하지 않았다. `scoreboardScore`의 optional fallback 계약은 유지했고, `MatchInputClient`의 진행 중 read-only 연결만 추가했다.

Next.js 문서 확인:

- `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-client.md`: Client Component entry point와 serializable props 경계를 확인했다.
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-router.md`: `useRouter`가 Client Component에서 사용되는 App Router API임을 확인했다.
- `node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md`: Next.js 16의 Turbopack 기본 동작과 Node.js 20.9+ 요구 사항을 확인했다.
- 기본 `pnpm` 9.15.3은 이 저장소의 `pnpm-workspace.yaml`을 읽을 때 `packages field missing or empty`로 실패했다. `packageManager`에 맞춰 `corepack pnpm` 11.7.0을 사용해 의존성을 설치하고 검증 명령을 실행했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/ui/room-access-ui.test.ts
corepack pnpm lint
git diff --check
```

결과:

- OK: targeted Node 테스트 12개 통과, 실패 0.
- OK: `corepack pnpm lint`가 `biome check src tests scripts next.config.ts postcss.config.mjs`를 실행했고 230개 파일을 경고 없이 확인했다.
- OK: `git diff --check` 출력 없음.

## 잔여 위험

- 실제 브라우저 렌더링, 새로고침 후 표시, production server 동작은 Stage 2에서 포트 `10137`로 확인해야 한다.
- 운영 Realtime 확인은 #136 복구 여부와 운영 접근 가능성에 종속된다.

## 다음 단계 영향

- Stage 2는 개발 서버와 production 서버에서 편집 링크와 조회 링크의 진행 중 큰 점수 일치를 직접 확인한다.
- 포트는 Issue 번호 기준 계산값 `10137`만 사용한다.

## 승인 요청

- 작업지시자가 "PR 직전까지 승인"을 명시했으므로 Stage 1 산출물과 검증 결과를 기록하고 Stage 2로 연속 진행한다.
