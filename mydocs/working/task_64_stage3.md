# Task #64 Stage 3 완료 보고서 — 승자 입력과 읽기 전용 결과 UX 단순화

GitHub Issue: [#64](https://github.com/kdm1jkm/ttscore/issues/64)
구현계획서: [`task_64_impl.md`](../plans/task_64_impl.md)
Stage: 3

## 단계 목적

승자 전용 경기 화면에서 상세 점수 표현과 내부 A/B 표기를 제거하고, 세트 이력 레일과 두 선수의 연속된 판정 면만으로 입력·정정·완료·읽기 전용 결과를 이해할 수 있게 단순화했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-layout.tsx` | 세트 레일, 두 선수 판정 면, 잠긴 전체 세트 결과를 하나의 승자 전용 layout으로 구성 |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx` | 실시간·저장 side effect만 유지하고 표시 계산과 layout을 분리, scoreless 승자 결과를 직접 사용 |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-view.ts` | 다음 활성 세트, 완료 레일 범위, 승자 side를 이름과 독립적으로 계산 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 상세 점수 화면의 동작을 유지한 채 뒤로가기·전체화면 action cluster를 공통 표현으로 추출 |
| `tests/winner-only-ux-acceptance.test.ts` | 자동 이동·완료 정지·정정·읽기 전용·임시 점수 제거 계약 추가 |
| `tests/room-access-ui.test.ts` | 승자 전용 읽기 접근이 공통 layout의 잠금 상태로 연결되는지 검증 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. Task #73의 `{ winner }` 저장 구조, 서버 액션 검증·권한, 실시간 sequence/recovery 계약은 변경하지 않았다. 승자 전용 화면은 `WinnerOnlySetResult[]`를 직접 사용하며 상세 점수용 `MatchReadOnlyScreen`과 임시 `{1,0}` 점수 변환을 사용하지 않는다.

상세 점수 화면은 공통 action cluster 추출 외에 구조와 동작을 바꾸지 않았다. 새 색상·글꼴·패키지를 추가하지 않고 기존 semantic token과 반응형 규칙을 사용했다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/winner-only-ux-acceptance.test.ts tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts tests/match-score-sync-model.test.ts tests/winner-only-sets.test.ts
pnpm lint
pnpm build
git diff --check
```

결과:

- OK — 관련 자동 테스트 18개 통과, 실패·건너뜀 없음
- OK — 한 번의 승자 선택 뒤 scoreless 결과 개수로 다음 세트가 활성화되고 완료 세트에서 멈추는 계약 검증
- OK — 완료 경기의 이전 세트 선택·정정 가능 상태와 읽기 전용/방 완료 잠금 상태 검증
- OK — 선수 이름 기반 세트 이력과 전체 세트 승수 유지, 내부 A/B 및 임시 `1:0` 표시 제거 검증
- OK — 상세 점수 route와 승자 전용 route의 클라이언트 경계 및 실시간 snapshot 회귀 검증
- OK — Biome가 203개 파일을 검사했고 오류 없음
- OK — Next.js 16.2.10 production build와 TypeScript 검사 통과
- OK — `git diff --check` 경고 없음
- 참고 — `.env`가 없어 Node 테스트는 환경파일 없이 실행됐으며 해당 테스트는 외부 환경 변수를 사용하지 않는다.
- 참고 — 로컬 전용 Supabase를 기동·종료했으나, 인앱 브라우저의 localhost URL 정책과 다른 worktree의 3000 포트 점유로 실제 렌더링 사전 확인은 진행하지 않았다. 다른 작업의 서버는 중단하지 않았고 실제 화면 판정은 Stage 4의 필수 인간 직접 인수 테스트에서 수행한다.

## 잔여 위험

- 폭 390px 부근, 세로 520px 이하, 1280px 이상에서 긴 선수 이름·세트 레일 스크롤·터치 목표의 실제 체감은 Stage 4에서 확인해야 한다.
- 경기 완료 후 수정 안내와 읽기 전용 결과의 정보 계층은 자동 계약으로 고정했지만 실제 사용자의 발견 가능성은 인간 직접 인수 테스트가 필요하다.

## 다음 단계 영향

- Stage 4에서 자동 **인수 테스트**를 독립 실행하고 `pnpm verify` 전체 검증을 수행해야 한다.
- Stage 4 완료에는 작업지시자가 편집·정정·완료·읽기 전용·모바일·데스크톱 체크리스트를 직접 확인하는 **인간 직접 인수 테스트** 합격이 필수다.
- Stage 4 승인 전에는 통합 검증 환경을 다시 기동하거나 인간 테스트 결과를 완료 처리하지 않는다.

## 승인 요청

- 작업지시자의 “Stage 3까지 변경 사항이 없다면 승인”과 선행 Task 완료 후 “계속 진행” 지시에 따라 Stage 3 산출물과 검증 결과를 커밋한다.
- Stage 4는 별도 승인 후 진행한다.
