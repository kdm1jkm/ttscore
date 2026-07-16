# Task #42 구현계획서 — DB SOT 기반 전체 증분 Realtime 동기화

수행계획서: [`task_42.md`](task_42.md)
GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 전체 증분 이벤트 계약과 발행 방식 확정 | `mydocs/tech/task_42_realtime.md` | mutation-event 매트릭스, 공식 문서, 기준 지연 측정과 발행 방식 비교 |
| 2 | 커밋 후 전체 증분 이벤트 발행 | `src/domain/room-events.ts`, 서버 mutation·publisher·Supabase 경계 | 커밋 후 delta, 연속 revision, 실패 시 미발행, private 수신 전용 검증 |
| 3 | 클라이언트 전체 증분 적용과 DB 복구 | 방 live reducer·구독 어댑터·경기 입력 동기화 | 모든 event 적용, 중복·역전·누락, 재연결·cleanup 검증 |
| 4 | 다중 세션 성능·수용 검증과 공식 문서화 | `docs/architecture.md`, 통합 검증 결과 | 전체 mutation 다중 세션, 세부점수 p95·최댓값, `pnpm verify` |

## 문서 위치 확인

수행계획서에서 승인된 공식 문서와 내부 조사 기록의 경계를 그대로 따른다. DB SOT·증분 이벤트·복구 규칙은 공식 아키텍처 문서에 두고, 선택 전 비교와 측정 결과는 task 기술 조사에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| DB SOT·증분 Realtime 공식 기준 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 4에서 최종 구현과 일치하는 기여자용 기준 반영 |
| mutation-event 매트릭스·발행 방식·측정 근거 | `mydocs/tech/task_42_realtime.md` | `mydocs/tech/task_42_realtime.md` | OK | Stage 1 선택 근거와 이후 측정 결과 보관 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_42_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_42_report.md` | OK | Stage 4 승인 뒤 별도 최종 절차에서 작성 |

## Stage 1 — 전체 증분 이벤트 계약과 발행 방식 확정

### 산출물

신규:

- `mydocs/tech/task_42_realtime.md`
- `mydocs/working/task_42_stage1.md`

수정:

- 없음

### 변경 내용

- `src/app/actions/rooms.ts`의 모든 공유 mutation과 `RoomApplicationService`의 저장 필드를 대조한다.
- 참가자 추가·삭제·이동·섞기·실력 변경, 경기 방식·핸디캡·세부점수 설정, 대진 생성, draft 저장·점수 변경·세트 승자 선택, 경기방 완료를 mutation-event 매트릭스에 빠짐없이 기록한다.
- 각 행에 DB 변경 필드, 커밋 후 authoritative delta, event kind, 클라이언트 적용 대상, 파생 상태 재계산, payload 노출 필드와 검증 테스트를 적는다.
- 공통 envelope는 방 코드, 커밋된 단조 증가 revision, 판별 가능한 event kind와 최소 payload를 갖도록 고정한다. 범용 JSON Patch와 전체 room document 전송은 채택하지 않는다.
- 설치된 Next.js 16.2.10 로컬 문서에서 Server Action 완료와 재검증 경계를 확인한다.
- 현재 Supabase Realtime 공식 문서에서 private Broadcast, 인증·RLS, DB-origin Broadcast, 발행 확인, 채널 수명주기와 전달 실패 특성을 확인한다.
- 현재 application publisher와 DB-origin 후보를 커밋 원자성, 지연, serverless 수명주기, private 수신 전용 정책, 로컬·운영 구성 일치 측면에서 비교해 Stage 2 발행 방식을 하나로 확정한다.
- 현재 세부점수 경로를 로컬 Supabase와 두 브라우저 세션에서 최소 50회 측정해 DB 커밋, 발행, 수신과 DOM 반영 시점을 분리한 기준값을 기록한다.
- Stage 2·3의 정확한 제품 파일, 신규 테스트 파일, event union과 reducer 규칙을 기술 조사 문서에 확정한다.
- 수행계획 범위를 벗어난 영속 outbox, 새 외부 서비스·패키지 또는 JSONB 구조 변경이 필요하면 Stage 1을 완료하지 않고 계획 변경 승인을 요청한다.

### 검증

```powershell
Test-Path node_modules\next\dist\docs
rg -n "mutateRoom\(|mutateRoomForm\(|mutateMatchDraft\(" src/app/actions/rooms.ts
rg -n "async (addMember|deleteMember|moveMember|shuffleMembers|updateMemberSkillLevel|updateRoomMatchFormat|updateRoomHandicapSettings|updateRoomDetailedScoreSetting|generateSchedule|completeRoom|saveMatchDraft|changeMatchDraftScore|selectMatchSetWinner)" src/server/room-application-service.ts
rg -n "room:document-changed|room:score-changed|router\.refresh|revision" src tests
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-live-model.test.ts tests/room-mutation-publisher.test.ts tests/realtime-publish.test.ts
git diff --check
```

- `Test-Path`는 `True`여야 한다.
- mutation-event 매트릭스는 위 13개 mutation을 모두 포함하고 각 event가 전체 문서가 아닌 변경분만 전달해야 한다.
- application publisher와 DB-origin 후보 중 선택한 방식, 제외 근거와 실패 복구 방식이 명시돼야 한다.
- 기준 지연은 최소 50회 표본의 p50·p95·최댓값과 측정 환경을 기록해야 한다.
- 로컬 Supabase와 개발 서버를 사용했다면 측정 후 종료한다.

### 커밋

```text
Task #42 Stage 1: 전체 증분 Realtime 계약과 발행 방식 확정
```

## Stage 2 — 커밋 후 전체 증분 이벤트 발행

### 산출물

신규:

- Stage 1에서 확정한 `tests/room-events.test.ts` 또는 동일 목적의 단일 계약 테스트
- 발행 경계를 분리해야 할 때만 `src/server/room-realtime-projector.ts`와 직접 테스트
- `mydocs/working/task_42_stage2.md`

수정:

- `src/domain/room-events.ts`
- `src/server/room-application-service.ts`
- `src/server/room-mutation-publisher.ts`
- `src/server/data/realtime.ts`
- `src/app/actions/room-action-mutators.ts`
- `src/app/actions/rooms.ts`
- Stage 1에서 DB-origin 발행을 선택한 경우 `supabase/schema.sql`
- `scripts/verify-local-supabase.mjs`
- `tests/room-application-service.test.ts`
- `tests/room-mutation-publisher.test.ts`
- `tests/realtime-publish.test.ts`
- DB 정책을 바꾼 경우 `tests/supabase-schema.test.ts`

### 변경 내용

- `src/domain/room-events.ts`에 공통 envelope와 mutation-event 매트릭스에서 승인된 판별 union을 정의하고 Zod 기반 runtime parser를 제공한다.
- payload는 커밋된 DB 결과에서 만든 room patch, member add/remove/update/order, schedule 생성, match draft·결과와 room 완료 delta만 포함한다. 전체 room document, 비밀번호·세션·서비스 역할 정보는 포함하지 않는다.
- `RoomApplicationService`의 mutation 결과가 저장 성공 뒤 authoritative delta와 revision을 반환하게 한다. CAS 재시도 중간값과 `changed: false` 결과는 발행 대상으로 만들지 않는다.
- server publisher는 연속 revision을 가진 하나의 room event만 발행한다. 저장 실패·검증 실패·CAS 최종 실패에서는 발행과 캐시 성공 처리를 하지 않는다.
- `room:document-changed`와 `room:score-changed` 이중 계약을 승인된 단일 event 계약으로 교체한다.
- Stage 1에서 선택한 Supabase 발행 방식을 적용하고, private 채널에서 서버만 발행하며 authenticated 익명 클라이언트는 수신만 가능하게 유지한다.
- 발행 실패는 DB 커밋을 되돌린 것처럼 응답하지 않는다. 서버 로그에 비밀값 없이 roomCode·revision·event kind와 실패 상태만 남기고, 클라이언트는 다음 revision 공백 또는 재연결에서 DB SOT로 복구한다.
- 로컬 Supabase 검증 스크립트에 private 수신 성공, 클라이언트 발행 거부, event parser와 revision 전달을 추가한다.
- Stage 1 확정 목록 밖 제품 파일이 필요하거나 선택한 발행 방식이 공식 문서 검증과 맞지 않으면 구현계획서를 갱신하고 승인을 요청한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-events.test.ts tests/room-application-service.test.ts tests/room-mutation-publisher.test.ts tests/realtime-publish.test.ts tests/supabase-schema.test.ts
pnpm lint
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

- 실제 생성한 테스트 파일명이 다르면 Stage 1에서 확정한 이름으로 명령을 치환한다.
- 모든 공유 mutation이 `changed: true`인 커밋 후 정확히 한 event를 만들고 `changed: false`와 실패는 만들지 않아야 한다.
- event payload와 revision은 저장된 결과와 일치해야 한다.
- authenticated 클라이언트의 발행은 거부되고 server 발행은 private subscriber에 도달해야 한다.
- Supabase 서비스와 개발 서버를 검증 후 실행 상태로 남기지 않는다.

### 커밋

```text
Task #42 Stage 2: 커밋 후 전체 증분 Realtime 발행 구현
```

## Stage 3 — 클라이언트 전체 증분 적용과 DB 복구

### 산출물

신규:

- `tests/room-realtime-lifecycle.test.ts` 또는 Stage 1에서 확정한 동일 목적 테스트
- 필요 시 순수 reducer를 분리한 `src/app/r/[roomCode]/room-live-reducer.ts`
- `mydocs/working/task_42_stage3.md`

수정:

- `src/app/r/[roomCode]/room-realtime-port.ts`
- `src/app/r/[roomCode]/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/room-live-model.ts`
- `src/app/r/[roomCode]/room-live-store.ts`
- `src/app/r/[roomCode]/room-live-state.ts`
- `src/app/r/[roomCode]/room-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` 중 recovery 경계와 연결된 부분
- `tests/room-live-model.test.ts`
- `tests/match-score-sync-model.test.ts`
- `tests/architecture-boundaries.test.ts`가 신규 모듈 경계를 요구하는 경우 해당 테스트

### 변경 내용

- Realtime port를 단일 room event 수신 계약으로 바꾸고 브라우저 어댑터가 runtime parser를 통과한 payload만 전달하게 한다.
- 방 live reducer는 연속된 다음 revision의 room·member·schedule·match·completion delta를 immutable하게 snapshot에 적용한다.
- match 결과나 설정 변경으로 생기는 standings·표시 상태 등 파생 값은 기존 순수 도메인 계산을 재사용해 event 적용 직후 다시 계산한다.
- 세부점수와 draft event는 일반 event와 같은 revision 순서를 따르되 전체 snapshot fetch, debounce와 timer 없이 수신 콜백에서 즉시 반영한다.
- `revision <= currentRevision`은 무시하고 `revision > currentRevision + 1`은 recovery를 요청한다. Stage 1에서 짧은 순서 역전 버퍼를 승인했다면 그 규칙과 상한만 적용한다.
- 정상 연결의 일반 event에서 `router.refresh()`를 호출하지 않는다. 초기 서버 snapshot 교체, revision 공백, 구독 재연결과 저장 실패 복구만 명시적인 recovery 함수로 DB SOT를 읽는다.
- 인증이 끝나기 전에 unmount돼도 채널을 만들지 않거나 생성 즉시 제거하고, cleanup은 같은 구독의 channel만 한 번 제거한다.
- 초기 `SUBSCRIBED`와 실제 재연결을 구분해 불필요한 첫 전체 refresh를 없애고, 연결 복구 때만 최신 DB snapshot과 수렴한다.
- 현황 화면과 세부점수·승자 전용 입력 화면이 같은 event 계약과 revision 규칙을 사용하게 한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-events.test.ts tests/room-live-model.test.ts tests/match-score-sync-model.test.ts tests/room-realtime-lifecycle.test.ts tests/architecture-boundaries.test.ts
pnpm lint
rg -n "room:document-changed|room:score-changed|onDocumentChanged|onScore" src tests
rg -n "router\.refresh" src/app/r/[roomCode]
git diff --check
```

- 실제 생성한 테스트 파일명이 다르면 Stage 1에서 확정한 이름으로 명령을 치환한다.
- 정상 event 적용 테스트에서는 recovery와 `router.refresh()`가 호출되지 않아야 한다.
- 모든 event kind의 연속 적용, 중복·과거 무시, revision 공백 recovery, snapshot 교체 뒤 스트림 재개를 검증해야 한다.
- 인증 준비 중 unmount, 반복 subscribe/unsubscribe와 재연결에서 채널·핸들러가 중복되거나 남지 않아야 한다.
- `router.refresh()` 검색 결과는 초기·공백·재연결·저장 실패 recovery 이유로 설명 가능한 호출만 남아야 한다.

### 커밋

```text
Task #42 Stage 3: 클라이언트 전체 증분 적용과 DB 복구 구현
```

## Stage 4 — 다중 세션 성능·수용 검증과 공식 문서화

### 산출물

신규:

- `mydocs/working/task_42_stage4.md`
- 성능 측정을 반복 가능하게 만들 필요가 확인된 경우 Stage 1에서 승인한 검증 스크립트

수정:

- `docs/architecture.md`
- `mydocs/tech/task_42_realtime.md`
- 다중 세션 검증에서 발견된 이슈를 고치는 데 필요한 Stage 2·3 승인 파일
- 해당 회귀를 고정하는 관련 테스트

### 변경 내용

- 공식 아키텍처 문서에 DB SOT, 커밋 후 typed delta, 방 단위 revision, private 수신 전용 채널, 정상 증분 경로와 DB recovery 경계를 기록한다.
- 기술 조사 문서에 최종 event 매트릭스, 선택한 발행 방식, 기준값과 구현 후 지연 결과를 대조한다.
- 설정 단계용 방에서 참가자 추가·삭제·이동·섞기·실력 변경과 경기 방식·핸디캡·세부점수 설정을 두 브라우저 세션으로 검증한다.
- 진행 단계용 방에서 대진 생성, 세부점수·draft, 승자 전용 입력, 경기 결과와 경기방 완료를 두 브라우저 세션으로 검증한다.
- 각 일반 mutation이 다른 화면에 전체 refresh 없이 delta로 반영되고, DB를 직접 다시 읽은 snapshot과 결과가 일치하는지 확인한다.
- 세부점수는 최소 50회 반복해 DB 커밋 완료→다른 화면 DOM 반영의 p50·p95·최댓값을 기록한다. 잠정 목표 p95 250ms 이하·최대 500ms 이하를 넘으면 Stage 4를 완료하지 않고 원인을 분석한다.
- 동시 입력, 중복·역전·누락 event, 네트워크 단절·복구, 새로고침과 화면 이탈을 검증한다.
- 검증 중 발견한 결함은 Stage 2·3 승인 범위에서만 수정하고 관련 자동 테스트를 추가한다. 계약·문서 위치·외부 의존성 변경이 필요하면 계획 변경 승인을 요청한다.
- 로컬 Supabase와 개발 서버를 검증 직후 종료한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm verify
git diff --check
git status --short
```

- 단계 보고서에 mutation별 다중 세션 결과, 전체 refresh 미사용 근거와 DB snapshot 대조 결과를 기록한다.
- 세부점수 50회 이상의 p50·p95·최댓값과 측정 환경을 기록한다.
- 연결 복구 뒤 최신 DB revision과 두 화면 상태가 일치해야 한다.
- `pnpm verify`의 lint, 전체 테스트와 production build가 모두 통과해야 한다.
- `git status --short`에는 Stage 4의 의도한 산출물만 있어야 한다.

### 커밋

```text
Task #42 Stage 4: 다중 세션 성능 검증과 Realtime 문서화
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하거나 커밋하지 않는다.
- Stage 1의 mutation-event 매트릭스와 정확한 파일 목록은 Stage 2·3의 입력 계약이다.
- Stage 2·3에서 event 계약이나 문서 위치가 달라져야 하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 세부점수 지연 목표를 넘으면 평균값으로 숨기지 않고 p95·최댓값과 원인을 보고한다.
- 단계 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 커밋

- Stage 1: `mydocs/tech/task_42_realtime.md`, 조사 결과와 `task_42_stage1.md`
- Stage 2: 커밋 후 전체 event 발행, 서버·Supabase 테스트와 `task_42_stage2.md`
- Stage 3: 클라이언트 전체 delta 적용·recovery, 수명주기 테스트와 `task_42_stage3.md`
- Stage 4: 다중 세션·성능 검증, 공식 문서와 `task_42_stage4.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #42 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 event 매트릭스, 발행 방식, 정확한 파일 목록과 단계 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 커밋 후 authoritative delta 발행과 단계 보고서가 승인된 뒤 진행한다.
- Stage 4는 Stage 3의 모든 event 적용·recovery·구독 수명주기 검증과 단계 보고서가 승인된 뒤 진행한다.
- 최종 결과보고서와 PR 게시 절차는 Stage 4 승인 뒤 `task-final-report` 절차로 진행한다.

## 위험과 대응

- **Stage 1 결정 전 구현 고정**: Supabase 발행 방식은 공식 문서와 기준 측정 전에 확정하지 않는다. Stage 1 보고서 승인으로 Stage 2 입력을 고정한다.
- **DB 커밋과 event 발행 사이 실패**: 선택한 방식의 원자성 한계를 테스트·문서화하고, revision 공백과 재연결은 DB SOT recovery로 수렴시킨다.
- **event payload 과대화**: 전체 room document와 범용 JSON Patch를 금지하고 mutation-event 매트릭스의 최소 typed delta만 허용한다.
- **파생 상태 불일치**: standings와 표시 상태는 DB 필드처럼 전송하지 않고 기존 순수 도메인 계산으로 delta 적용 뒤 재계산한다.
- **지연 회귀**: 세부점수 정상 경로에서 channel join, 전체 fetch, debounce와 timer가 발생하지 않게 하고 최소 50회 p95·최댓값으로 검증한다.
- **구독 누수**: 인증 Promise, channel 소유권, cleanup과 재연결 전이를 독립 테스트로 고정한다.
- **보안 경계 약화**: authenticated 익명 사용자는 수신만 허용하고 server publish·secret·최소 runtime-validated payload 경계를 유지한다.
- **#41 범위 혼입**: 현재 JSONB 구조를 유지하며 저장 구조 변경이나 migration은 이 task에 포함하지 않는다.

## 승인 요청 사항

- Stage 1에서 13개 공유 mutation의 event 매트릭스와 application publisher·DB-origin 중 발행 방식을 확정하고 별도 단계 승인을 받는 방식
- Stage 2에서 커밋된 DB 결과로만 최소 typed delta를 만들고 단일 방 revision event로 발행하는 범위
- Stage 3에서 모든 공유 event를 정상 경로의 추가 fetch 없이 적용하고 DB 조회를 초기·누락·재연결·실패 recovery로 제한하는 범위
- Stage 4에서 설정·진행 단계의 모든 mutation을 두 세션으로 검증하고 세부점수 50회 이상의 p95 250ms·최대 500ms 기준을 적용하는 방식
- 각 Stage 산출물과 `mydocs/working/task_42_stage{N}.md`를 지정된 커밋 메시지로 함께 커밋하는 방식
- Stage별 완료보고서 승인 없이 다음 Stage로 진행하지 않는 의존성
