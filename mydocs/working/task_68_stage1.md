# Task #68 Stage 1 완료 보고서 — 표시값 분리와 기본 0 복원

GitHub Issue: [#68](https://github.com/kdm1jkm/ttscore/issues/68)
구현계획서: [`task_68_impl.md`](../plans/task_68_impl.md)
Stage: 1

## 단계 목적

세부 점수 입력 화면의 미입력 점수를 `0`으로 표시하되, 직접 수정 모달과 저장 경계에는 원래의 선택적 점수를 유지한다. 화면의 시각적 점수와 접근성 이름이 같은 표시값을 사용하도록 하고, 미입력·명시적 `0`·양수의 변환을 자동 테스트로 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts` | 선택적 점수를 화면용 숫자로 변환하는 `scoreControlDisplayValue`를 추가했다. `undefined`만 `0`으로 투영하고 기존 숫자는 보존한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 점수 버튼의 시각 표시와 `aria-label`에 동일한 화면용 점수를 사용한다. 모달 초기화는 기존 원본 `score`를 계속 사용한다. |
| `tests/match-input-draft.test.ts` | 미입력, 명시적 `0`, 양수의 화면 표시값을 검증하는 회귀 테스트를 추가했다. |
| `mydocs/working/task_68_stage1.md` | Stage 1 구현·검증 결과와 다음 단계 영향을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. `DraftSetScore`의 `undefined`와 명시적 `0` 구분, 모달의 빈 초기값, 입력 콜백, 서버 저장과 Realtime 계약은 변경하지 않았다. 렌더링 경계에서만 미입력을 `0`으로 투영하며, 화면 표시만으로 상태나 저장 요청이 생성되지 않는다.

Next.js 16.2.10 로컬 가이드 `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`와 `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-client.md`를 확인했다. 기존 상위 Client Component 경계 아래에서 직렬화 가능한 숫자 prop과 로컬 상태를 유지했으며 새 클라이언트 경계는 추가하지 않았다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/score-keypad.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 대상 테스트 9건이 모두 통과했다. 미입력 표시 `0`, 명시적 `0`, 양수, 기존 선택적 키패드 문자열 계약을 확인했다.
- OK — `pnpm lint`가 202개 파일을 확인하고 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — `.env` 파일은 없었지만 대상 단위 테스트는 환경 변수 없이 정상 실행됐다.

## 잔여 위험

- 화면 표시 변환은 검증됐지만 증감, 명시적 삭제, 저장과 Realtime 갱신 경계의 전체 관련 테스트는 Stage 2에서 확인해야 한다.
- 실제 브라우저에서 시각 표시와 모달 초기값을 확인하는 작업은 Stage 3 범위다.

## 다음 단계 영향

- Stage 2는 Stage 1의 표시 변환을 변경하지 않고, 미입력 점수의 증감 기준과 직접 입력·삭제·저장·Realtime 계약을 기존 테스트로 검증한다.
- 저장·동기화 계약이 이미 수용 기준을 충족하면 불필요한 소스 수정을 하지 않고 검증 결과만 보고한다.

## 승인 요청

- 작업지시자가 Stage 2까지 사전 승인했으므로 Stage 1 산출물과 검증 결과를 이 보고서로 확정하고 Stage 2의 입력·저장 경계 회귀 검증으로 진행한다.
