# Task #178 Stage 2 보고서 — 중앙 소형 세트판과 좌우 대형 포인트판 구현

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)
구현계획서: [`task_178_impl.md`](../plans/task_178_impl.md)
Stage: 2

## 단계 목적

입력 화면에서 전환하는 점수판을 레퍼런스 이미지의 점수 카드 배열에 맞게 재구성했다. 좌우 바깥에는 큰 포인트 카드, 중앙에는 축소된 세트 승수 카드 두 장을 배치하고 입력 화면·점수 계산·fullscreen·보기 fallback 계약을 보존했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | `포인트 A | 세트 A | 세트 B | 포인트 B` 카드 배열, 선수·서브 header, 경기 정보 rail 구현 |
| `tests/ui/detailed-score-ux.test.ts` | 네 카드 DOM 순서, 0.6fr 중앙 폭, 2/3 높이, 숫자-only 접근성 계약 검증 |
| `tests/ui/room-access-ui.test.ts` | 읽기 점수판의 서브 표식을 선수명 옆 점·텍스트 계약으로 갱신 |
| `mydocs/working/task_178_stage2.md` | Stage 2 변경·검증·잔여 위험 기록 |

변경 규모는 제품 소스 1개와 관련 UI 테스트 2개로 제한했다. `match-score-controls.tsx`, `match-input-client.tsx`, `match-read-only-model.ts`는 변경하지 않았다.

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실은 해당 없음이다. 다음 API·동작 계약은 보존했다.

- `MatchReadOnlyScreen` props와 호출부
- `setWinsForDisplay(sets, scoringRule, swapped)`
- `scoreboardScore ?? setScore` 진행 point·완료 fallback
- `MatchScoreboardToolbar` 입력 복귀·뒤로가기·fullscreen
- safe-area와 fixed canvas
- 입력 화면의 keypad, ±1, 좌우·서브 교체, 다음 세트
- #137 범위의 읽기 전용 진행 point 선택 로직

구현 결과:

- DOM 순서: `PointScoreCard(left) → SetScoreCard(left) → SetScoreCard(right) → PointScoreCard(right)`
- 열 비율: `1fr | 0.6fr | 0.6fr | 1fr`
- 세트 카드 높이: 포인트 카드의 `2/3`
- 숫자 크기: 포인트 `clamp(64px,24vmin,180px)`, 세트 `clamp(32px,12vmin,90px)`
- 카드 면: visible 숫자만 표시하고 종류·선수·값은 `sr-only`로 제공
- 서브: 선수명 옆 visible `현재 서브`와 색상 외 원형 표식 제공
- 보조 정보: 현재 세트, 목표 점수·승리 점수 차, 세트별 결과를 카드 아래 rail로 이동
- 제외: 중앙 콜론·설명 column, 회전축·고리·경첩·받침대·케이스, gradient·flip animation

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm lint
git diff --exit-code 5d0658df...HEAD -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx' ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx' ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts'
git diff --check
```

결과:

- OK — targeted test: 26 tests, 5 suites, 26 pass, 0 fail.
- OK — `pnpm lint`: 303 files 검사, 수정·오류 없음.
- OK — 입력 control·client 진입·read-only model 파일 무변경.
- OK — `git diff --check`: 공백 오류 없음.
- 보정 — 첫 targeted test에서 기존 `room-access-ui`가 읽기 점수판 서브 badge의 `absolute left-1/2` 구현 세부를 요구해 1건 실패했다. 새 선수명 옆 non-color 표식 계약(`inline-flex`, 원형 marker)으로 테스트를 갱신한 뒤 전체 targeted test가 통과했다.

## 잔여 위험

- 0.6fr·2/3 비율이 실제 320px portrait와 568×320 landscape에서 의도한 크기로 보이는지는 Stage 3 브라우저 검증이 필요하다.
- `color-mix()`로 만든 세트 카드 전경 대비는 production CSS와 네 테마에서 확인해야 한다.
- 보기 접근·완료 경기에서 큰 바깥 카드가 기존 set fallback을 표시하는 상태는 동작 보존 관점에서 유지했으며 실제 화면 확인이 필요하다.

## 다음 단계 영향

- Stage 3에서 production build 후 포트 10178로 실제 점수판을 확인한다.
- 중앙 세트 카드가 포인트 카드와 동급 면적으로 보이면 승인 비율 안에서 gap·padding·clamp를 최소 보정한다.
- light·dark·blue·mono 대비, 200% zoom, fullscreen, 입력 복귀, 보기·완료 fallback을 확인한다.
- 입력 화면과 #137 범위는 계속 수정하지 않는다.

## 승인 요청

- Stage 2 산출물과 검증 결과는 작업지시자의 최종보고서까지 사전 승인에 따라 승인된 것으로 보고 Stage 3로 진행한다.
