# Task #145 구현계획서 — 세부 점수 입력 local optimistic latency 개선과 Realtime 수렴 보강

수행계획서: [`task_145.md`](task_145.md)
GitHub Issue: [#145](https://github.com/kdm1jkm/ttscore/issues/145)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Realtime baseline 정합성 보강 | `room-live-model`의 `baseRevision` gating, stale/future provisional 테스트 | `room-live-model.test.ts`, 정적 경계 확인 |
| 2 | 세부 점수 delta+value payload 계약 | detailed score action/input/service payload 보강, merge 정책 테스트 | match input·mutation 단위 테스트 |
| 3 | 세부 점수 local optimistic overlay | detailed score local pending, mutation id, dedupe, rollback 구현 | local optimistic·failure·권한 테스트 |
| 4 | latency·두 세션 통합 검증과 문서 정리 | latency 근거, 필요 시 `docs/architecture.md`, 최종 회귀 | 전체 test/lint/build, 두 세션 smoke |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `docs/architecture.md` | `docs/architecture.md` | 필요 시 `docs/architecture.md` | OK | Stage 4에서 제품 아키텍처 계약 변경 여부를 판단하고, 필요할 때만 최소 수정한다. |
| `mydocs/plans/task_145.md` | `mydocs/plans/` | `mydocs/plans/task_145.md` | OK | 이미 커밋됨. |
| `mydocs/plans/task_145_impl.md` | `mydocs/plans/` | `mydocs/plans/task_145_impl.md` | OK | 본 문서. |
| `mydocs/working/task_145_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_145_stage{N}.md` | OK | 각 Stage 소스 변경과 함께 커밋한다. |
| `mydocs/report/task_145_report.md` | `mydocs/report/` | `mydocs/report/task_145_report.md` | OK | 최종 보고서 단계에서 작성한다. |

## Stage 1 — Realtime baseline 정합성 보강

### 산출물

신규:

- `mydocs/working/task_145_stage1.md`

수정:

- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `tests/domain/room/room-live-model.test.ts`
- 필요 시 `tests/architecture/client-component-boundaries.test.ts`

### 변경 내용

- `receiveRoomRealtimeLiveEvent`의 provisional branch에서 `event.baseRevision`을 현재 authoritative `state.revision`과 비교한다.
- 정책은 성능 우선으로 고정한다.
  - `event.baseRevision < state.revision`: stale provisional로 보고 적용하지 않는다. 최신 authoritative snapshot을 과거 pending delta가 덮지 못하게 한다.
  - `event.baseRevision > state.revision`: future provisional로 보고 normal path에서 임의 적용하지 않는다. 자동 DB fetch, `router.refresh()`, recovery query는 추가하지 않는다.
  - `event.baseRevision === state.revision`: 기존처럼 pending으로 등록하고 authoritative baseline 위에 rebase한다.
- stale/future provisional을 무시하더라도 later authoritative snapshot은 기존 revision 규칙으로 수렴한다.
- `match.updated` stale provisional이 최신 match score/draft를 임시로 되돌리는 테스트를 추가한다.
- rejected 처리에서 pending이 없는 mutation을 무해하게 무시하는 기존 동작을 유지한다. `broadcast-failed` rejected 후 authoritative를 받을 수 있는 기존 테스트는 유지한다.
- route 내부 DB 재조회와 Realtime recovery가 다시 추가되지 않았는지 정적 테스트 또는 grep 기반 확인을 유지한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-live-model.test.ts
node --env-file-if-exists=.env --test tests/architecture/client-component-boundaries.test.ts
git diff --check
```

### 커밋

```text
Task #145 Stage 1: Realtime baseRevision 정합성 보강
```

## Stage 2 — 세부 점수 delta+value payload 계약

### 산출물

신규:

- `mydocs/working/task_145_stage2.md`
- 필요 시 client-safe mutation id 또는 score payload helper 테스트

수정:

- `src/domain/room-scoring.ts`
- `src/app/actions/room-match-input.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts`
- `src/server/room-application-service.ts`
- `src/server/rooms.ts`
- `tests/domain/match/room-match-input.test.ts`
- `tests/domain/room/room-realtime-mutations.test.ts`

### 변경 내용

- Stage 시작 전 설치된 Next.js 16 문서에서 Server Actions 입력/직렬화와 client/server boundary 관련 문서를 확인한다. 확인 결과는 Stage 2 보고서에 기록한다.
- detailed score payload를 `delta` 또는 `score` 단독 계약으로 두지 않고, 다음 의도/값 정보를 함께 전달하도록 확장한다.
  - `delta`: 사용자의 증감 의도. +/− 버튼에서 필수.
  - `score`: 목표 score 또는 clear를 나타내는 값. 직접 입력과 clear에서 필수, +/−에서는 client가 계산한 target score로 함께 전달.
  - `observedScore` 또는 동등한 base value: client가 입력 당시 보고 있던 기존 score. 서버 merge 판단용이며 authoritative 값으로 신뢰하지 않는다.
  - 필요 시 `clientMutationId`: local optimistic과 server provisional echo correlation 전용. 권한·저장 판단에는 사용하지 않는다.
- 모순 처리 정책은 다음으로 고정한다.
  - +/− 입력: `observedScore + delta === score`가 성립해야 한다. 성립하지 않으면 입력 payload 오류로 거부한다.
  - 서버 현재 DB score가 `observedScore`와 같으면 `score`를 적용한다.
  - 서버 현재 DB score가 `observedScore`와 다르고 `delta`가 있으면 현재 DB score에 `delta`를 재적용해 concurrent increment/decrement 의도를 병합한다.
  - 직접 입력: `score`는 절대 목표값이므로 서버 현재 DB score가 달라도 `score`를 적용한다. 이 경로는 사용자가 명시 값으로 덮어쓰는 의도다.
  - clear: `score: null`을 절대 목표값으로 처리한다.
- 서버는 payload를 현재 DB row, score rule, CAS retry 결과 기준으로 canonical `RoomRealtimeChange`를 다시 만든다.
- delta+value 보강은 전체 match/room snapshot 전송으로 확장하지 않는다. 필요한 필드만 추가한다.
- 기존 `DraftScoreChange` 호출자를 보존하되, detailed score action/parser/server input 타입을 명확히 분리하거나 확장한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/room-match-input.test.ts
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts
git diff --check
```

### 커밋

```text
Task #145 Stage 2: 세부 점수 delta value 입력 계약 보강
```

## Stage 3 — local optimistic overlay 구현

### 산출물

신규:

- `mydocs/working/task_145_stage3.md`
- 필요 시 `src/lib/uuid-v7.ts` 또는 client-safe mutation id helper
- 필요 시 detailed score local optimistic 전용 테스트 파일

수정:

- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-live-store.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
- `tests/domain/room/room-live-model.test.ts`
- detailed score 관련 UI/domain 테스트

### 변경 내용

- detailed score 입력에 한해서 origin client local optimistic overlay를 추가한다.
- local optimistic event는 authoritative revision을 올리지 않고, 현재 authoritative baseline 위의 pending mutation으로만 적용한다.
- client mutation id 전략을 확정한다.
  - 우선 `crypto.getRandomValues` 기반 browser-safe UUIDv7 helper를 추가해 기존 `RoomRealtimeLiveEvent.mutationId` schema와 호환한다.
  - 불가능하거나 과도하면 `clientMutationId`는 generic UUID로 두고 server event `mutationId`와 별도 correlation field를 둔다. 이 경우 schema 변경과 테스트를 Stage 3에 포함한다.
- `saveDisplaySide`는 입력 handler에서 먼저 local pending을 store에 넣고, 그 다음 Server Action을 dispatch한다.
- server provisional echo가 같은 mutation id/correlation id로 돌아오면 local pending과 dedupe되어 같은 score change를 두 번 적용하지 않는다.
- action failure나 parser/rate-limit failure가 발생하면 해당 local pending을 제거하고 rollback한다.
- storage failure/CAS conflict/rejected event가 오면 해당 pending을 제거한다.
- authoritative snapshot 수신 시 해당 pending을 정리하고 DB revision 상태로 수렴한다.
- view 권한, 완료된 방, read-only scoreboard 상태에서는 local optimistic write를 수행하지 않는다.
- local pending 적용은 현재 match/draft projection에만 좁혀, 입력마다 전체 room snapshot clone과 불필요한 standings 재계산을 가능한 한 피한다. 기존 room-level projection을 재사용해야 하는 경우에는 비용을 Stage 보고서에 기록한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-live-model.test.ts
node --env-file-if-exists=.env --test tests/domain/match/room-match-input.test.ts
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts
# 추가된 detailed score local optimistic 테스트 파일이 있으면 함께 실행
git diff --check
```

### 커밋

```text
Task #145 Stage 3: 세부 점수 local optimistic 적용
```

## Stage 4 — latency·두 세션 통합 검증과 문서 정리

### 산출물

신규:

- `mydocs/working/task_145_stage4.md`

수정:

- 필요 시 `docs/architecture.md`
- 필요 시 `tests/integration/supabase/realtime-publish.test.ts`
- 필요 시 `tests/architecture/client-component-boundaries.test.ts`

### 변경 내용

- Stage 1~3 결과가 수행계획서 수용 기준을 만족하는지 대조한다.
- latency 측정/검증 근거를 남긴다.
  - 입력 이벤트 발생 → origin client 화면 값 변경
  - 입력 이벤트 발생 → Server Action dispatch
  - 입력 이벤트 발생 → Realtime provisional 수신/적용
  - 입력 이벤트 발생 → authoritative snapshot 수신/적용
  - 다른 client 화면 반영
- local optimistic의 목적은 origin client 첫 paint가 server round trip을 기다리지 않는지 확인하는 것이다. 절대 시간 수치가 환경에 민감하면, mock/performance mark/브라우저 smoke 중 관찰 가능한 근거를 Stage 4 보고서에 남긴다.
- 두 세션 smoke가 필요한 경우 Task 포트 `10145`를 사용한다. dev 또는 production 서버를 실행한 경우 HTTP 응답과 종료 결과를 기록하고 서버를 남기지 않는다.
- `docs/architecture.md` 변경 여부를 판단한다.
  - 세부 점수만 local optimistic overlay가 공식 live consistency 계약으로 남아야 하면 최소 수정한다.
  - 소스와 테스트만으로 충분하면 문서 미수정 사유를 Stage 보고서에 적는다.
- private receive-only Realtime, server-only secret, no reconnect auto DB recovery, DB SOT 계약이 유지되는지 회귀 확인한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/**/*.test.ts
pnpm lint
pnpm build
git diff --check
# 필요 시: pnpm dev -p 10145 또는 pnpm start -p 10145 smoke 후 종료 확인
```

### 커밋

```text
Task #145 Stage 4: latency 검증과 아키텍처 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.
- Stage 4 통합 검증 전후 `git status --short`로 미커밋 산출물을 확인한다.

## 커밋

- Stage 커밋은 단계 산출물과 `mydocs/working/task_145_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #145 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 구현계획서 커밋 메시지는 `Task #145: 구현 계획서 작성`으로 한다.

## 단계 의존성

- Stage 1은 Stage 2~3의 선행 조건이다. `baseRevision` 정책이 확정되어야 local pending과 server provisional dedupe를 안전하게 설계할 수 있다.
- Stage 2는 Stage 3의 선행 조건이다. delta+value payload와 merge 정책이 확정되어야 local optimistic overlay가 서버 canonical 결과와 수렴한다.
- Stage 3은 Stage 4의 선행 조건이다. local optimistic 동작이 구현되어야 latency·두 세션 검증과 문서 정리가 가능하다.
- Stage 4 완료 후 최종 보고서 작성·승인 절차로 넘어간다.

## 위험과 대응

- **baseRevision 정책으로 인한 임시 반영 누락**: future provisional을 적용하지 않으면 다른 client의 임시 반영이 늦어질 수 있다. 성능보다 잘못된 화면을 피하는 baseline 정합성을 우선하고, authoritative snapshot으로 수렴한다.
- **increment merge 오해**: +/− 입력은 current DB score에 delta를 재적용하는 merge 정책을 사용하므로, 사용자가 본 값과 서버 적용 값이 다를 수 있다. delta+observed+target 세 필드를 보존하고 authoritative snapshot으로 최종 수렴한다.
- **direct set overwrite**: 직접 입력은 절대 목표값이므로 concurrent delta를 덮을 수 있다. 이 동작은 사용자의 명시 값 입력으로 간주하고 테스트·문서에 남긴다.
- **mutation id 브라우저 호환성**: 기존 schema가 UUIDv7을 요구한다. client-safe UUIDv7 helper를 우선 구현하고, 불가피하면 correlation field를 별도로 두는 변경을 구현계획서 갱신 승인 후 적용한다.
- **latency 회귀**: local optimistic 도입이 전체 room clone이나 넓은 rerender를 유발할 수 있다. 최소 payload, pending 단위 update, set/map dedupe를 우선하고 Stage 4에서 근거를 남긴다.
- **권한·보안 경계 약화**: clientMutationId와 local optimistic이 client authoritative write로 확장될 수 있다. browser Broadcast 직접 발행과 client-side DB write는 제외 범위로 유지하고, 서버 검증·DB CAS가 최종 판단한다.
- **Stage 범위 확대**: detailed score 외 mutation까지 local optimistic을 넓히면 rollback·merge 정책이 달라진다. 이번 task에서는 제외하고, 필요 시 별도 Issue로 분리한다.

## 승인 요청 사항

- Stage 1~4 분할과 의존성
- stale/future provisional을 normal path에서 적용하지 않고 authoritative snapshot으로 수렴하는 `baseRevision` 정책
- 세부 점수 +/− 입력은 `observedScore + delta === score`를 검증하고, DB current가 observed와 다르면 delta를 current에 재적용하는 merge 정책
- 직접 입력과 clear는 절대 목표값으로 처리하는 정책
- client-safe UUIDv7 mutation id helper를 우선 검토하는 correlation/dedupe 방향
- Stage별 검증 명령과 커밋 메시지
- 필요 시에만 `docs/architecture.md`를 최소 수정하는 문서 정책
