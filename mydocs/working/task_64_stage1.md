# Task #64 Stage 1 완료 보고서 — 승자 전용 UX 상태 계약과 자동 인수 테스트

GitHub Issue: [#64](https://github.com/kdm1jkm/ttscore/issues/64)
구현계획서: [`task_64_impl.md`](../plans/task_64_impl.md)
Stage: 1

## 단계 목적

선행 Task #73의 `WinnerOnlySetResult`와 `{ winner }` 저장 계약을 사용자 화면이 직접 소비할 수 있도록, React·저장·실시간 side effect와 분리된 승자 전용 표시 모델을 만들고 진행·수정·완료·읽기 전용 흐름을 자동 인수 테스트로 고정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-view.ts` | 선수별 세트 승수, 세트 레일, 안내 우선순위, 편집 잠금과 선수 판정 면 상태를 계산하는 순수 표시 모델 추가 |
| `tests/winner-only-ux-acceptance.test.ts` | 첫 진입, 1:1 진행, 이전 세트 수정, 경기 완료, 읽기 전용, 오류·저장 중 문구를 잇는 자동 인수 시나리오 추가 |
| `tests/match-score-sync-model.test.ts` | 최종 저장 응답이 `{ winner }` 세트와 완료 상태를 유지하는 회귀 검증 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 선행 Task #73의 저장 codec, typed metadata, `DetailedSetResult | WinnerOnlySetResult` union, 서버 액션과 완료·수정·재완료 동작은 변경하지 않았다. 새 모델은 표시 파생과 상호작용 가능 여부만 반환하며 React state, 라우팅, 권한, 서버 입력 검증과 실시간 sequence를 소유하지 않는다.

승자 전용 집계는 가짜 `0:0` 점수를 만들지 않고 `WinnerOnlySetResult[]`를 그대로 사용한다. 사용자 문구와 접근성 이름은 내부 A/B 대신 선수 이름을 반환한다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/winner-only-ux-acceptance.test.ts tests/winner-only-sets.test.ts tests/match-score-sync-model.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 자동 테스트 10개 통과, 실패·건너뜀 없음
- OK — 첫 진입, 1:1 진행, 승자 수정, 완료, 읽기 전용 결과와 안내 우선순위 검증
- OK — 사용자 표시 문구에 `A 승`, `B 승`이 없고 선수 이름 기반 결과가 유지됨
- OK — 최종 저장 응답에서 `{ winner }` 세트 3개와 `completed` 상태 보존
- OK — Biome가 202개 파일을 검사했고 오류 없음
- OK — `git diff --check` 경고 없음
- 참고 — `.env`가 없어 Node가 환경파일 없이 계속 실행했으며 해당 테스트는 외부 환경 변수를 사용하지 않는다.

## 잔여 위험

- 표시 모델은 아직 실제 React 화면에 연결되지 않았다. Stage 3에서 입력·읽기 전용 layout에 연결하고 실제 반응형·접근성 표현을 확인한다.
- 기존 서버 draft의 `activeSetIndex`는 저장 배열 범위로 제한된다. Stage 3 화면에서는 완료된 연속 세트 다음 인덱스를 표시 모델 입력으로 파생해 자동 다음 세트 이동을 구현한다.

## 다음 단계 영향

- Stage 2는 최신 `_controls`, `_matches`, `_matrix`, `_room` 구조에서 `scoreMode === "winner_only"`를 명시적으로 전달하고 설정·현황 문구를 정리한다.
- Stage 3는 `winnerOnlyMatchView`의 세트 레일·선수 판정 면·안내·잠금 출력을 렌더링하며 서버 계약을 변경하지 않는다.

## 승인 요청

- 작업지시자가 선행 Task 완료 후 “계속 진행”을 승인했으므로, Stage 1 산출물과 검증 결과를 커밋한 뒤 계획 변경이 없는 조건으로 Stage 2에 진입한다.
