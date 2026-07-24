# Task #162 Stage 2 보고서

GitHub Issue: [#162](https://github.com/kdm1jkm/ttscore/issues/162)
구현계획서: [`task_162_impl.md`](../plans/task_162_impl.md)
Stage: 2

## 단계 목적

Event own mutation 성공 path가 새 revision을 action state로 반환하고, `EventConsole` hidden `expectedRevision`이 local revision state를 사용하도록 구현했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/actions/event-form.ts` | `ResourceFormState`에 `revision?: number`를 추가했다. |
| `src/app/actions/events.ts` | `updateEventNameAction`, `reorderEventCompetitionAction` 성공 반환값에 `revision`을 포함했다. |
| `src/app/event-console.tsx` | `snapshot.revision`을 local `revision` state로 보관하고, prop/action state revision으로 hidden input과 표시 revision을 갱신한다. |
| `mydocs/working/task_162_stage2.md` | Stage 2 구현과 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 validation, rate-limit, failure message, redirect path는 유지했다. 서버 action은 raw record를 반환하지 않고 UI가 필요한 `revision` number만 action state에 추가했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts && git diff --check
```

결과:

- OK — `tests 4`, `pass 4`, `fail 0`.
- OK — `git diff --check` 공백 오류 출력 없음.
- 참고 — `.env not found. Continuing without it.` 출력은 `--env-file-if-exists=.env` 조건부 로드 결과이며 테스트 실패가 아니다.

## 잔여 위험

- Stage 2 검증은 기존 테스트만 실행했다. 새 revision 정책 자체를 실패 가능한 계약으로 고정하는 targeted test는 Stage 3에서 추가한다.

## 다음 단계 영향

- Stage 3에서 Event action revision 반환, EventConsole local revision state, CompetitionConsole existing pattern을 source-level targeted test로 고정한다.

## 승인 요청

- 작업지시자가 "최종보고서까지 승인"을 명시했으므로 Stage 3으로 진행한다.
