# 단계 보고서 — Task #200 Stage 4

GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)
수행계획서: [`task_200.md`](../plans/task_200.md)
구현계획서: [`task_200_impl.md`](../plans/task_200_impl.md)
Stage: 4 — 경기 입력 read-your-own-write

## 단계 목적

상세 점수, winner-only와 set editor caller가 Server Action의 `MatchDraftSaveResult`를 버려 authoritative Broadcast가 없으면 initiating UI도 다음 polling까지 오래된 상태로 남는 결함을 실제 browser RED로 재현하고, 기존 match sync model을 이용해 returned canonical 결과와 delivery warning을 즉시 반영한다.

## RED 증거

실제 local Supabase, Next.js dev server `10200`, system Edge를 사용했다. HMR WebSocket은 유지하고 Supabase Realtime WebSocket만 차단해 Server Action과 RSC 응답은 정상인 반면 Broadcast echo는 받을 수 없는 조건을 만들었다.

시나리오:

1. winner-only 방에 두 참가자와 M1을 생성한다.
2. match page에서 Supabase Realtime WebSocket을 차단한다.
3. `Winner Beta, 2세트 승리 선택` 버튼을 클릭한다.
4. Server Action 저장 중 initiating UI의 canonical 승자 표시 여부를 확인한다.

관찰:

- DB 저장 요청은 시작됐지만 화면은 `승자를 저장하는 중입니다`와 `승자 선택`에 머물렀다.
- returned `MatchDraftSaveResult`를 caller가 사용하지 않아 `Winner Beta 승`이 표시되지 않았다.
- JSON: `C:/Windows/Temp/task200-evidence/winner-red.json`
- screenshot: `C:/Windows/Temp/task200-evidence/winner-red.png`
- driver는 expected canonical text 부재로 exit 1이었다.

## 구현

### 공통 canonical result와 warning

`src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`:

- 기존 `applySavedMatchState()`와 `matchRealtimeSnapshotFromSaved()`를 실제 caller에서 사용한다.
- `matchDraftSaveWarningMessage()`를 순수 함수로 이동해 detailed, winner-only와 set editor가 같은 `broadcast-delayed` 문구를 사용한다.

### 상세 점수

`src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`:

- `ensureServer`, `swapServer`와 detailed score save의 성공 callback에서 returned result를 `applySavedMatchState()`로 local draft surface에 반영한다.
- warning을 같은 callback에서 설정한다.
- failure 시 local optimistic rollback과 기존 error handling은 유지한다.

### winner-only

`src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`:

- 현재 `MatchRealtimeSnapshot`을 local state로 유지한다.
- save success에서 `matchRealtimeSnapshotFromSaved()`로 returned canonical draft/status를 계산하고 기존 `applySurface()`로 sets, active set, status와 room state를 함께 반영한다.
- returned delivery warning을 사용자 표면에 표시한다.

### set editor

`src/app/r/[roomCode]/_matches/use-match-set-editor.ts`:

- `saveMatchDraftAction()` 결과를 받아 canonical draft의 detailed sets로 edit target을 교체한다.
- clear result는 empty canonical sets로 반영한다.
- delivery warning을 기존 `saveError` 사용자 표면에 표시한다.
- 저장 전에 사용자가 입력한 projection을 그대로 재사용하지 않고 server result를 기준으로 한다.

## GREEN 실제 화면 증거

새 winner-only 방으로 기존 DB 상태의 영향을 제거하고 같은 Supabase Realtime WebSocket 차단 조건을 사용했다.

관찰:

- room: `http://127.0.0.1:10200/r/AZ-10lpyfdmsz32MAjut0w`
- winner-only Server Action POST status: `200`
- initiating UI가 5초 이내 `Green Alpha 승`을 표시했다.
- 다음 세트 `승자 선택`으로 이동했다.
- JSON: `C:/Windows/Temp/task200-evidence/winner-green.json`
- screenshot: `C:/Windows/Temp/task200-evidence/winner-green.png`
- driver exit 0.

Stage 5에서 detailed score·set editor와 viewer context의 Realtime/polling 수렴을 별도 실제 화면 시나리오로 검증한다.

## 자동 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-score-sync-model.test.ts tests/domain/match/match-set-editing.test.ts tests/domain/room/room-live-model.test.ts
```

- 32 pass / 0 fail
- saved draft/final/clear, warning, realtime snapshot과 pending reducer 회귀 포함

```bash
pnpm exec biome check "src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts" "src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx" "src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts" "src/app/r/[roomCode]/_matches/use-match-set-editor.ts" tests/domain/match/match-score-sync-model.test.ts
git diff --check
```

- Biome 5개 파일 통과.
- `git diff --check` 통과.

## 변경 파일

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/_matches/use-match-set-editor.ts`
- `tests/domain/match/match-score-sync-model.test.ts`
- `mydocs/working/task_200_stage4.md`

## 자원 정리

- Stage 종료 시 Next dev process tree와 port `10200` listener를 종료한다.
- `ttscore-supabase-200` Docker project를 내린다.
- temporary Playwright package와 probe scripts를 삭제한다.
- RED/GREEN JSON·screenshot은 Stage 5 final evidence synthesis까지 `C:/Windows/Temp/task200-evidence`에 보관하고 최종 보고서 기록 뒤 삭제한다.

## 범위 판단

- DB schema, migration, Realtime contract와 route navigation을 변경하지 않았다.
- 새 UI state framework나 dependency를 추가하지 않았다.
- 기존 match sync model과 caller-local state만 사용했다.
- 공식 아키텍처 문서 변경과 전체 integration QA는 Stage 5 승인 뒤 수행한다.
- 기존 미추적 `.omo/`는 수정하거나 커밋하지 않는다.

## 다음 단계 영향

Stage 5는 Stage 1~4를 전체 verify/local Supabase에서 검증하고 detailed score·winner-only·set editor를 editor/viewer 두 browser context로 사용한다. `docs/architecture.md`를 foreground polling, bounded failure와 every-`SUBSCRIBED` refresh 계약에 맞춘다.

## 승인 요청

Stage 4 source·test·실제 화면 증거와 cleanup 결과를 승인하면 Stage 5 통합 검증·공식 문서 정합화로 진행한다.
