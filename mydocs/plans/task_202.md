# 수행계획서 — Supabase Realtime Broadcast publisher 요청 로직 공용화

GitHub Issue: [#202](https://github.com/kdm1jkm/ttscore/issues/202)

## 목적

Room과 Event·Competition의 Supabase Realtime HTTP Broadcast publisher에 중복된 endpoint 생성, 인증 헤더 구성, JSON body 직렬화와 `fetch` 호출을 가장 작은 공용 server-only 요청 헬퍼로 추출한다.

각 publisher의 공개 factory, event parser, topic/event name, typed error, Room request timeout과 Event·Competition의 현재 timeout 미적용 계약은 그대로 유지한다. 구조 변경 전후의 URL, 헤더, 본문, 오류와 abort 동작을 동일한 행동 테스트로 검증해 사용자 기능과 외부 Supabase 계약이 바뀌지 않음을 증명한다.

## 배경

Task #198은 Event·Competition publication owner와 event/payload 계약을 애플리케이션 publisher로 확정했고, Task #200은 Room publisher에 bounded HTTP deadline과 typed timeout 오류를 도입했다. 현재 두 publisher는 확정된 domain 계약은 서로 다르지만 Supabase Broadcast HTTP 요청 조립을 각각 구현한다.

이 중복은 인증 헤더나 endpoint encoding을 한쪽에서만 수정할 위험을 만든다. 반면 client subscription/retry lifecycle, domain event schema와 publisher별 오류 정책까지 합치면 기존의 의도적인 차이를 숨기는 과도한 추상화가 된다. 따라서 공통화 범위는 HTTP 요청 조립과 전송으로 제한하고 domain 및 policy 판단은 기존 publisher에 남긴다.

## 범위

### 포함

- Room 및 Event·Competition publisher의 기존 성공·non-OK·timeout 행동 characterization
- topic/event URL encoding, `private=true`, `Authorization`, `apikey`, `Content-Type`, JSON body parity 테스트
- Supabase Broadcast HTTP 요청 조립과 전송을 담당하는 공용 server-only 헬퍼
- 각 publisher의 parser, topic/event name, typed error와 timeout 정책 유지
- 공용 경계와 publisher별 책임을 고정하는 integration/architecture contract 테스트
- 변경 파일 LSP diagnostics, lint, coverage, production build와 실제 HTTP/module surface 검증
- 단계 보고서와 최종 결과보고서

### 제외

- Room 및 Event·Competition의 topic/event name 또는 payload schema 변경
- publisher 공개 factory, typed error 또는 option 계약 변경
- Event·Competition publisher에 새 timeout 정책 추가
- client subscription, retry, polling 또는 reconnect lifecycle 통합
- DB schema, migration, RLS, auth, Supabase 설정 변경
- 범용 event bus, outbox, repository, CQRS 또는 재사용 프레임워크 도입
- snapshot, UI, 경기 규칙과 관련 없는 domain 리팩터링
- 공식 제품·API·아키텍처 문서 변경

## 설계 방향

- 신규 `src/server/data/realtime/supabase-broadcast-request.ts`는 `server-only` 경계를 가지며 endpoint, 인증 헤더, JSON body와 `fetch` 호출만 소유한다.
- 공용 헬퍼는 응답을 반환하고 publisher-specific 오류로 변환하지 않는다. Room과 Event·Competition 모듈이 기존 typed error와 status 메시지를 계속 소유한다.
- Room의 `AbortController`, injected timer, 5초 기본 deadline과 timeout 오류 변환은 `room-publisher.ts`에 남긴다. 공용 헬퍼는 선택적으로 전달된 `AbortSignal`만 요청에 연결한다.
- Event·Competition publisher에는 현재 없는 timeout, timer option 또는 abort 오류를 추가하지 않는다.
- event parser, topic 계산과 event name 선택은 각 publisher가 계속 수행한다. 공용 헬퍼는 이미 검증된 payload와 계산된 topic/event name만 받는다.
- `requiredEnvironment`의 공용화는 요청 헬퍼 추출에 필수인 경우에만 포함한다. 한 번만 호출되는 별도 추상화가 되거나 publisher 오류 경계를 흐리면 각 모듈에 유지한다.
- 신규 parity assertion은 변경 전 코드에서 먼저 통과하는 characterization으로 PIN한다. 각 assertion이 실제 회귀를 잡는지는 endpoint/header/body/error/timeout seam을 임시로 하나씩 깨뜨려 RED를 캡처한 뒤 즉시 복구하는 mutation proof로 확인한다.
- `tests/integration/supabase/realtime-publish.test.ts`는 URL·secret 문자열이 각 publisher 파일에 중복돼야 한다는 현재 구조 assertion 대신 공용 server-only 경계와 두 publisher의 호출 관계를 검증한다.
- Next.js task 검증 포트는 Issue #202에서 계산한 `10202`를 사용한다.

## 문서 위치 판단

공식 제품·사용자·기여자·외부 통합·API·아키텍처 문서는 수정하지 않는다. 이 작업은 이미 확정된 Supabase 외부 계약을 보존하는 내부 구조 변경이며, Issue별 계획·단계 결과·최종 결과만 `mydocs/` 작업 산출물로 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_202.md` | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 수행 범위와 승인 근거를 Issue 단위로 보존한다. |
| `mydocs/plans/task_202_impl.md` | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 승인된 범위의 RED→GREEN 순서와 단계별 명령을 구체화한다. |
| `mydocs/working/task_202_stage{N}.md` | 단계 보고서 | 내부 작업자·에이전트 | `mydocs/working/` | `docs/` | 단계별 테스트 증거, 변경과 승인 경계를 보존한다. |
| `mydocs/report/task_202_report.md` | 최종 결과보고서 | 내부 작업자·에이전트 | `mydocs/report/` | `docs/` | 최종 검증, 수동 QA와 남은 위험을 장기 보관한다. |

## 예상 변경 파일

신규:

- `src/server/data/realtime/supabase-broadcast-request.ts`
- `tests/server/data/realtime/event-competition-publisher.test.ts`
- `mydocs/plans/task_202.md`
- `mydocs/plans/task_202_impl.md`
- `mydocs/working/task_202_stage{N}.md`
- `mydocs/report/task_202_report.md`

수정:

- `src/server/data/realtime/room-publisher.ts`
- `src/server/data/realtime/event-competition-publisher.ts`
- `tests/server/data/realtime/room-publisher.test.ts`
- `tests/integration/supabase/realtime-publish.test.ts`

이번 task 산출물:

- `mydocs/plans/task_202.md`
- `mydocs/plans/task_202_impl.md`
- `mydocs/working/task_202_stage{N}.md`
- `mydocs/report/task_202_report.md`

## 잠정 단계

- **Stage 1 — Publisher 외부 계약 PIN과 mutation RED**
  - Room 및 Event·Competition 성공 요청의 URL, 헤더와 body, non-OK 오류, Room timeout/abort와 timer cleanup을 characterization test로 고정한다.
  - endpoint, header, body, status mapping과 timeout mapping을 각각 임시 mutation해 새 assertion의 RED를 확인하고 원상 복구한다.
  - focused publisher 테스트와 변경 테스트 파일 diagnostics를 통과한다.
- **Stage 2 — 공용 Broadcast 요청 헬퍼 추출**
  - HTTP 요청 조립과 전송만 공용 server-only 헬퍼로 추출한다.
  - 두 publisher는 parser, topic/event 선택, 오류와 timeout policy를 계속 소유한다.
  - Stage 1 parity 테스트, integration architecture contract와 변경 파일 diagnostics를 GREEN으로 만든다.
- **Stage 3 — 통합 검증과 실제 surface 확인**
  - 전체 lint·coverage·build와 production server health surface를 검증한다.
  - 실제 모듈 driver로 두 publisher를 호출해 캡처된 URL, 헤더, body와 Room abort 결과를 확인한다.
  - 모든 server, port와 임시 QA 산출물을 정리하고 최종 결과보고서를 작성한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts`
  - endpoint/header/body/status/timeout assertion별 임시 mutation RED와 복구 GREEN 원문 기록
  - `lsp_diagnostics`로 변경 테스트 파일 error 0 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts`
  - `node --env-file-if-exists=.env --test tests/integration/supabase/realtime-publish.test.ts`
  - `lsp_diagnostics`로 변경 TypeScript 파일 error 0 확인
  - `pnpm lint`
- Stage 3
  - `pnpm lint`
  - `pnpm test:coverage`
  - `pnpm test:coverage:core`
  - `pnpm build`
  - `pnpm start -p 10202`
  - `curl -i http://127.0.0.1:10202/health`
    - PASS: status line이 `HTTP/1.1 200`이고 body가 `{"status":"ok"}`다.
  - Node module driver가 두 publisher를 injected `fetchImpl`로 실제 호출한다.
    - PASS: room/event 각각 기대한 encoded endpoint, 세 인증·content header와 JSON body를 출력하고, Room timeout 입력은 `SupabaseRealtimeBroadcastError(code="timeout")`로 종료된다.
  - production server PID 종료 후 `kill -0` 실패와 `10202` 포트 미점유 확인
  - `git diff --check`

### 통합 검증

- 공용 helper 한 곳이 Supabase Broadcast endpoint, 인증 헤더, JSON body와 `fetch` 요청을 구성한다.
- Room과 Event·Competition의 topic/event name, payload, 공개 factory와 typed error 계약이 유지된다.
- Room의 timeout/abort/timer cleanup이 유지되고 Event·Competition에는 새 timeout policy가 생기지 않는다.
- 새 parity assertion이 대응 mutation에서 RED가 되고 원상 복구와 공용 helper 추출 후 GREEN이 된다.
- targeted publisher/integration 테스트, lint, coverage와 production build가 통과한다.
- 포트 `10202` production app의 `/health` HTTP 응답과 실제 publisher module driver가 PASS한다.
- QA server, PID, port와 임시 artifact가 모두 정리된다.
- `git status --short`가 PR 준비 전 `.omo/` 외 불필요한 미커밋 변경 없이 정리된다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **publisher별 오류 의미론 손실**: 공용 헬퍼는 오류 class를 알지 않고 `Response` 또는 원래 fetch rejection을 반환한다. status와 timeout 변환은 기존 publisher에 유지한다.
- **Event·Competition timeout 정책의 암묵적 변경**: 공용 헬퍼가 자체 timer를 만들지 않으며 signal은 호출자가 제공할 때만 전달한다.
- **endpoint encoding 회귀**: 서로 다른 room UUID와 event/competition resource topic을 사용해 topic과 event segment encoding, `private=true`를 독립 assertion과 mutation으로 검증한다.
- **인증 정보 노출**: 오류와 검증 출력에는 secret 원문을 남기지 않는다. 테스트는 고정 fixture만 사용하고 response body를 진단에 포함하지 않는다.
- **구조 assertion의 잘못된 결합**: integration test는 파일별 문자열 중복을 요구하지 않고 공용 server-only 경계, 두 adapter의 사용과 domain parser 보존을 확인한다.
- **과도한 추상화**: helper는 한 번의 HTTP Broadcast 요청만 표현하며 retry, lifecycle, domain event, repository 또는 범용 transport interface를 추가하지 않는다.
- **기존 `.omo/` 훼손**: task branch 전환과 모든 commit에서 `.omo/`를 stage하거나 수정하지 않는다.

## 승인 요청 사항

- 공용화 범위를 endpoint, 인증 헤더, JSON body와 `fetch` 호출로 제한하는 방향
- publisher별 parser, topic/event name, typed error와 timeout policy를 기존 모듈에 유지하는 방향
- Event·Competition에는 새 timeout을 추가하지 않는 호환성 판단
- 공식 제품·API·아키텍처 문서를 수정하지 않는 문서 위치 판단
- 3개 잠정 단계와 Stage 1 mutation proof → Stage 2 최소 추출 → Stage 3 통합·실제 surface 검증 순서

승인되면 `task_202_impl.md`에서 assertion별 mutation, 정확한 변경 순서, 단계 검증과 커밋 메시지를 구체화한다.
