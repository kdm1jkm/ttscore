# 최종 보고서 — Task #200

GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)
수행계획서: [`task_200.md`](../plans/task_200.md)
구현계획서: [`task_200_impl.md`](../plans/task_200_impl.md)

## 작업 요약

실시간 경기방의 동시 점수 입력, optimistic state, Supabase private Broadcast, browser Auth/channel lifecycle, polling recovery와 경기 입력 read-your-own-write를 Postgres revision SOT 기준으로 일관되게 수정했다.

- CAS conflict retry가 같은 logical mutation ID를 사용할 때 첫 rejection이 최종 authoritative snapshot을 폐기하던 결함을 수정했다.
- 최신 authoritative match 위에 오래된 pending full-match projection이 다시 적용되던 결함을 수정했다.
- active HTTP Broadcast에 5초 request deadline을 추가했다.
- session/auth/setAuth/subscribe attempt에 10초 generation-scoped deadline을 추가했다.
- initial/recovered `SUBSCRIBED`에서 existing polling boundary를 통해 DB-backed refresh를 요청한다.
- malformed payload를 raw data 없이 fixed diagnostic으로 관측한다.
- detailed score, winner-only와 set editor가 Server Action의 canonical save result와 delivery warning을 즉시 소비한다.
- 늦게 도착한 save result는 promise resolution 시점의 live store revision과 비교해 더 최신 화면을 퇴행시키지 않는다.
- 공식 아키텍처 문서를 실제 polling·reconnect·bounded failure 계약과 일치시켰다.

## 단계별 결과

### Stage 1 — CAS mutation lifecycle과 optimistic 수렴

보고서: [`task_200_stage1.md`](../working/task_200_stage1.md)

- RED: conflict rejection 뒤 authoritative revision `1 !== 2`
- GREEN: conflict를 non-terminal로 처리해 same-ID retry provisional/authoritative 수용
- RED: newer authoritative 뒤 same-match pending 유지 `true !== false`
- GREEN: incoming canonical snapshot이 포함한 match의 이전 pending `match.updated`만 제거하고 독립 target pending 유지
- focused 결과: 26 pass / 0 fail
- commit: `f47933ea`

### Stage 2 — bounded Broadcast와 구독 attempt

보고서: [`task_200_stage2.md`](../working/task_200_stage2.md)

- RED: active publisher fetch에 AbortSignal 없음
- GREEN: request별 AbortController, 5초 default deadline, timer cleanup, non-sensitive timeout code
- RED: pending session lookup과 silent subscribe가 `connecting`에 고정
- GREEN: 10초 generation attempt watchdog, bounded retry, late completion 폐기
- focused 결과: publisher 2 pass, lifecycle/sync/mutation 22 pass
- commit: `39f1ff7a`

### Stage 3 — 구독 복구와 payload 관측

보고서: [`task_200_stage3.md`](../working/task_200_stage3.md)

- RED: first `SUBSCRIBED` convergence request `0 !== 1`
- GREEN: initial/recovered `SUBSCRIBED`를 polling controller의 coalesced refresh에 연결
- RED: malformed payload diagnostic expected array와 actual empty array 불일치
- GREEN: fixed `{ code: "payload" }` diagnostic, invalid message 폐기 뒤 valid message 계속 적용
- focused 결과: 24 pass / 0 fail
- commit: `5f9c911c`

### Stage 4 — 경기 입력 read-your-own-write

보고서: [`task_200_stage4.md`](../working/task_200_stage4.md)

- 실제 browser RED: Supabase Realtime WebSocket 차단 시 winner-only 저장 뒤 initiating UI가 canonical 승자를 표시하지 않음
- GREEN: fresh room POST 200 뒤 initiating UI가 `Green Alpha 승` 표시
- detailed score·서브 변경은 returned result를 existing saved-state target에 적용
- winner-only는 returned result를 MatchRealtimeSnapshot으로 적용
- set editor는 returned canonical draft sets로 edit target 교체
- focused 결과: 32 pass / 0 fail
- commit: `ac7baca0`

### Stage 5 — 통합 검증과 문서 정합성

보고서: [`task_200_stage5.md`](../working/task_200_stage5.md)

- `docs/architecture.md`의 stale Room recovery 설명을 실제 bounded Broadcast, attempt timeout, foreground polling, `SUBSCRIBED` refresh, payload diagnostic과 canonical UI result 계약으로 교체
- focused realtime/match/UI: 61 pass / 0 fail
- `pnpm verify`: 최종 exit 0
- local Supabase verifier: exit 0
- production TypeScript build: exit 0
- detailed editor/viewer와 winner-only editor/viewer production browser QA: PASS
- runtime/container/temp cleanup: PASS
- commit: `c3aea4ff`

## 변경 파일

### application/server

- `src/server/data/realtime/room-publisher.ts`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-sync-policy.ts`
- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-polling-controller.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/_matches/use-match-set-editor.ts`

### tests

- `tests/server/data/realtime/room-publisher.test.ts`
- `tests/domain/room/room-realtime-mutations.test.ts`
- `tests/domain/room/room-live-model.test.ts`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-polling-controller.test.ts`
- `tests/domain/match/match-score-sync-model.test.ts`

### docs

- `docs/architecture.md`
- `mydocs/plans/task_200.md`
- `mydocs/plans/task_200_impl.md`
- `mydocs/working/task_200_stage1.md`
- `mydocs/working/task_200_stage2.md`
- `mydocs/working/task_200_stage3.md`
- `mydocs/working/task_200_stage4.md`
- `mydocs/working/task_200_stage5.md`
- `mydocs/report/task_200_report.md`

## 최종 검증

### 자동 검증

```bash
pnpm verify
```

- lint: PASS
- full tests: PASS
- coverage/core coverage: PASS
- production build: PASS

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts tests/server/data/realtime/room-publisher.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/domain/match/match-score-sync-model.test.ts tests/domain/match/match-set-editing.test.ts tests/ui/room-access-ui.test.ts
```

- 61 pass / 0 fail

```bash
pnpm supabase:verify -- -p ttscore-supabase-200
```

- JSONB/CAS, authenticated private Broadcast, anonymous Auth, receive-only Realtime와 관련 integration probes 모두 PASS

```bash
pnpm build
git diff --check
```

- TypeScript/production build: PASS
- diff check: PASS

### 실제 production browser QA

- local Supabase project `ttscore-supabase-200`
- `next start -p 10200`
- system Microsoft Edge
- editor/viewer 분리 context

상세 점수:

- editor: `Final Detail A 점수 수정, 현재 1점`
- viewer: `Final Detail A 1, Final Detail B 0`
- manual reload 없이 15초 안에 수렴

Winner-only:

- editor/viewer: `Final Winner A 승`
- status/matches route production 렌더링 확인
- changed surface console error/pageerror 0

### cleanup

- Next process 종료와 port 10200 부재 확인
- Task 200 Supabase Docker project 제거 확인
- browser/context 종료
- temporary Playwright package, driver, screenshot와 JSON 제거
- 결과는 단계 보고서와 ultrawork notepad에 전사
- 기존 user-owned `.omo/`는 미변경

## 승인된 범위와 변경 영향

- Postgres room row와 revision SOT를 유지했다.
- private receive-only Realtime과 anonymous authenticated JWT를 유지했다.
- DB schema/migration, public channel, client Broadcast INSERT, Replay/outbox/event bus는 추가하지 않았다.
- Event·Competition Realtime과 unrelated UI를 변경하지 않았다.
- 새 runtime dependency를 추가하지 않았다.

## 알려진 제한과 후속 항목

### LSP freshness timeout

LSP daemon이 changed-file 및 `src`/`tests` diagnostics에서 반복적으로 3초/30초 freshness timeout을 반환했다. 모든 반환 diagnostics 배열과 `totalDiagnostics`는 0이었지만 fresh completion은 확보하지 못했다. 대신 명시 production TypeScript build와 최종 `pnpm verify` compiler 결과를 검증 근거로 사용했다.

### Set editor browser correction

초기 QA driver의 set 전환·completion·route 가정을 실제 DOM control에 맞게 교정한 뒤 production surface를 재검증했다.

- S1 11-0 저장
- 실제 `2세트로 이동` control로 S2 진입 후 11-0 저장
- edit access `/matches`의 `S1 세트 점수 수정` dialog 진입
- 11점 keypad에서 `모두 지우기` -> `9` -> `적용`
- 첫 격리 edit context: S1 `9-0`
- 두 번째 격리 edit context: S1 `9-0`
- console error/pageerror: 0

read-only access는 editor 전용 `/matches`를 제공하지 않으므로 이 surface의 cross-context 증거는 두 격리 edit context로 수집했다. JSON과 두 screenshot은 notepad에 결과를 전사한 뒤 cleanup 정책에 따라 삭제했다.

### 기존 공유 메뉴 CSP 오류

read-only URL을 얻기 위해 공유 메뉴를 열 때 Radix inline positioning style이 CSP에 차단되는 기존 console error 2건을 관찰했다. Task #200 changed surface 시나리오에서는 log를 초기화해 console/pageerror 0을 확인했다. 이 CSP 문제는 이번 범위에서 수정하지 않았다.

## Issue 완료 조건

PR 본문은 `Closes #200`으로 Issue를 연결한다. Issue는 merge 뒤 GitHub 자동 종료 결과만 완료로 인정하며 수동으로 닫지 않는다.

## 커밋

- `840a8afa Task #200: 수행 계획서 작성`
- `200ebc09 Task #200: 구현계획서 작성`
- `f47933ea Task #200 Stage 1: CAS 재시도와 optimistic 수렴 수정`
- `39f1ff7a Task #200 Stage 2: Realtime 전송과 연결 대기 제한`
- `5f9c911c Task #200 Stage 3: 구독 복구와 payload 진단 보강`
- `ac7baca0 Task #200 Stage 4: 경기 입력 저장 결과 즉시 반영`
- `c3aea4ff Task #200 Stage 5: 통합 검증과 아키텍처 계약 정합화`
- `3879cbad Task #200: 최종 보고서 작성`
- `a58baa57 Task #200: 지연 저장 응답의 revision 퇴행 방지`
- `b28de269 Task #200: 저장 응답의 현재 revision 확인 보강`
