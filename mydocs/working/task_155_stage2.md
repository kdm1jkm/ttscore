# 단계 보고서 — Task #155 Stage 2

GitHub Issue: [#155](https://github.com/kdm1jkm/ttscore/issues/155)
구현계획서: [`task_155_impl.md`](../plans/task_155_impl.md)
Stage: 2

## 단계 목적

Stage 2는 Stage 1에서 확정한 외부 LLM paste fixture가 서버 경계에서 저장·실행까지 이어지는지 검증하는 단계다. 사용자가 textarea에 붙여 넣은 JSON과 동등한 fixture를 `saveDslDraft`, `compileDsl`, `setCompetitionEntries`, `startCompetition` 경로에 통과시켜 parser, validation, save, apply/start 경계를 분리했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/competition-application-service.test.ts` | `llmPasteCompetitionDslJson`과 `llmPasteCompetitionEntries`가 참가자 저장 → DSL draft save → executable compile → startCompetition → leaf Room 생성까지 통과하는 targeted test를 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드는 변경하지 않았다. Stage 1 fixture를 재사용해 application service 테스트만 확장했다. 기존 runtime advancement 테스트는 유지하고, 새 테스트는 외부 LLM paste 경로의 save/apply/start 경계를 별도 계약으로 추가했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts tests/event-competition-form.test.ts
git diff --check
```

결과:

- OK — targeted `node --test` 통과.
  - 테스트 9개 통과, 실패 0개.
  - 새 Stage 2 테스트 `LLM paste DSL은 참가자 저장 이후 실행되어 준비된 leaf Room을 만든다` 통과.
  - 확인된 경계: entries 저장 revision 1→2, draft save 2→3, executable compile 3→4, startCompetition 4→5, ready leaf Room `group-a`, `group-b` 생성, parent `finals`는 child result 대기 상태 `pending`.
- OK — `git diff --check` 출력 없음.
- Browser smoke는 실행하지 않았다. Stage 2에서는 승인된 구현계획의 “동등 smoke”로 application service 경로를 검증했다. UI 브라우저 관찰은 Stage 4 최종 경계 정리에서 필요 여부를 다시 판단한다.

## 잔여 위험

- 실제 브라우저 textarea 입력 이벤트와 Server Action wiring은 아직 직접 조작하지 않았다. 현재 단계는 동일 JSON과 동일 service 경계의 동등 smoke다.
- parent `finals` 결과 취합은 child Room 완료 후 Stage 2 범위를 넘는 advancement 흐름이므로 기존 runtime advancement 테스트가 계속 방어한다.

## 다음 단계 영향

- Stage 3은 paste/save/start 경로와 독립적으로 Event/Competition Realtime delivery와 revision recovery를 OK/MISS로 분리한다.
- Stage 4는 Stage 1~3 targeted tests를 한 번에 재실행하고, browser smoke 필요성을 최종 보고에 반영한다.

## 승인 요청

- 작업지시자가 “최종보고서 작성까지 승인”했으므로 별도 승인 대기 없이 Stage 3으로 진행한다.
