# Task #145 Stage 2 보고서 - delta+value payload 계약 보강

GitHub Issue: [#145](https://github.com/kdm1jkm/ttscore/issues/145)
구현계획서: [`task_145_impl.md`](../plans/task_145_impl.md)
Stage: 2

## 단계 목적

세부 점수 입력의 client -> server 요청이 단순 delta만 전달하지 않도록 `observedScore`, 목표 `score`, `intent`를 함께 전달한다. 서버 파서는 step 요청의 `observedScore + delta === score` 계약을 검증하고, 도메인 병합 로직은 DB 현재값이 사용자가 본 값과 다르면 최신 DB 점수에 delta를 재적용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-scoring.ts` | `DraftScoreChangeIntent`, `observedScore`를 추가하고 step/set/clear 의도를 분리했다. step은 목표값 일관성을 검증하고 최신 DB 점수에 delta를 재적용한다. |
| `src/app/actions/room-match-input.ts` | Server Action 입력 파서가 `intent`, `observedScore`, 목표 `score`를 읽고 step payload의 누락·불일치를 거부한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts` | 화면 좌우 점수 입력을 player payload로 바꿀 때 현재 화면 점수, 목표 점수, intent, delta를 함께 생성한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 현재 set을 score payload 생성 경로에 전달해 사용자가 본 값을 요청에 포함한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 현재 set을 `useMatchScoreSync`에 연결한다. |
| `tests/domain/match/match-input-draft.test.ts` | display-side payload가 observed/target/intent를 포함하는지 검증한다. |
| `tests/domain/match/room-match-input.test.ts` | Server Action parser가 step payload 일관성, 누락 거부, set intent 보존을 검증한다. |
| `tests/domain/room/room-scoring.test.ts` | stale observedScore 상황에서 최신 DB 점수에 delta를 재적용하고, 불일치 payload를 거부하는 도메인 계약을 검증한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 해당 없음. 기존 room SOT, Realtime provisional/authoritative/rejected 경로, 일반 set/clear 입력 동작은 유지했다. 세부 점수 step payload에는 `observedScore`, 목표 `score`, `intent`가 추가되어 이전 delta-only 요청보다 검증이 엄격해졌다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-scoring.test.ts tests/domain/match/room-match-input.test.ts tests/domain/match/match-input-draft.test.ts
node_modules/.bin/tsc.cmd --noEmit
node_modules/.bin/biome.cmd check src tests scripts next.config.ts postcss.config.mjs
```

결과:

- OK - targeted Node tests: 24 tests, 3 suites, pass 24, fail 0.
- OK - `tsc --noEmit`: 출력 없음, exit 0.
- OK - Biome check: 230 files checked, no fixes applied.
- 참고 - `pnpm lint`는 현재 `pnpm-workspace.yaml`에 `packages` 필드가 없어 `packages field missing or empty`로 실행 전 실패했다. 같은 lint 본문은 `node_modules/.bin/biome.cmd check ...`로 직접 검증했다.

## 잔여 위험

- client가 이미 authoritative revision 3 이상을 반영한 뒤 네트워크 순서 문제로 revision 1 기준 step을 늦게 보내는 경우, Stage 1의 stale provisional ignore와 이번 Stage의 DB-current delta 재적용은 충돌 손실을 줄이지만 사용자 의도 자체가 오래된 화면 기준이면 UX상 놀라움이 남을 수 있다.
- 지금은 세부 점수 화면의 server action payload 계약과 도메인 병합만 보강했다. 실제 local optimistic overlay와 같은 mutation dedupe는 Stage 3 범위다.

## 다음 단계 영향

- Stage 3에서 local optimistic overlay를 만들 때 `intent`, `observedScore`, `score`, `delta` 계약을 재사용해야 한다.
- optimistic pending 상태는 `mutationId` 단위 dedupe와 authoritative/rejected rollback을 연결하되, client-generated mutationId를 신뢰 경계로 쓰지 말고 correlation 용도로만 써야 한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 2 커밋 후 Stage 3로 진행한다.
