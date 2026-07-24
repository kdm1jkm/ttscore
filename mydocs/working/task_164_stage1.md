# 단계 보고서 — Task #164 Stage 1

GitHub Issue: [#164](https://github.com/kdm1jkm/ttscore/issues/164)
구현계획서: [`task_164_impl.md`](../plans/task_164_impl.md)
Stage: 1

## 단계 목적

stale revision conflict를 Event/Competition Server Action의 generic failure와 분리하는 상태 계약을 구현했다. 적용 대상은 Event name/order, Competition DSL draft/apply, Competition entries, Competition start다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/plans/task_164_impl.md` | `pnpm test -- <file>`가 현 package script에서 전체 test glob을 함께 실행하는 점을 반영해 targeted 검증 명령을 direct `node --test`로 정정했다. |
| `src/app/actions/revision-conflict-state.ts` | Event/Competition revision conflict error를 stale conflict로 판정하고 공통 메시지·state를 반환하는 helper를 추가했다. |
| `src/app/actions/event-form.ts` | `ResourceFormState`에 `conflict?: "stale-revision"` 계약을 추가했다. |
| `src/app/actions/competition-form.ts` | `CompetitionFormState`에 stale conflict 계약을 추가하고 `toIssueState`가 revision conflict, DSL issue, generic failure를 분리하게 했다. |
| `src/app/actions/events.ts` | `updateEventNameAction`, `reorderEventCompetitionAction`의 revision conflict catch를 generic failure와 분리했다. |
| `src/app/actions/competitions.ts` | DSL draft/apply 기존 경로와 entries/start catch가 stale conflict를 `toIssueState`로 분리하게 했다. |
| `tests/event-competition-form.test.ts` | stale revision error가 refreshable form state로 분류되는 targeted regression을 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 성공 메시지, rate limit 반환, invalid input 반환, DSL validation issue 반환은 유지했다. revision conflict에 한해 `conflict: "stale-revision"` flag와 전용 메시지를 반환하도록 catch 경계를 좁혔다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts
git diff --check
```

결과:

- OK — `event-competition-form.test.ts`: 3 tests, 1 suite, 3 pass, 0 fail.
- OK — `git diff --check`: 출력 없음.

참고:

- `pnpm test -- tests/event-competition-form.test.ts`는 package script의 `tests/**/*.test.ts` glob 때문에 전체 테스트를 함께 실행했고, `node_modules` 부재로 관련 없는 dependency import에서 실패했다. 구현계획서의 targeted command를 direct `node --test`로 정정했다.

## 잔여 위험

- UI는 아직 stale conflict state를 표시하지 않는다. Stage 2에서 refresh/retry 경계를 연결한다.

## 다음 단계 영향

- Stage 2는 `state.conflict === "stale-revision"` 계약만 보고 EventConsole/CompetitionConsole에 복구 UI를 표시한다.

## 승인 요청

- 작업지시자가 “최종보고서까지 작성”을 명시했으므로 Stage 2로 계속 진행했다.
