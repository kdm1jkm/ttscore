# Task #145 Stage 3 보고서 - 세부 점수 local optimistic 적용

GitHub Issue: [#145](https://github.com/kdm1jkm/ttscore/issues/145)
구현계획서: [`task_145_impl.md`](../plans/task_145_impl.md)
Stage: 3

## 단계 목적

세부 점수 입력 화면에서 origin client가 서버 Realtime echo를 기다리지 않고 현재 authoritative baseline 위에 local pending mutation을 먼저 올리도록 구현한다. 같은 `clientMutationId`를 서버 mutation id로 전달해 서버 provisional echo는 dedupe하고, action 실패·rejected·authoritative snapshot에서 pending 상태가 정리되도록 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/lib/uuid-v7.ts` | browser `crypto.getRandomValues` 기반 UUIDv7 mutation id helper를 추가했다. |
| `src/domain/room-scoring.ts` | `DraftScoreChange`에 `clientMutationId`를 추가했다. |
| `src/app/actions/room-match-input.ts` | client mutation id를 UUIDv7로 검증하고 malformed id를 거부한다. |
| `src/server/room-application-service.ts` | detailed score mutation에 검증된 client mutation id가 있으면 provisional/authoritative/rejected event의 `mutationId`로 사용한다. 저장 권한·CAS 판단에는 사용하지 않는다. |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | local detailed score pending reducer, rollback reducer, local match draft projection을 추가했다. view 권한·완료 방·비 detailed 방은 local optimistic을 적용하지 않는다. |
| `src/app/r/[roomCode]/_live/room-live-store.ts` | store action으로 local detailed score 적용과 local mutation rollback을 노출했다. |
| `src/app/r/[roomCode]/_live/room-live-state.ts` | subscription 없이 store API를 가져오는 hook을 추가했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 세부 점수 저장 전에 client mutation id를 만들고 local optimistic pending을 적용하며, action 실패 시 rollback한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts` | score payload에 optional `clientMutationId`를 포함한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | edit 권한·비 final match에서만 optimistic write를 켠다. |
| `tests/domain/room/room-live-model.test.ts` | local optimistic 적용, server provisional echo dedupe, rollback, view access skip을 검증한다. |
| `tests/domain/room/room-realtime-mutations.test.ts` | 서버가 client mutation id를 Realtime event mutation id로 보존하는지 검증한다. |
| `tests/domain/match/room-match-input.test.ts` | client mutation id 검증과 malformed id 거부를 검증한다. |
| `tests/lib/uuid-v7.test.ts` | browser UUIDv7 helper의 schema 호환성을 검증한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 해당 없음. optimistic overlay는 detailed score 입력에만 제한했고, DB SOT·서버 CAS·direct Broadcast 경로는 유지했다. `clientMutationId`는 correlation/dedupe 용도이며 저장 권한, current row 판단, 최종 canonical snapshot에는 사용하지 않는다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-live-model.test.ts tests/domain/match/room-match-input.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/domain/match/match-input-draft.test.ts tests/lib/uuid-v7.test.ts
node_modules/.bin/tsc.cmd --noEmit
node_modules/.bin/biome.cmd check src tests scripts next.config.ts postcss.config.mjs
```

결과:

- OK - targeted Node tests: 32 tests, 4 suites, pass 32, fail 0.
- OK - `tsc --noEmit`: 출력 없음, exit 0.
- OK - Biome check: 232 files checked, no fixes applied.

## 잔여 위험

- local optimistic projection은 현재 client snapshot의 match/draft와 scoring rule을 기준으로 좁게 계산한다. 서버만 아는 random initial server 선택은 기존 `ensureServer` 경로가 담당하며, initial server가 아직 없을 때의 local 화면은 authoritative 수신 전까지 server 선택값을 표시하지 못할 수 있다.
- 서버가 저장에 성공했지만 authoritative Broadcast가 실패하면 local pending이 자동 수렴하지 못할 수 있다. 이는 Task #128 구조의 잔여 delivery 위험이며 Stage 4 두 세션 검증에서 관측한다.

## 다음 단계 영향

- Stage 4에서 두 브라우저 세션으로 origin client click-to-paint와 remote client authoritative 수렴을 실제 dev/prod smoke로 확인한다.
- 필요 시 [아키텍처 문서](../../docs/architecture.md)에 `clientMutationId`의 correlation-only 경계와 local optimistic layer를 최소 반영한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 3 커밋 후 Stage 4로 진행한다.
