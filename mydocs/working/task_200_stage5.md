# 단계 보고서 — Task #200 Stage 5

GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)
수행계획서: [`task_200.md`](../plans/task_200.md)
구현계획서: [`task_200_impl.md`](../plans/task_200_impl.md)
Stage: 5 — 통합 검증과 아키텍처 계약 정합화

## 단계 목적

Stage 1~4의 CAS·optimistic·transport·connection·recovery·input UI 변경을 전체 프로젝트, local Supabase와 실제 production browser surface에서 검증하고 공식 아키텍처 문서를 현재 runtime 계약과 일치시킨다. 검증에 사용한 모든 process, browser, container와 temp artifact를 제거한다.

## 공식 문서 정합화

`docs/architecture.md`의 Room Realtime 절을 다음 실제 계약으로 갱신했다.

- provisional·authoritative direct HTTP Broadcast는 request별 5초 deadline을 가진다.
- conflict rejection은 같은 logical mutation ID retry를 막지 않는 non-terminal 상태다.
- authoritative snapshot이 포함한 match의 이전 full-state pending projection은 제거하고 독립 target pending만 rebase한다.
- initial/recovered `SUBSCRIBED`는 coalesced `router.refresh()`로 gap을 닫는다.
- 10초 ±20% foreground polling과 visibility refresh를 Realtime 상태와 독립적으로 유지한다.
- connection attempt는 10초 안에 auth/session/setAuth/subscribe를 완료하지 못하면 bounded retry lifecycle로 이동한다.
- malformed payload는 fixed non-sensitive diagnostic만 전달한다.
- detailed score·winner-only·set editor는 returned canonical save result와 delivery warning을 initiating UI에 적용한다.

기존의 “전체 새로고침만 DB snapshot을 다시 읽고 자동 refresh는 없음”이라는 설명을 제거했다.

## 자동 검증

### focused realtime·match·UI

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts tests/server/data/realtime/room-publisher.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/domain/match/match-score-sync-model.test.ts tests/domain/match/match-set-editing.test.ts tests/ui/room-access-ui.test.ts
```

- 61 pass / 0 fail

### 전체 verify

```bash
pnpm verify
```

- Stage 5 시작 시 exit 0
- set editor canonical draft type guard 수정 뒤 최종 재실행 exit 0
- Biome, 전체 tests, coverage, core coverage와 production build 포함

### production build

첫 명시 `pnpm build`는 `DraftSetScore[]`에 `SetScore`용 predicate를 적용한 Stage 4 type mismatch를 발견했다. `MatchDraftSnapshot["sets"][number]`에 맞는 local `isDetailedDraftSet()` guard로 수정했다.

```bash
pnpm build
```

- compile 성공
- TypeScript 성공
- 12개 static page 생성 성공
- production route summary 생성 성공

### LSP

changed-file 및 `src`/`tests` directory LSP diagnostics를 반복 요청했으나 daemon이 3초/30초 freshness timeout을 반환했다. 모든 file response의 diagnostics 배열과 `totalDiagnostics`는 0이었지만 fresh completion은 얻지 못했다. 이를 숨기지 않고 제한으로 기록한다. 동일 TypeScript 범위는 명시 `pnpm build`와 최종 `pnpm verify`에서 compiler error 0으로 검증했다.

### diff/style

```bash
pnpm exec biome check docs/architecture.md "src/app/r/[roomCode]/_matches/use-match-set-editor.ts"
git diff --check
```

- Biome 통과
- diff-check 통과

## Local Supabase 검증

```bash
pnpm supabase:up -- -p ttscore-supabase-200
pnpm supabase:verify -- -p ttscore-supabase-200
```

- JSONB compatibility/CAS
- Event·Competition atomic/IDOR
- partition
- authenticated private Broadcast
- partition-independent room saves
- anonymous auth
- receive-only Realtime

모두 PASS, verifier exit 0.

project 이름 없이 실행한 첫 verifier 호출은 usage validation에서 즉시 실패해 실제 검증을 시작하지 않았다. 정확한 project 인자로 다시 실행한 결과만 검증 증거로 사용한다.

## Production browser QA

surface:

- local Supabase `ttscore-supabase-200`
- `pnpm exec next start -p 10200`
- system Microsoft Edge
- 편집·조회 분리 browser context

### 상세 점수

새 detailed 방에서 편집자가 `Final Detail A 1점 추가`를 클릭했다.

- editor: `Final Detail A 점수 수정, 현재 1점`
- viewer: `Final Detail A 1, Final Detail B 0`
- viewer는 manual reload 없이 15초 안에 수렴
- editor/viewer screenshot 생성 후 결과를 notepad에 전사

### winner-only

새 winner-only 방에서 `Final Winner A, 1세트 승리 선택`을 클릭했다.

- editor: `Final Winner A 승`
- viewer: `Final Winner A 승`
- viewer는 manual reload 없이 15초 안에 수렴
- status와 matches route도 production surface에서 렌더링
- editor/viewer/status/matches screenshot 생성 후 결과를 notepad에 전사

### 오류 관측

변경 surface 시나리오 시작 뒤 browser console error와 pageerror: 0.

공유 메뉴에서 read-only URL을 clipboard로 얻는 준비 단계에는 기존 Radix inline style CSP error가 2건 관찰됐다. 이는 Task #200 changed surface와 분리해 notepad에 pre-existing issue로 기록하고 scenario log를 초기화한 뒤 점수 입력 경로를 검증했다.

### set editor correction

초기 driver가 set 전환·completion·route·dialog action을 잘못 가정해 제품 변경 전 단계에서 실패했다. 실제 DOM을 단계별로 확인해 사용자 동작을 다음과 같이 교정한 뒤 production surface를 다시 검증했다.

1. detailed match에서 Set Alpha가 S1을 11-0으로 저장한다.
2. 실제 `2세트로 이동` control로 S2에 진입해 11-0을 저장한다.
3. edit access의 `/matches`에서 `S1 세트 점수 수정` dialog를 연다.
4. S1의 11점을 누르고 keypad에서 `모두 지우기` -> `9` -> `적용`을 실행한다. `적용`이 save action이며 parent dialog에는 별도 save button이 없다.
5. 두 번째 격리 browser context에서 같은 edit access `/matches`를 연다.

관찰:

- 첫 context의 `S1 세트 점수 수정`: `9-0`
- 두 번째 context의 `S1 세트 점수 수정`: `9-0`
- console error: 0
- pageerror: 0
- 결과 JSON과 두 screenshot을 생성해 notepad에 전사한 뒤 cleanup 정책에 따라 삭제했다.
- read-only access는 `/matches` editor route를 제공하지 않으므로 editor-only surface의 cross-context 증거는 두 격리 edit context로 수집했다.

## Cleanup

- production Next session 종료, port `10200` HTTP probe 부재 확인
- `pnpm supabase:down -- -p ttscore-supabase-200`
- Task 200 Docker container filter empty
- browser/context close
- temporary Playwright package 제거
- 모든 QA driver script 제거
- RED/GREEN/final screenshot와 JSON은 결과를 notepad와 단계 보고서에 전사한 뒤 제거
- temp path absence 확인
- 기존 미추적 `.omo/`는 변경하지 않음

## 변경 파일

- `docs/architecture.md`
- `src/app/r/[roomCode]/_matches/use-match-set-editor.ts`
- `mydocs/working/task_200_stage5.md`

## 수용 기준 결과

- CAS conflict retry authoritative: PASS
- revision-safe optimistic pending: PASS
- bounded HTTP Broadcast: PASS
- bounded auth/channel attempt: PASS
- initial/reconnect refresh: PASS
- malformed payload diagnostic: PASS
- detailed initiating UI와 viewer convergence: PASS
- winner-only initiating UI와 viewer convergence: PASS
- set editor canonical model/build 및 두 격리 context correction 11-0 -> 9-0: PASS
- full verify: PASS
- local Supabase verifier: PASS
- production build: PASS
- runtime/temp cleanup: PASS
- fresh LSP response: timeout, diagnostics 0 및 TypeScript compiler 대체 증거 기록
- delayed lower-revision action result: mutable live-revision 회귀와 resolution-time store lookup으로 PASS

## 다음 단계

Stage 5 승인을 받으면 최종 보고서에 전체 RED→GREEN, 검증, browser QA gap과 pre-existing CSP issue를 기록하고 review-work·PR 절차로 이동한다.

## 승인 요청

Stage 5 source·공식 문서·통합 검증·실제 화면 증거·cleanup 결과와 공개된 QA 제한을 승인해 주기 바란다.
