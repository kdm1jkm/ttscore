# Task #136 구현계획서

수행계획서: [`task_136.md`](task_136.md)
GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 운영 Realtime 수신·발행 경계 진단 | `mydocs/working/task_136_stage1.md` | 운영 설정·증상 확인은 읽기 전용으로만 기록 |
| 2 | 실패 진단과 회귀 계약 보완 | Realtime 구독·publisher 진단 코드, 관련 테스트, `mydocs/working/task_136_stage2.md` | RED→GREEN 단위·계약 테스트, 비밀값 비노출 확인 |
| 3 | 로컬 private Realtime 통합 검증 | 로컬 Supabase·두 세션 검증 결과, `mydocs/working/task_136_stage3.md` | anonymous Auth, private Broadcast, 상세 점수·세트 점수만 수렴 |
| 4 | 운영 설정 절차 정합화와 baseline 기록 | `docs/deployment.md`, 필요 시 `docs/architecture.md`, `mydocs/working/task_136_stage4.md` | 운영 smoke baseline, 문서 diff 검증 |
| 5 | 운영 Anonymous Sign-ins 정합화와 재검증 | `supabase/config.toml`, `mydocs/working/task_136_stage5.md`, `mydocs/report/task_136_report.md` | PATH `supabase` config push, 운영 두 세션 smoke, 전체 자동 검증 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 따른다. 운영자가 반복 참조하는 Supabase Auth, private Realtime, 배포 환경 사전 조건과 배포 후 검증 절차는 `docs/deployment.md`에 둔다. Realtime 아키텍처 계약이 실제로 바뀔 때만 `docs/architecture.md`를 최소 수정한다. 특정 진단·단계 결과·최종 요약은 `mydocs/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `docs/deployment.md` | `docs/` | `docs/deployment.md` | OK | 운영 사전 조건·배포 후 검증 절차 |
| `docs/architecture.md` | `docs/` | `docs/architecture.md` | 조건부 OK | Realtime 실패·수렴 계약 변경 시에만 수정 |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_136_impl.md` | OK | 승인된 수행계획의 Stage 실행 고정 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_136_stage{N}.md` | OK | 각 Stage 결과와 검증 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_136_report.md` | OK | PR 생성 전 task 결과 요약 |

## Stage 1 — 운영 Realtime 수신·발행 경계 진단

### 산출물

신규:

- `mydocs/working/task_136_stage1.md`

### 변경 내용

- 운영 Anonymous Sign-ins, private channel 정책, authenticated `room:%` Broadcast 수신 정책, 배포 플랫폼 환경 변수 이름과 적용 환경을 비밀값 없이 읽기 전용으로 확인한다.
- 편집 링크와 조회 링크를 분리한 두 브라우저에서 저장 성공, 새로고침 수렴, 열린 화면 비수신 증상을 다시 구분해 기록한다.
- 익명 인증 실패, `realtime.setAuth` 실패, private channel subscribe 실패, 서버 direct Broadcast 실패 중 어느 경계가 실제 원인인지 Stage 2 구현 범위로 환원한다.
- 운영 Supabase Auth·Realtime 설정, 호스팅 secret, 재배포, SQL, migration repair는 이 Stage에서 변경하지 않는다.

### 검증

```powershell
git status --short
git diff --check
```

운영 Dashboard와 배포 플랫폼 확인은 명령 출력에 token, key, project ref, access code, room UUID, 사용자 데이터를 남기지 않고 단계 보고서에는 상태·이름·환경만 기록한다.

### 커밋

```text
Task #136 Stage 1: 운영 Realtime 경계 진단
```

## Stage 2 — 실패 진단과 회귀 계약 보완

### 산출물

수정 가능:

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/server/data/realtime-publisher.ts`
- `src/server/room-application-service.ts` — delivery mapping 보강이 필요할 때만 수정
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-application-service.test.ts`
- `tests/integration/supabase/realtime-publish.test.ts`
- `tests/ui/room-access-ui.test.ts`
- `mydocs/working/task_136_stage2.md`

### 변경 내용

- 먼저 실패하는 테스트를 추가해 클라이언트 구독 경계가 `auth-session`, `auth-anonymous`, `realtime-auth`, `subscribe` 실패를 비민감 진단으로 구분하는지 고정한다.
- 서버 direct Broadcast publisher는 HTTP 상태와 전송 단계만 분류하고, URL, token, key, access code, room UUID, response body 원문을 오류에 포함하지 않는다.
- `RoomApplicationService`의 DB 저장 보존과 delivery `sent`/`failed`/`skipped` 의미는 유지한다. 저장 성공을 Realtime 성공으로 오인하지 않는 기존 결과 객체를 훼손하지 않는다.
- public channel, client insert 정책, schema 변경, Replay recovery, UI 개편, #137 수정은 추가하지 않는다.

### TDD 시나리오

| 시나리오 | Binary pass condition | 실제 표면 | 테스트 |
|---|---|---|---|
| Happy path | 기존 session 또는 anonymous session으로 token을 설정하고 private `room:{realtimeKey}`에서 3개 event를 수신한다. | mock Supabase client lifecycle | `tests/domain/room/room-realtime-lifecycle.test.ts` |
| Edge failure | auth, `setAuth`, subscribe, HTTP Broadcast 실패가 서로 다른 비민감 code로 관측된다. | mock client, mock fetch | `tests/domain/room/room-realtime-lifecycle.test.ts`, `tests/integration/supabase/realtime-publish.test.ts` |
| Adjacent regression | Broadcast 실패 후에도 DB 저장 결과와 revision은 보존되고 delivery만 failed로 반환된다. | application service unit surface | `tests/domain/room/room-realtime-mutations.test.ts` 또는 기존 동등 테스트 |

### 검증

```powershell
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-application-service.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts tests/ui/room-access-ui.test.ts
node_modules/.bin/biome.CMD check src/app/r/[roomCode]/_live/room-realtime-port.ts src/app/r/[roomCode]/_live/supabase-room-realtime.ts src/server/data/realtime-publisher.ts src/server/room-application-service.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-application-service.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts tests/ui/room-access-ui.test.ts
node_modules/.bin/tsc.CMD --noEmit
git diff --check
```

### 커밋

```text
Task #136 Stage 2: Realtime 실패 진단 보완
```

## Stage 3 — 로컬 private Realtime 통합 검증

### 산출물

신규 또는 수정:

- `mydocs/working/task_136_stage3.md`
- 필요 시 `scripts/verify-local-supabase.mjs`
- 필요 시 `tests/integration/supabase/realtime-publish.test.ts`

### 변경 내용

- 로컬 Supabase에서 anonymous Auth, private channel, direct Broadcast HTTP route, `room:provisional`·`room:authoritative`·`room:rejected` 수신을 확인한다.
- 상세 점수와 `세트 점수만` 모드 각각에서 편집 화면과 이미 열린 조회 화면이 새로고침 없이 수렴하는지 확인한다.
- 검증 서버, 브라우저, Compose project, port `10136` 잔류 여부를 단계 종료 전에 정리하고 기록한다.

### 검증

```powershell
pnpm supabase:up -- -p ttscore-supabase-136
pnpm supabase:verify -- -p ttscore-supabase-136
pnpm dev -p 10136
pnpm build
pnpm start -p 10136
pnpm supabase:down -- -p ttscore-supabase-136
git diff --check
```

`pnpm dev`와 `pnpm start`는 같은 port `10136`만 사용한다. 동일 port가 점유 중이면 다른 port로 바꾸지 않고 중단 사유를 보고서에 기록한다.

### 커밋

```text
Task #136 Stage 3: 로컬 private Realtime 검증
```

## Stage 4 — 운영 설정 절차 정합화와 baseline 기록

### 산출물

신규 또는 수정:

- `docs/deployment.md`
- `docs/architecture.md` — Realtime 계약이 실제로 바뀐 경우에만 수정
- `mydocs/working/task_136_stage4.md`

### 변경 내용

- 운영 Realtime 사전 조건과 smoke 절차를 문서에 정리하고, 현재 운영 배포본의 baseline 증상을 기록한다.
- 운영 두 브라우저에서 상세 점수 smoke를 실행해 기존 실패 증상과 새로고침 후 영속 상태 일치를 확인한다.
- `docs/deployment.md`에는 Anonymous Sign-ins, private channel, server-only Secret Key, 배포 후 두 세션 Realtime smoke를 반복 가능한 사전 조건과 검증 절차로 정리한다.
- 운영 SQL 직접 수정, migration repair, public channel 활성화, secret 값 출력은 하지 않는다.
- 최종 보고서는 Stage 5 운영 정합화와 재검증 뒤 갱신한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

운영 smoke는 비밀값과 사용자 데이터를 출력하지 않는 별도 검증 로그로 단계 보고서와 최종 보고서에 요약한다.

### 커밋

```text
Task #136 Stage 4 + 최종 보고서: 운영 Realtime 정합화와 검증
```

## Stage 5 — 운영 Anonymous Sign-ins 정합화와 재검증

### 산출물

신규 또는 수정:

- `supabase/config.toml`
- `mydocs/working/task_136_stage5.md`
- `mydocs/report/task_136_report.md`

### 변경 내용

- PATH `supabase` CLI로 운영 프로젝트의 Anonymous Sign-ins 비활성을 확인하고, 승인된 최소 설정만 `enable_anonymous_sign_ins = true`로 정합화한다.
- `supabase config push`가 운영 Auth의 다른 설정을 local 기본값으로 덮지 않도록 기존 remote 차이를 보존하는 config 값을 함께 명시한다.
- 운영 두 브라우저에서 상세 점수와 `세트 점수만` 저장, 즉시 반영, 새로고침 후 영속 상태 일치를 확인한다.
- secret 값, 사용자 JWT, 운영 project ref, 실제 room UUID, 전체 URL query와 response body 원문은 보고서에 남기지 않는다.

### 검증

```powershell
supabase config push --project-ref <운영 project ref>
node 또는 Browser 기반 운영 smoke
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

운영 smoke는 합성 방 이름과 비민감 상태만 단계 보고서와 최종 보고서에 요약한다.

### 커밋

```text
Task #136 Stage 5 + 최종 보고서: 운영 Anonymous Sign-ins 정합화
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- production code 변경은 RED→GREEN 순서로만 수행한다.
- LSP 진단은 변경한 소스 파일마다 실행한다.
- 브라우저나 서버를 실행한 검증은 종료와 port 해제를 기록한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- `.omo/run-continuation`처럼 에이전트가 만든 미추적 실행 산출물은 제품 변경으로 stage하지 않는다.

## 커밋

- 구현계획서는 별도 커밋 `Task #136: 구현 계획서 작성`으로 기록한다.
- 단계 커밋은 해당 Stage 소스·문서와 `mydocs/working/task_136_stage{N}.md`를 함께 묶는다.
- 최종 커밋은 마지막 Stage 산출물과 `mydocs/report/task_136_report.md`를 함께 묶는다.
- PR branch push와 PR 생성은 이번 지시 범위의 마지막에서 수행하지 않고 중단한다.

## 단계 의존성

- Stage 2의 구현 범위는 Stage 1 진단으로 확정한다.
- Stage 3은 Stage 2의 테스트와 코드 변경이 통과한 뒤 실행한다.
- Stage 4 운영 절차 문서와 baseline 기록은 Stage 1의 원인과 Stage 3의 로컬 성공 근거가 있어야 진행한다.
- Stage 5 운영 정합화는 Stage 4 baseline 실패와 작업지시자의 추가 진행 지시가 있어야 진행한다.
- 최종 보고서는 Stage 1~5 검증 결과가 모두 기록된 뒤 작성한다.

## 위험과 대응

- **운영 설정 변경**: 변경 전 상태와 복구 경계를 기록하고 승인된 최소 설정만 바꾼다.
- **원인 혼동**: 수신 인증, 구독, 서버 발행, DB 저장을 별도 결과로 기록한다.
- **비밀값 노출**: 오류와 문서에는 단계명, 상태 code, HTTP status만 남기고 원문 URL·body·token·key는 남기지 않는다.
- **운영 데이터 잔류**: 검증용 합성 방은 식별 가능한 이름을 쓰고, 앱에서 지원되는 정리 경로가 없으면 잔류 영향을 보고한다.
- **범위 혼합**: #137 큰 점수 렌더링 결함은 Realtime 수용 기준에서 제외한다.

## 승인 기록

- 수행계획서 `task_136.md`는 이전 커밋 `31b8529f`로 작성됐다.
- 작업지시자의 현재 지시 `ulw pr 직전까지`에 따라 구현계획서 작성부터 PR 생성 직전까지 연속 진행한다.
