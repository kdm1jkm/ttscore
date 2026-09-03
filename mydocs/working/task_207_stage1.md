# 단계 보고서 — Stage 1 Room publication과 canonical convergence

GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)
구현계획서: [`task_207_impl.md`](../plans/task_207_impl.md)
Stage: 1

## 단계 목적

Room mutation의 Broadcast deadline이 event 수와 CAS retry 수만큼 누적되는 경합,
rejection을 놓친 provisional projection이 same-revision DB snapshot 뒤에도 남는 경합,
initiating match UI에서 늦은 `R+1` 응답이 이미 적용한 `R+2`를 덮는 경합을 각각
deterministic RED로 재현하고 최소 변경으로 해결한다.

Postgres revision SOT와 DB 저장·Realtime 전송 분리 계약은 유지한다. Broadcast budget이
소진돼도 DB CAS는 계속 수행하고, canonical snapshot과 action response는 revision이
뒤로 이동하지 않게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room/application-service.ts` | changed logical mutation별 500ms publication budget 하나를 만들고 모든 CAS attempt와 event 전송에서 signal을 공유한다. budget 소진 뒤 DB CAS는 계속하고 delivery는 `failed`로 수렴한다. |
| `src/server/data/realtime/room-publisher.ts` | caller AbortSignal과 기존 5초 transport timeout을 하나의 request controller로 결합하고 timer·listener를 정리한다. |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | strictly older DB snapshot만 거부하고 same-revision canonical snapshot은 pending·seen·settled transport state를 정리하며 적용한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts` | caller-owned `HighestAppliedRevision`으로 accepted canonical result의 최고 revision을 기록하고 오래된 응답을 거부한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | detailed score와 automatic server mutation에 surface revision tracker를 연결한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx` | winner-only save result에 monotonic revision tracker를 연결한다. |
| `src/app/r/[roomCode]/_matches/use-match-set-editor.ts` | set editor save result에 monotonic revision tracker를 연결한다. |
| `tests/domain/room/room-realtime-mutations.test.ts` | stalled publisher·CAS retry가 하나의 500ms budget을 공유하고 DB commit·delivery status·timer cleanup을 만족하는 RED→GREEN을 추가한다. |
| `tests/domain/room/room-live-model.test.ts` | missed rejection 뒤 same-revision canonical snapshot과 unrelated authoritative 뒤 canonical snapshot 수렴을 추가하고 stale/unrelated 보존 계약을 유지한다. |
| `tests/domain/match/match-score-sync-model.test.ts` | `R+2` 뒤 늦은 `R+1`이 surface를 덮지 못하는 RED→GREEN을 추가한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 원문 변경은 해당 없다.

- 기존 Room provisional → CAS → authoritative/rejected 정상 순서와 typed event 계약을
  유지한다.
- 기존 publisher 5초 safety timeout을 제거하지 않고 caller의 더 짧은 logical budget과
  결합한다.
- unchanged mutation의 `skipped` delivery와 changed mutation의 `failed` delivery를
  구분한다.
- stale snapshot, 다른 room snapshot, newer authoritative revision 방어를 유지한다.
- detailed score, winner-only, set editor UI 구조와 문구는 변경하지 않는다.
- DB RPC, Supabase schema, `realtime.messages` policy는 변경하지 않는다.

## 검증 결과

### PIN

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/domain/room/room-realtime-mutations.test.ts \
  tests/domain/room/room-live-model.test.ts \
  tests/domain/match/match-score-sync-model.test.ts \
  tests/server/data/realtime/room-publisher.test.ts
```

결과:

- OK — tests 38, pass 38, fail 0, skipped 0
- 기존 provisional/persistence/authoritative, live revision, save-result, publisher timeout
  계약을 구현 전 고정했다.
- 근거: `/tmp/ttscore-task207-evidence/stage1/pin.log`

### RED

같은 targeted runner에서 다음 세 assertion이 구현 전 실패했다.

- publication budget: logical timer actual `0`, expected `1`
- ghost provisional: pending mutation actual `2`, expected `0`
- reverse response: final surface revision actual `2`, expected `3`

결과:

- RED — tests 37, pass 34, fail 3
- 근거: `/tmp/ttscore-task207-evidence/stage1/core-red.log`

통합 검토 중 budget 소진 뒤 authoritative delivery가 `skipped`로 남아
`broadcast-delayed` 경고를 누락하는 edge도 추가로 RED를 캡처했다.

- RED — tests 10, pass 9, fail 1
- actual `skipped`, expected `failed`
- 근거: `/tmp/ttscore-task207-evidence/stage1/status-red.log`

### GREEN

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/domain/room/room-realtime-mutations.test.ts \
  tests/domain/room/room-live-model.test.ts \
  tests/domain/room/room-application-service.test.ts \
  tests/domain/room/room-realtime-lifecycle.test.ts \
  tests/server/data/realtime/room-publisher.test.ts \
  tests/domain/match/match-score-sync-model.test.ts \
  tests/domain/match/match-set-editing.test.ts \
  tests/domain/match/winner-only-sets.test.ts \
  tests/ui/detailed-score-ux.test.ts
pnpm lint
pnpm exec tsc --noEmit
pnpm build
git diff --check
```

결과:

- OK — targeted tests 85, suites 9, pass 85, fail 0, skipped 0
- OK — Biome 326 files, 오류 0
- OK — TypeScript `--noEmit`, 오류 0
- OK — Next.js 16.2.10 production build, compile 성공, static page 12/12
- OK — `git diff --check`, 출력 없음
- OK — logical publication timer cleanup 후 pending timer 0
- 근거: `/tmp/ttscore-task207-evidence/stage1/final-green.log`

### 실제 module surface

실행 명령:

```bash
node /tmp/ttscore-task207-evidence/stage1/manual-driver.mjs
```

결과:

```json
{"canonicalPending":0,"canonicalScoreMode":"detailed","appliedRevisions":[3],"highestAppliedRevision":3}
```

- OK — same-revision canonical snapshot이 speculative mutation 2개를 제거했다.
- OK — canonical score mode가 `detailed`로 복구됐다.
- OK — `R+2`만 적용되고 늦은 `R+1`은 거부됐다.
- 근거: `/tmp/ttscore-task207-evidence/stage1/manual-surface.log`

### diagnostics

- `src/app/r/[roomCode]/_matches/use-match-set-editor.ts`: LSP error 0
- 일부 changed file은 LSP fresh diagnostics가 3초 안에 완료되지 않았다.
- 대체 검증인 `pnpm exec tsc --noEmit`과 production build는 오류 없이 통과했다.
- test fixture의 기존 `scheduleKind` LSP 진단은 이번 변경으로 생긴 오류가 아니며 test
  runner·TypeScript 전체 검증은 green이다.

## 잔여 위험

- 500ms logical budget이 hosted Supabase healthy publication에 충분한지는 Stage 4의 실제
  two-session 50회 측정 전까지 local contract다.
- same-revision snapshot 수렴과 reverse response는 실제 브라우저 두 세션에서 아직
  검증하지 않았다. Stage 4 failure-path QA에서 확인한다.
- Event·Competition의 unbounded publisher/Auth, trailing refresh, retry exhaustion은
  Stage 2 범위로 남아 있다.
- application service는 기존부터 큰 파일이며 이번 Stage에서는 publication budget
  경계만 최소 수정했다. 파일 분리는 Issue #207 범위 밖이다.

## 다음 단계 영향

- Stage 2 Event·Competition publisher는 Room publisher의 caller signal·timer cleanup
  패턴을 재사용할 수 있다.
- changed mutation에서 budget 소진은 `failed`, unchanged mutation만 `skipped`라는 delivery
  의미를 유지해야 한다.
- browser refresh에서 same-revision DB snapshot이 pending을 정리하므로 Stage 2 refresh
  controller는 revision 변화가 없더라도 canonical response 완료를 전달할 수 있어야 한다.
- match input 신규 callsite는 `HighestAppliedRevision` tracker 없이 canonical result를
  직접 적용하지 않아야 한다.

## 승인 요청

- Stage 1 산출물과 RED→GREEN·module surface·검증 결과를 승인하면 Stage 2
  Event·Competition refresh와 subscription lifecycle 구현으로 진행한다.
