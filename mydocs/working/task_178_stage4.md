# Task #178 Stage 4 — 원래 색감과 보조 정보 가시성 보정

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)
구현계획서: [`task_178_impl.md`](../plans/task_178_impl.md)
Stage: 4

## 단계 목적

최종보고서 이후 작업지시자가 교정한 디자인 판단을 반영했다. 레퍼런스 경기판에서는 `포인트 A | 세트 A | 세트 B | 포인트 B` 배열과 크기 관계만 유지하고, 카드 색감은 Task #178 이전 TTScore semantic 체계로 복원했다. 실물 점수판의 접힘선을 제거하고 현재 세트·경기 규칙·세트 이력은 주 점수보다 낮은 위계를 유지하면서도 읽을 수 있게 보강했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 포인트 `card`, 세트 `muted` 색감 복원, 카드 접힘선 제거, 하단 정보 크기·대비·여백 보강 |
| `tests/ui/detailed-score-ux.test.ts` | 기존 semantic 색상, 접힘선 부재, 보조 정보 가시성 계약 추가 |
| `mydocs/feedback/task_178_feedback.md` | 작업지시자의 배치·색상·물리 요소·보조 정보 교정 기록 |
| `mydocs/plans/task_178.md` | 레퍼런스는 배치만 따르고 기존 색감과 비물리적 표현을 유지하도록 설계 기준 보정 |
| `mydocs/plans/task_178_impl.md` | Stage 4 산출물·구현·검증·커밋 계획 추가 |
| `mydocs/working/task_178_stage4.md` | Stage 4 구현·검증·시각 확인 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

점수·세트 계산, 실시간 동기화, 입력 화면, fullscreen·복귀 동작과 `scoreboardScore ?? setScore` fallback은 변경하지 않았다. 전용 점수판의 CSS class와 해당 정적 UI 계약만 보정했다. `match-score-controls.tsx`가 Task #178 분기 기준에서 변경되지 않았음을 별도 diff로 확인했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm test
pnpm lint
pnpm build
git diff --exit-code 5d0658df -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
```

결과:

- OK — targeted 26개 테스트가 모두 통과했다. 최초 sandbox 실행은 React 파일 읽기 `EPERM`으로 중단되어 같은 명령을 승인된 외부 실행으로 재시도했다.
- OK — 전체 491개 테스트가 모두 통과했다.
- OK — lint가 303개 파일을 오류 없이 검사했다.
- OK — Next.js 16.2.10 production build와 TypeScript 검사가 통과했다.
- OK — `match-score-controls.tsx`는 Task #178 분기 기준 commit `5d0658df`에서 변경되지 않았다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 임시 `/task178-preview`에서 1280×720과 568×320을 확인했다. 포인트는 기존 `card`, 세트는 기존 `muted` 표면으로 표시되고 카드 중앙 가로선이 없으며, 짧은 가로 화면에서도 현재 세트·규칙·S1~S5 이력이 보인다.
- OK — 임시 preview route를 삭제하고 포트 10178의 Next.js listener와 parent process를 종료했다.

시각 증거:

- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-stage4-desktop.png`
- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-stage4-landscape.png`

## 잔여 위험

- Stage 4 브라우저 재확인은 기본 light theme의 대표 viewport 두 개에 집중했다. 네 theme의 변수 계약과 나머지 viewport는 Stage 3에서 검증했고, 이번 변경은 해당 semantic token만 사용한다.
- 앱 내 브라우저 연결은 로컬 kernel asset 경로 오류로 사용할 수 없어 헤드리스 Edge로 동일 URL을 확인했다.

## 다음 단계 영향

- 기존 최종보고서를 Stage 4의 원래 색감 복원, 접힘선 제거, 보조 정보 가시성 및 최신 검증 수치에 맞춰 갱신해야 한다.
- 원격 push, PR 생성과 merge는 별도 승인 전에는 진행하지 않는다.

## 승인 요청

- 작업지시자가 최종보고서까지 사전 승인했고 이번 보정 지시를 명시했으므로 Stage 4 산출물과 검증 결과를 커밋한 뒤 최종보고서를 갱신한다.
