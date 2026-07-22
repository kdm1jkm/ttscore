# 수행계획서

GitHub Issue: [#145](https://github.com/kdm1jkm/ttscore/issues/145)

## 목적

세부 점수 입력 화면의 origin client latency를 줄이기 위해, 해당 화면에 한해 `local → realtime → DB` 3단계 optimistic 흐름을 도입한다. 대부분의 공유 mutation은 Task #128 이후의 server provisional Realtime → DB CAS → authoritative/rejected 구조를 유지하고, `public.rooms`를 경기방 상태의 유일한 SOT로 두는 결정은 변경하지 않는다.

세부 점수 client → server 전달은 성능을 이유로 `delta`만 남기거나 값만 남기는 식으로 축소하지 않는다. 고정합성이 필요한 상황에서 서버가 현재 DB row와 입력 의도를 병합·검증·재적용할 수 있도록, 사용자의 변경 의도인 `delta`와 관찰/목표 값(`value` 또는 동등한 canonical score)을 함께 전달하는 계약을 유지·보강한다.

직전 아키텍처 검토에서 확인한 `baseRevision` 미검사 위험도 함께 해결한다. 현재 provisional event가 현재 authoritative revision보다 오래된 기준에서 도착해도 pending으로 들어갈 수 있으므로, stale/future provisional 적용 정책을 고정해 최신 화면 상태를 과거 provisional delta가 덮지 않게 한다.

## 배경

Task #42는 Realtime typed delta를 도입해 `router.refresh()`와 전체 RSC snapshot 재조회 중심 경로를 제거했고, 로컬 측정에서 UI 클릭→다른 탭 DOM p95를 3,291ms에서 296ms로 낮췄다. 이후 Task #118은 `realtime.messages` partition 장애가 저장 자체를 실패시키는 문제를 확인했고, 저장 RPC와 Realtime 발행을 분리하는 근거가 되었다. Task #128은 `public.rooms` DB SOT를 유지하면서 서버 direct Broadcast로 `provisional → DB CAS → authoritative/rejected` 수렴 구조를 정리했다.

현재 구조의 기본 방향은 맞지만, 세부 점수 입력 화면의 origin client도 서버 Realtime echo를 받아야 화면 값이 바뀐다. 점수 입력은 사용자가 가장 자주 반복하는 고빈도 상호작용이므로, DB SOT를 제외한 live path 판단은 성능, 특히 latency를 우선한다. 다만 성능 개선은 client authoritative write, browser Broadcast 직접 발행, replay/recovery 재도입이 아니라 origin client의 local optimistic overlay로 제한한다.

관련 기준 문서와 산출물은 [Task #128 최종 보고서](../report/task_128_report.md), [Task #118 최종 보고서](../report/task_118_report.md), [Task #136 최종 보고서](../report/task_136_report.md), [아키텍처 문서](../../docs/architecture.md)다. Next.js 관련 소스 변경 전에는 설치된 `node_modules/next/dist/docs/`의 Server Actions와 client/server 경계 문서를 확인한다.

## 범위

### 포함

- `room-live-model`의 provisional `baseRevision` 처리 보강
  - stale provisional(`baseRevision < current authoritative revision`)이 화면을 덮지 않도록 처리
  - future provisional(`baseRevision > current revision`)을 normal path에서 임의 적용하지 않는 정책 확정
  - `match.updated`처럼 큰 payload가 최신 match state를 과거 상태로 되돌리는 회귀 방지
- 세부 점수 입력 화면의 local optimistic overlay
  - 대상: `src/app/r/[roomCode]/m/[matchIndex]/**`의 detailed score 입력 경로
  - 대상 입력: +/− 버튼, 직접 점수 입력, draft clear/final로 이어지는 저장 경로
  - origin client가 Server Action 응답이나 Realtime echo를 기다리지 않고 즉시 표시
  - local optimistic은 authoritative revision을 올리지 않음
- 세부 점수 client → server payload 보강
  - `delta`와 값 기반 정보(`value`, 목표 score 또는 동등한 canonical score)를 함께 전달
  - 서버는 client 값을 권위 있는 결과로 신뢰하지 않고 현재 DB row, `baseRevision`, CAS 결과 기준으로 검증·재적용
  - `delta`와 값 기반 정보가 서로 모순될 때의 정책을 구현계획서에서 선택하고 테스트로 고정
- local pending과 server provisional echo의 correlation/dedupe
  - client 생성 mutation/correlation id를 사용할지 확정
  - id는 권한·정합성 판단이 아니라 같은 mutation 중복 적용 방지에만 사용
  - server-generated mutationId 경로와 호환
- rollback과 authoritative 수렴
  - action failure, validation failure, rate limit, storage failure, CAS conflict, rejected event 처리
  - authoritative snapshot 수신 시 local/realtime pending 정리
- latency/performance 검증
  - 입력 이벤트→origin 화면 변경
  - 입력 이벤트→Server Action dispatch
  - 입력 이벤트→Realtime provisional 적용
  - 입력 이벤트→authoritative 수렴
  - 다른 client 반영 latency
- 필요 시 `docs/architecture.md`의 Realtime 일관성 절 보강
  - 대부분 mutation은 server provisional Realtime 구조 유지
  - 세부 점수 입력만 local optimistic overlay 적용
  - DB SOT 외 live path 판단은 성능 우선

### 제외

- 참가자 추가/삭제/정렬, 설정 변경, 대진 생성, 방 완료 mutation의 local optimistic 적용
- browser의 Supabase Broadcast 직접 발행
- client authoritative event 또는 client-side DB write 도입
- `public.rooms` SOT 변경
- Event Sourcing, CQRS read model, custom transactional outbox 도입
- Realtime Replay 또는 reconnect 자동 DB recovery 재도입
- 운영 Supabase 설정 변경, secret/key rotation, 배포 작업
- 점수 규칙, 승패/순위 계산 규칙 변경
- delta-only 또는 value-only로 세부 점수 client → server payload를 단순화하는 변경
- DB SOT 유지에 필요하지 않은 내구성 계층, 별도 queue/worker, read model, normal path DB refetch 추가

## 설계 방향

- **SOT 경계**: `public.rooms` metadata/data/revision이 유일한 authoritative state다. local optimistic과 Realtime provisional은 표시·전송 경로이며 authoritative revision을 만들지 않는다.
- **성능 우선 경계**: DB SOT를 제외한 live path 판단은 latency를 우선한다. stale/future provisional 처리도 DB fetch/RSC refresh를 normal path에 추가하지 않는 방향으로 해결한다.
- **적용 범위 최소화**: local optimistic은 detailed score 입력 화면에만 넣는다. 나머지 mutation은 Task #128의 server provisional Realtime 구조를 유지해 불필요한 rollback·merge 복잡도를 피한다.
- **입력 payload**: 세부 점수 입력은 `delta`와 값 기반 정보를 함께 보낸다. +/− 입력은 의도(`delta`)와 목표 score를, 직접 입력은 목표 score와 가능한 변경 의도를, clear/final은 상태 전환 의도와 값 기반 결과를 구분한다.
- **서버 검증**: 서버는 client payload를 신뢰하지 않는다. 현재 DB row와 revision, 기존 점수 규칙, CAS 결과를 기준으로 canonical mutation outcome을 만든다.
- **correlation/dedupe**: 같은 사용자의 local optimistic과 server provisional echo가 중복 적용되지 않도록 mutation/correlation id를 둔다. client가 생성하는 id를 허용하더라도 권한·저장 판단에는 사용하지 않는다.
- **rollback 모델**: local pending은 authoritative baseline 위의 overlay로 취급한다. rejected/action failure가 오면 해당 pending만 제거하고, 남은 pending을 최신 authoritative snapshot 위에 재적용한다.
- **payload 비용**: delta+value를 보존하되 전체 match/room snapshot을 client → server payload에 싣지 않는다. event와 pending 구조는 set/map 기반 dedupe를 우선해 입력마다 전체 room 비교를 피한다.
- **문서 정책**: 제품 아키텍처 계약이 바뀌면 `docs/architecture.md`를 최소 수정한다. Issue별 판단과 단계 결과는 `mydocs/`에 남긴다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자·유지보수자 | `docs/architecture.md` | `mydocs/tech/` | 세부 점수만 local optimistic overlay를 적용하는 live consistency 계약이 제품 아키텍처에 영향을 주는 경우 기존 공식 진실 원천에 최소 반영한다. 변경이 필요 없으면 Stage에서 근거를 남기고 수정하지 않는다. |
| `mydocs/plans/task_145.md` | 작업 계획 | 작업지시자·내부 작업자 | `mydocs/plans/` | 해당 없음 | Hyper-Waterfall 수행계획서 위치다. |
| `mydocs/plans/task_145_impl.md` | 구현 계획 | 작업지시자·내부 작업자 | `mydocs/plans/` | 해당 없음 | 단계별 산출물과 검증 명령을 고정하는 구현계획서 위치다. |
| `mydocs/working/task_145_stage{N}.md` | 단계 보고 | 작업지시자·내부 작업자 | `mydocs/working/` | 해당 없음 | 각 Stage 완료 결과와 검증 근거를 남기는 위치다. |
| `mydocs/report/task_145_report.md` | 최종 보고 | 작업지시자·내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 결과보고서 표준 위치다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_145.md`
- `mydocs/plans/task_145_impl.md`
- `mydocs/working/task_145_stage{N}.md`
- `mydocs/report/task_145_report.md`
- 필요 시 세부 점수 latency 측정 또는 local optimistic 전용 테스트 파일

수정:

- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-live-store.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts`
- `src/app/actions/rooms.ts`
- `src/app/actions/room-match-input.ts`
- `src/server/room-application-service.ts`
- `src/server/rooms.ts`
- `src/domain/room-events.ts`
- `tests/domain/room/room-live-model.test.ts`
- `tests/domain/room/room-realtime-mutations.test.ts`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/integration/supabase/realtime-publish.test.ts`
- 상세 점수 입력 관련 UI/domain 테스트
- 필요 시 `docs/architecture.md`

이번 task 산출물:

- `mydocs/plans/task_145.md`
- `mydocs/plans/task_145_impl.md`
- `mydocs/working/task_145_stage{N}.md`
- `mydocs/report/task_145_report.md`

## 잠정 단계

- **Stage 1 — Realtime baseline 정합성 보강**
  - `baseRevision` 기반 stale/future provisional 처리 정책 확정 및 reducer 테스트 추가
  - normal path DB fetch/RSC refresh 추가 없이 stale provisional이 최신 snapshot을 덮지 않음을 검증
- **Stage 2 — 세부 점수 delta+value payload 계약**
  - detailed score 입력/Server Action/application service 입력 계약에 delta+value 보존 반영
  - delta/value 모순 처리 정책과 server 검증 경계 테스트 추가
- **Stage 3 — local optimistic overlay 구현**
  - detailed score 입력 화면에 local pending overlay 적용
  - local pending과 server provisional echo dedupe, rejected/action failure rollback, authoritative 수렴 구현
- **Stage 4 — latency·두 세션 통합 검증과 문서 정리**
  - origin local paint, server provisional, authoritative, 다른 client 반영 구간 검증
  - 필요 시 `docs/architecture.md` 보강
  - 전체 lint/test/build와 Task #145 수용 기준 대조

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/domain/room/room-live-model.test.ts`
  - stale/future provisional, rejected rollback, authoritative 수렴 단위 테스트
  - route 정상 경로에 DB fetch/RSC refresh가 추가되지 않았는지 정적 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/domain/match/room-match-input.test.ts tests/domain/room/room-realtime-mutations.test.ts`
  - delta+value payload validation, 모순 처리 정책, server canonical 재적용 테스트
  - 기존 server-only Realtime publisher와 DB SOT 계약 회귀 확인
- Stage 3
  - detailed score 입력 local optimistic 테스트
  - local pending + server provisional dedupe 테스트
  - action failure/rate limit/storage failure/CAS conflict rollback 테스트
  - view 권한/완료 방 미적용 테스트
- Stage 4
  - `node --env-file-if-exists=.env --test tests/**/*.test.ts`
  - `pnpm lint`
  - `pnpm build`
  - `git diff --check`
  - 필요 시 포트 `10145`에서 `pnpm dev -p 10145` 또는 `pnpm start -p 10145` smoke 후 서버 종료 확인
  - 두 세션에서 origin client 즉시 반영, 다른 client Realtime 반영, authoritative 수렴 확인

### 통합 검증

- `public.rooms` DB SOT가 유지된다.
- DB SOT를 제외한 live path 변경은 성능 우선 원칙을 따른다.
- detailed score origin client의 첫 화면 반영이 서버 왕복을 기다리지 않는다.
- detailed score client → server payload는 delta와 값 기반 정보를 함께 유지한다.
- 다른 client는 기존 server direct Realtime provisional 경로로 반영된다.
- stale/future provisional이 현재 화면을 잘못 덮지 않는다.
- rejected/action failure/storage failure/CAS conflict/rate limit 실패 시 local optimistic 상태가 rollback된다.
- private receive-only Realtime, 서버 전용 secret, no reconnect auto DB recovery 계약이 유지된다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **local/server projection 불일치**: client가 local optimistic으로 보여준 값과 서버 canonical 결과가 다를 수 있다. 같은 `RoomRealtimeChange` projection을 재사용하고 authoritative snapshot 수렴을 최종 기준으로 둔다.
- **delta+value 모순**: 같은 요청 안에서 delta와 목표 값이 맞지 않을 수 있다. 구현계획서에서 값 우선·delta 우선·거부 중 하나를 고정하고 테스트로 방어한다.
- **중복 적용**: local pending과 server provisional echo가 같은 mutation을 두 번 적용할 수 있다. mutation/correlation id와 set/map 기반 dedupe를 사용한다.
- **stale provisional 적용**: 늦게 도착한 provisional이 최신 화면을 덮을 수 있다. `baseRevision` 정책을 Stage 1에서 먼저 고정한다.
- **latency 회귀**: delta+value payload, 전체 snapshot clone, 넓은 state update가 입력 latency를 악화시킬 수 있다. 최소 payload와 pending 단위 업데이트를 우선하고 측정 구간을 분리한다.
- **권한 경계 혼동**: client-generated id나 local optimistic이 client authoritative write로 오해될 수 있다. 서버 권한·DB SOT·private receive-only 경계를 유지하고 문서화한다.
- **브라우저 검증 환경 변동**: 두 세션 smoke는 로컬 환경과 포트 상태에 영향을 받는다. Task 포트는 `10000 + 145 = 10145`로 고정하고, 실행한 서버는 종료 결과를 기록한다.

## 승인 요청 사항

- 대부분의 mutation은 Task #128의 server provisional Realtime → DB CAS → authoritative/rejected 구조를 유지하는 범위
- 세부 점수 입력 화면에만 `local → realtime → DB` optimistic overlay를 추가하는 범위
- 세부 점수 client → server payload에서 `delta`와 값 기반 정보를 모두 유지하는 계약
- DB SOT를 제외한 live path 판단은 성능, 특히 latency를 우선하는 설계 원칙
- `baseRevision` 기반 stale/future provisional 처리 보강을 Stage 1에서 우선 수행하는 순서
- `docs/architecture.md`는 제품 아키텍처 계약 변경이 필요할 때만 최소 수정하는 문서 위치 판단
- Task #145 검증 포트 `10145` 사용과 Stage 1~4 잠정 진행 순서

승인되면 `task_145_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
