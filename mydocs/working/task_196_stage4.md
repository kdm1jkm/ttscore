# Task #196 Stage 4 완료보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)
구현계획서: [`task_196_impl.md`](../plans/task_196_impl.md)
Stage: 4

## 단계 목적

비-UI 대형 모듈에서 서로 다른 변경 이유를 분리하되, Room의 CAS transaction과 Realtime publish 순서, Competition 실행 transaction, 저장 문서 호환 계약은 기존 경계에 그대로 둔다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room/match-mutation.ts` | 상세 점수·승자 전용 결과·서버 초기화·탈락전 진출에 필요한 순수 문서 변환을 application service에서 분리했다. |
| `src/server/room/competition-room-record.ts` | Competition runtime이 생성하는 Room record 조립을 독립 함수로 분리했다. |
| `src/server/room/application-service.ts` | 저장, CAS 재시도와 provisional/authoritative publish orchestration을 유지하고 분리한 순수 변환을 호출한다. |
| `src/domain/competition/dsl/parser.ts` | JSON parse, 입력 budget, canonical JSON과 오류 변환을 소유한다. |
| `src/domain/competition/dsl/graph.ts` | template 수집·반복 확장·graph 검증·child-first IR 생성을 소유한다. |
| `src/domain/competition/dsl/semantic.ts` | 참가자 source, partition, parent/child 관계와 Room 의미 검증을 소유한다. |
| `src/domain/competition/dsl/compiler.ts` | parse → schema → semantic → IR 순서만 보이는 42줄 진입점으로 줄였다. |
| `src/domain/room/document-extensions.ts` | 알 수 없는 root·nested 확장 필드를 안전하게 복사하고 최신 문서에 병합하는 책임을 codec에서 분리했다. |
| 관련 source/test | 공개 함수의 실제 소유 모듈을 직접 import하도록 갱신했다. barrel이나 전달 전용 facade는 추가하지 않았다. |
| `mydocs/working/task_196_stage4.md` | 분해 판단과 검증 결과를 기록했다. |

## 경계 보존 판단

- Room application service는 여전히 document store와 publisher를 직접 조합하며 CAS 재시도와 저장 전후 이벤트 순서를 한곳에서 읽을 수 있다.
- Competition application service는 document/runtime transaction을 계속 소유한다. 이를 나누면 독립 로직보다 인자 전달 계층이 늘어나므로 이번 단계에서 분해하지 않았다.
- Room codec의 최신/legacy decode와 encode는 같은 schema 문맥을 공유하므로 한 파일에 유지하고, 독립적으로 검증 가능한 unknown extension 복사·merge만 추출했다.
- DSL 공개 동작은 `compileCompetitionDsl` 진입점을 보존하면서 내부 소비자는 parser 등 실제 소유 모듈을 직접 참조한다.

## 본문 변경 정도 / 본문 무손실 여부

기존 구현 본문을 책임 단위로 이동하고 import를 연결했다. 공개 입력·반환 shape, 사용자 오류 문구, canonical JSON, child-first IR, CAS 최대 재시도 횟수, 저장 성공 후 Broadcast 실패 의미를 변경하지 않았다. 새 의존성, interface, factory, barrel을 추가하지 않았다.

## 검증 결과

실행 명령:

```powershell
pnpm exec tsc --noEmit
node --env-file-if-exists=.env --test tests/domain/room/room-document.test.ts tests/domain/room/room-application-service.test.ts tests/domain/room/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/competition-dsl-compiler.test.ts tests/competition-dsl-semantic.test.ts tests/competition-application-service.test.ts tests/competition-advancement.test.ts
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts
pnpm lint
pnpm test
git diff --check
```

결과:

- OK — TypeScript `--noEmit` 검사가 통과했다.
- OK — Room codec/application/realtime 43개 targeted 테스트가 통과했다.
- OK — Competition DSL/application/advancement 19개 targeted 테스트가 통과했다.
- OK — 아키텍처 경계 5개 테스트가 통과했다.
- OK — 전체 543개 테스트와 90개 suite가 모두 통과했다.
- OK — Biome lint와 `git diff --check`가 통과했다.

## 잔여 위험

- `RoomApplicationService`는 1,120줄이지만 CAS와 Realtime orchestration을 유스케이스별로 한눈에 추적할 수 있는 경계다. 추가 분할은 transaction 흐름을 여러 전달 객체로 흩뜨릴 가능성이 더 커 보류했다.
- DSL graph와 semantic 모듈은 각각 300줄을 넘지만 graph topology와 의미 규칙이라는 단일 변경 이유로 응집되어 있다. 줄 수만을 이유로 더 쪼개지 않았다.
- 저장 schema와 RPC는 변경하지 않았으므로 Docker Supabase를 별도로 실행하지 않았다. 기존 Supabase source/integration 검사는 전체 test에 포함되어 통과했다.

## 다음 단계 영향

- Stage 5에서 source 소유권과 같은 구조로 테스트를 이동하고, 이동 전 기준인 543개 테스트·90개 suite와 수집 동등성을 비교한다.
- 테스트 수집을 안정화한 뒤 Stage 6 시각 비교에 사용할 route·viewport·theme 기준선을 기록한다.

## 승인 요청

- 작업지시자가 최종 결과보고서까지 연속 승인했으므로, Stage 4 커밋 후 구현계획서에 따라 Stage 5로 진행한다.
