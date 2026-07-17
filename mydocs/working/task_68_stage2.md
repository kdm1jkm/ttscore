# Task #68 Stage 2 완료 보고서 — 입력·저장 경계 회귀 검증

GitHub Issue: [#68](https://github.com/kdm1jkm/ttscore/issues/68)
구현계획서: [`task_68_impl.md`](../plans/task_68_impl.md)
Stage: 2

## 단계 목적

Stage 1의 화면용 기본 `0`이 직접 입력, 증감, 삭제, 저장 또는 Realtime 상태를 오염하지 않는지 검증한다. Task #34에서 도입한 미입력 `undefined`와 명시적 숫자 `0`의 구분, 마지막 값 삭제의 드래프트 clear, 저장·동기화 복원 계약을 관련 테스트 묶음으로 확인하고 실제 위반이 있을 때만 최소 보정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_68_stage2.md` | 입력·저장·Realtime 관련 40개 테스트와 lint 결과, 추가 소스 보정이 필요하지 않았다는 판단을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

검증 단계이며 제품 소스와 테스트 본문은 수정하지 않았다. Stage 1의 표시 변환은 렌더링 경계에만 있고, 기존 도메인·서버 액션·저장 문서·Realtime 계약이 수용 기준을 이미 충족함을 확인했다.

구체적으로 미입력 점수의 delta 변경은 기존 `(currentScore ?? 0) + delta` 흐름을 유지하고, 직접 입력의 빈 값은 `undefined`·삭제 요청은 `null`·명시적 `0`은 숫자 `0`으로 구분된다. 마지막 입력을 삭제하면 저장된 드래프트가 제거되며 draft·clear·final Realtime 상태도 기존 모델로 복원된다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/score-keypad.test.ts tests/match-score-sync-model.test.ts tests/room-match-input.test.ts tests/room-scoring.test.ts tests/room-match-draft-decision.test.ts tests/room-application-service.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 관련 테스트 40건이 모두 통과했다.
- OK — 미입력 표시 `0`, 선택적 키패드 빈 값, 명시적 `0`, 명시적 삭제, 마지막 값 clear, CAS 재시도와 Realtime draft·clear·final 복원을 확인했다.
- OK — `pnpm lint`가 202개 파일을 확인하고 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 검증 결과 수용 기준 위반이 없어 Stage 2에서 제품 소스나 테스트를 추가로 수정하지 않았다.
- 참고 — `.env` 파일은 없었지만 대상 단위·서비스 테스트는 환경 변수 없이 정상 실행됐다.

## 잔여 위험

- 실제 브라우저에서 최초 화면의 양쪽 `0`, 직접 수정 모달의 빈 값, 명시적 `0`, 증감과 새로고침·재접속을 확인하는 작업은 Stage 3에 남아 있다.
- 전체 테스트와 Next.js 프로덕션 빌드는 Stage 3 통합 검증에서 실행해야 한다.

## 다음 단계 영향

- Stage 3은 추가 기능 변경 없이 전체 테스트·lint·build를 실행하고, 로컬 환경이 준비되면 데스크톱·모바일 브라우저 시나리오를 확인한다.
- 브라우저 환경이 준비되지 않으면 자동 검증 결과와 수동 검증 미실행 사유를 구분해 기록한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 통합·브라우저 검증으로 진행한다.
