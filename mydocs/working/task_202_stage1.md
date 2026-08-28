# 단계 보고서 — Task #202 Stage 1

GitHub Issue: [#202](https://github.com/kdm1jkm/ttscore/issues/202)
구현계획서: [`task_202_impl.md`](../plans/task_202_impl.md)
Stage: 1

## 단계 목적

Room과 Event·Competition Supabase Realtime HTTP Broadcast publisher의 현재 외부 계약을 구조 변경 전에 행동 테스트로 고정한다.

성공 요청의 encoded private endpoint, method, 인증·content headers, JSON body, publisher별 typed HTTP 오류, Room timeout/abort/timer cleanup과 Event·Competition의 timeout 미적용을 독립 expected 값으로 검증하고, 각 assertion이 실제 회귀를 잡는지 production seam mutation으로 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/server/data/realtime/room-publisher.test.ts` | 기존 timeout 테스트에 정확한 request contract와 typed HTTP 오류 characterization을 추가하고, 프로젝트의 Node 20 type surface가 지원하는 typed `register` hook으로 test-only `server-only` 해석을 유지했다. |
| `tests/server/data/realtime/event-competition-publisher.test.ts` | Event·Competition 성공 request, typed HTTP 오류와 의도적인 `signal === undefined` 계약을 고정하는 신규 테스트를 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 source, public API와 runtime 동작은 변경하지 않았다. 여섯 mutation은 테스트 감도를 증명하기 위한 일시 변경으로 각각 RED 확인 직후 복구했으며, 최종 `git diff --exit-code`로 두 production publisher가 Stage 시작 시점 `HEAD`와 byte-identical임을 확인했다.

기존 Room timeout 및 timer cleanup 테스트의 assertion은 변경하지 않았다. test-only module hook은 Node 24 runtime 전용 `registerHooks`가 프로젝트의 `@types/node` 20에 없어 LSP 오류를 만들던 상태를, 같은 `server-only` 해석 동작을 제공하는 typed `register` API로 교체했다.

## 검증 결과

### 프레임워크·언어 사전 확인

- `pnpm install --frozen-lockfile`: OK
  - lockfile 변경 없이 Next.js 16.2.10과 locked dependencies 설치
- TypeScript programming reference 확인: OK
- 설치된 Next.js 16.2.10 가이드 확인: OK
  - Server and Client Components
  - Data Security
  - Environment Variables
  - Testing
- 확인한 계약:
  - secret/API 로직은 `server-only` 경계에 둔다.
  - non-`NEXT_PUBLIC_` secret은 client module graph로 노출하지 않는다.
  - unit/integration 검증과 실제 surface 검증을 함께 사용한다.

### Characterization GREEN

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts
```

결과:

- OK — tests 6, suites 2, pass 6, fail 0
- Room:
  - exact encoded private endpoint, POST, Authorization/apikey/Content-Type, JSON body
  - typed HTTP status error
  - timeout abort와 typed timeout error
  - success/timeout timer cleanup
- Event·Competition:
  - exact encoded private endpoint, POST, 동일 headers와 JSON body
  - typed HTTP status error
  - `RequestInit.signal === undefined`

### Mutation RED

각 mutation은 단독 적용하고 대응 test만 실행한 뒤 즉시 복구했다.

| Mutation | RED 결과 |
|---|---|
| Room `private=true` 제거 | exact URL assertion이 query 누락 차이로 실패 |
| Event name을 `event-competition:wrong`으로 변경 | exact encoded event segment assertion 실패 |
| Event `apikey` 제거 | deep headers assertion이 `apikey` 누락으로 실패 |
| Room non-OK throw 제거 | `Missing expected rejection` |
| Event non-OK throw 제거 | `Missing expected rejection` |
| Room typed timeout 변환 우회 | raw `AbortError`를 받아 timeout error predicate 실패 |

모든 RED는 syntax/import 오류가 아니라 계획서에 명시한 contract assertion에서 발생했다.

### Mutation 복구 GREEN과 정적 검증

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts
pnpm exec biome check tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts
pnpm exec tsc --noEmit
git diff --exit-code -- src/server/data/realtime/room-publisher.ts src/server/data/realtime/event-competition-publisher.ts
git diff --check
```

결과:

- focused tests: OK — tests 6, pass 6, fail 0
- Biome: OK — checked 2 files, no fixes
- TypeScript compiler: OK — exit 0
- production publisher diff: OK — 빈 출력, mutation 완전 복구
- diff check: OK — 빈 출력

### LSP

- 승인 후 `npm install -g typescript-language-server typescript`: OK
- `typescript-language-server --version`: `6.0.0`
- `tests/server/data/realtime/room-publisher.test.ts`: No diagnostics found
- `tests/server/data/realtime/event-competition-publisher.test.ts`: No diagnostics found

LSP 최초 실행은 `registerHooks`와 implicit `any` diagnostics 4건을 각 파일에서 발견했다. 이를 suppression이나 type assertion 없이 typed `register` hook으로 수정한 뒤 위 GREEN 및 diagnostics 0을 다시 확인했다.

## 잔여 위험

- Stage 1은 계약을 고정했을 뿐 중복 요청 메커니즘을 아직 추출하지 않았다.
- 구조 extraction 뒤 공용 helper에 signal이 항상 추가되거나 publisher별 error mapping이 합쳐질 위험은 Stage 2에서 현재 parity test와 구조 RED로 방어한다.
- Event·Competition에 timeout을 새로 추가하지 않는 수용 기준은 성공 request의 `signal === undefined` assertion으로 고정했다.

## 다음 단계 영향

- Stage 2는 `tests/integration/supabase/realtime-publish.test.ts`에 공용 server-only 요청 경계 RED를 먼저 추가한다.
- RED 확인 뒤 `src/server/data/realtime/supabase-broadcast-request.ts`를 생성하고 두 publisher가 사용하게 한다.
- Stage 1의 여섯 test는 extraction 전후 request/error/timeout 동등성의 GREEN gate다.
- 기존 `.omo/`는 계속 미추적 상태로 보존하며 stage하거나 수정하지 않는다.

## 승인 요청

- Stage 1의 characterization tests, mutation RED 6건, test hook type correction과 검증 결과를 승인하면 Stage 2 공용 Broadcast 요청 헬퍼 추출로 진행한다.
