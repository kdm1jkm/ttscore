# Task #34 Stage 3 완료 보고서 — 키패드 Variation과 빈 점수 표시 적용

GitHub Issue: [#34](https://github.com/kdm1jkm/ttscore/issues/34)
구현계획서: [task_34_impl.md](../plans/task_34_impl.md)
Stage: 3

## 단계 목적

Stage 2의 무상태 숫자 키패드 Core를 세 개의 화면별 Variation에 연결하고, 상세 점수 드래프트가 빈 값·입력한 `0`·명시적 삭제를 구분한 채 표시와 저장 요청까지 전달되게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/lib/score-keypad.ts` | 기존 필수 숫자 편집 도우미와 분리된 선택적 점수 문자열 도우미를 추가했다. 빈 문자열은 `undefined`, `"0"`은 숫자 `0`으로 해석한다. |
| `src/app/r/[roomCode]/number-keypad-field.tsx` | 참가자 수준·설정 숫자 입력 Variation을 `NumberKeypadDialog`로 전환하고 기존 최소/최대 및 다음 숫자 교체 정책을 유지했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 상세 점수 Variation을 공통 다이얼로그로 전환했다. 빈 점수는 화면과 편집값에서 빈 상태로 유지하고 적용 시 선택적 값으로 전달한다. |
| `src/app/r/[roomCode]/room-match-set-editor.tsx` | 확정 세트 수정 모달 안의 키패드를 `NumberKeypadCore`로 교체하고 기존 필수 숫자·저장 정책을 유지했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts` | 화면 좌우 점수 변환이 선택적 드래프트 점수를 보존하고 삭제 요청의 `null`을 전달하도록 조정했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts`, `use-match-input-sets.ts`, `match-input-draft.ts`, `match-input-validation.ts` | 상세 입력 상태, 세트 카드, 유효성 안내가 Stage 1의 선택적 드래프트 타입을 직접 사용하도록 바꿨다. 미입력 세트와 부분 입력은 더 이상 `0:0`으로 투영하지 않는다. |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 빈 상세 점수 적용을 서버 계약의 명시적 삭제 값 `null`로 변환하고, clear 이벤트는 빈 세트 상태로 복원한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`, `page.tsx`, `match-read-only-screen.tsx` | 상세 입력 화면은 저장된 드래프트만 표시하고, 읽기 전용 화면은 확정 세트만 사용하도록 타입 경계를 정리했다. |
| `src/app/r/[roomCode]/score-keypad-grid.tsx` | 모든 사용처 전환 후 기존 라우트 전용 격자 구현을 제거했다. |
| `tests/score-keypad.test.ts`, `tests/match-input-sets-model.test.ts`, `tests/match-input-draft.test.ts` | 빈 값·명시적 `0`·부분 입력·삭제 요청·빈 세트 카드 표시를 단위 테스트로 고정했다. |
| `mydocs/working/task_34_stage3.md` | Stage 3 변경·검증·잔여 위험을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 공통 Core에는 값 상태, 범위 제한, 저장 호출을 추가하지 않았다. 참가자 수준 Variation은 기존 `0` 기본값과 범위 제한을 유지하고, 세트 수정 Variation은 확정 결과의 필수 숫자 정책을 유지한다. 상세 점수 Variation만 선택적 드래프트를 다루며, 빈 값은 서버 액션에 `null` 삭제 요청으로 명시적으로 전달한다. 기존 서버의 방 코드·경기 ID 검증, 숫자 정규화, 변경 빈도 제한은 수정하지 않았다.

프런트엔드 표현은 TTScore의 모노스페이스 점수판, 고대비 포커스 링, 큰 터치 영역을 유지했다. 빈 상세 점수에는 `0`이나 장식 문자를 넣지 않아 실제 입력 `0`과 시각적으로 구분된다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/score-keypad.test.ts tests/match-input-sets-model.test.ts tests/match-input-draft.test.ts tests/match-score-sync-model.test.ts tests/room-match-input.test.ts tests/match-set-editing.test.ts
pnpm lint
rg -n "ScoreKeypadGrid|NumberKeypadModal|function ScoreKeypad|function MatchSetKeypad" src
git diff --check
```

결과:

- OK — 지정 단위 테스트 22건이 모두 통과했다. `.env` 파일은 없었지만 해당 테스트는 환경 변수 없이 정상 실행됐다.
- OK — `pnpm lint`가 194개 파일을 경고 없이 통과했다.
- OK — 이전 라우트 전용 키패드 식별자 검색은 결과 없이 종료했다(exit 1 기대값).
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 브라우저·모바일 수동 점검과 Next.js 프로덕션 빌드는 Stage 4 통합 회귀 검증에서 실행한다.
- 핸디캡은 첫 점수 변경 시 기존 서버 시드 정책으로 적용된다. 빈 상세 입력 화면은 저장된 드래프트가 없으면 빈 상태를 그대로 표시한다.

## 다음 단계 영향

- Stage 4에서 전체 테스트, 린트, 프로덕션 빌드와 가능한 범위의 브라우저 수동 시나리오를 실행해 입력·삭제·새로고침·재접속 회귀를 확인한다.
- Stage 4 승인 전에는 최종 보고서와 PR 게시 절차를 진행하지 않는다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4의 통합 회귀 검증으로 진행한다.
