# 단계 보고서 — Task #155 Stage 1

GitHub Issue: [#155](https://github.com/kdm1jkm/ttscore/issues/155)
구현계획서: [`task_155_impl.md`](../plans/task_155_impl.md)
Stage: 1

## 단계 목적

Stage 1은 외부 LLM JSON paste 검증 보강의 기준 입력과 현재 Event/Competition Realtime 경계를 고정하는 단계다. Competition DSL v1 공식 계약을 따르는 paste fixture를 만들고, 이 fixture가 draft parse와 executable compile 양쪽에서 통과하는지 확인했다. 또한 Event/Competition 화면의 no-refresh 경계를 Room Realtime과 분리해 Stage 3에서 OK/MISS를 판정할 기준을 만들었다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/fixtures/competition-llm-paste-flow.ts` | 외부 LLM 반환 JSON을 모사하는 Competition DSL v1 fixture와 Stage 2에서 사용할 참가자 fixture를 추가했다. |
| `tests/competition-dsl-ui.test.ts` | paste fixture가 draft validation과 executable compile을 모두 통과하고 child-first IR을 만든다는 계약을 추가했다. |
| `tests/competition-application-service.test.ts` | standalone Competition의 서버 경계 테스트를 template compile 중심에서 LLM paste fixture의 draft save → compile 검증으로 확장했다. |
| `tests/event-competition-realtime.test.ts` | Room Realtime subscription과 Event/Competition 화면의 별도 realtime 경계를 분리하는 현재 상태 테스트를 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드는 변경하지 않았다. 테스트와 fixture만 추가·수정했다. 기존 테스트의 수용 의미는 유지하고, Stage 2·3에서 사용할 parser/validation/save/realtime/revision 경계 판정용 입력과 관찰 지점을 보강했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts tests/event-competition-realtime.test.ts
git diff --check
```

결과:

- OK — `node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts tests/event-competition-realtime.test.ts`
  - 테스트 9개 통과, 실패 0개.
  - `competition DSL editor contract`: 3개 통과.
  - `competition-application-service`: 3개 통과.
  - `event and competition snapshot flow`: 3개 통과.
- OK — `git diff --check` 출력 없음.
- 참고 — 최초 실행 전 `node_modules`가 없어 `zod` package resolve가 실패했다. `corepack pnpm install`을 실행했고 lockfile 변경 없이 의존성 설치 후 동일 targeted test가 통과했다.

## 잔여 위험

- Event/Competition 전용 client Realtime은 Stage 1에서 구현하지 않았다. 현재 테스트는 Room Realtime과 별도 경계로 분리하는 기준이며, OK/MISS 판정과 필요 시 targeted fix는 Stage 3에서 수행한다.
- Browser smoke는 Stage 1 범위가 아니다. paste → save/apply/start UI 관찰은 Stage 2에서 `10155` 포트 기준으로 수행한다.

## 다음 단계 영향

- Stage 2는 `tests/fixtures/competition-llm-paste-flow.ts`의 `llmPasteCompetitionDslJson`과 `llmPasteCompetitionEntries`를 사용해 paste → 저장 → 실행 경로를 보강한다.
- Stage 3은 `tests/event-competition-realtime.test.ts`의 현재 경계 분리를 기준으로 Realtime delivery와 revision recovery를 OK/MISS로 판정한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
