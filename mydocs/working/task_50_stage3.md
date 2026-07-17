# Task #50 Stage 3 완료 보고서 — 점수 입력 배치 정돈과 통합 검증

GitHub Issue: [#50](https://github.com/kdm1jkm/ttscore/issues/50)
구현계획서: [`task_50_impl.md`](../plans/task_50_impl.md)
Stage: 3

## 단계 목적

점수 입력 화면에서 선수명·점수·증감 동작의 관계를 가장 먼저 읽히게 재배치하고, 세트 선택과 좌우 교체·뒤로·전체화면은 상단 보조 제어로 정돈하는 단계다. 작업지시자의 배치 피드백에 따라 기존에 화면 중앙의 점수판과 하단 증감 버튼 사이에 생기던 큰 공백을 제거하고, 각 선수의 `이름 → 점수 → −/+`를 하나의 세로 묶음으로 만들었다. 읽기 전용 화면도 같은 좌우 점수 위계를 사용하되 조작 가능한 카드처럼 보이는 장식을 줄였다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/plans/task_50_impl.md` | 승인된 배치 기준을 Stage 3에 구체화하고, Stage 보고와 최종 보고·PR 절차를 분리했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 화면 하단에 분리돼 있던 증감 제어를 각 선수 점수 영역에 연결하고 전체 grid를 3행으로 단순화했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 세 세트 선택이 320px에서도 한 줄을 유지하도록 폭과 높이를 조정하고, 활성 세트는 얇은 코트 그린 하단선으로 표시했다. 별도 하단 제어 컴포넌트는 제거했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 이름·점수·증감 버튼을 한 패널에 배치하고 중첩 그림자를 제거했다. 득점 추가는 얇은 초록 테두리와 텍스트로만 구분했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 바깥 카드와 내부 음영을 제거하고 좌우 결과 패널만 남겨 입력 화면과 동일한 점수 위계를 유지했다. |
| `mydocs/orders/20260717.md` | Task #50의 상태를 Stage 3 완료·최종 보고 승인 대기로 갱신했다. |
| `mydocs/working/task_50_stage3.md` | Stage 3 변경·검증·잔여 위험과 최종 보고 단계 전달 사항을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 점수 저장, 세트 전환, 좌우 교체, 뒤로 가기, 전체화면, 읽기 전용 권한 분기의 상태와 호출 경로는 변경하지 않았다. 기존 `ScoreStepButtons`를 선수 점수 패널 안으로 옮기고 Tailwind 배치·색상·경계 클래스만 정돈했다. 구현계획서 변경은 최종 보고서와 PR을 Stage 3 승인 뒤 별도 절차로 수행하도록 상위 하이퍼-워터폴 규칙에 맞춘 것이다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/match-input-sets-model.test.ts tests/match-score-sync-model.test.ts tests/room-match-display.test.ts tests/room-access-ui.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

결과:

- OK — 점수 입력 초안·세트 모델·동기화·경기 표시·접근 권한의 대상 테스트 26개가 모두 통과했다.
- OK — `pnpm lint`가 198개 파일을 검사하고 오류나 수정 없이 통과했다.
- OK — 전체 테스트 181개가 실패·skip 없이 통과했다.
- OK — Next.js 16.2.10 프로덕션 빌드가 컴파일, TypeScript, 페이지 데이터 수집과 정적 페이지 생성을 모두 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — 테스트 실행 시 `.env`가 없다는 안내가 있었으나 테스트는 환경값 없이 정상 실행됐고, 프로덕션 빌드는 Git 제외 `.env.local`을 사용했다.

수동 검증:

- OK — 변경 전 320×800 화면에서 점수판과 하단 증감 버튼 사이에 약 250px의 빈 공간이 있음을 확인하고, 변경 후 각 선수의 90px 점수판 바로 아래에 48px 증감 버튼이 배치되는 것을 같은 viewport에서 비교했다.
- OK — 320×800에서 세 세트 선택이 한 줄을 유지하고 상단 보조 도구와 겹치지 않았으며 문서 폭과 높이가 각각 320px, 800px을 넘지 않았다.
- OK — 740×420 가로 화면에서 좌우 점수판은 각각 330×248px, 증감 버튼은 48px 높이로 배치됐고 문서 가로·세로 overflow가 없었다.
- OK — 1280×720 데스크톱에서 좌우 점수판이 같은 폭으로 화면을 사용하고 이름·점수·증감의 좌우 대응 관계가 유지됐다.
- OK — 득점 `+` 조작으로 가람 점수가 0에서 1로 저장·표시됐고, 점수 버튼을 통한 숫자 키패드 열기와 취소가 정상 동작했다.
- OK — 320×800 읽기 전용 링크에서 세트 선택이 disabled이고 좌우 경기 결과만 표시됐으며, 바깥 카드와 그림자 제거 후에도 문서 overflow가 없었다.
- OK — 수동 검증 중 브라우저 console error·warning이 없었다.
- OK — 검증 후 임시 viewport를 복원하고 Next.js 개발 서버와 Task #50 전용 Supabase 컨테이너를 종료했으며 로컬 데이터 volume은 보존했다.

## 잔여 위험

- 브라우저 환경에 따라 Fullscreen API 지원 여부가 달라 실제 전체화면 전환은 지원 환경에서만 확인할 수 있다. 이번 검증에서는 320px 환경에서 disabled 상태와 740px·1280px 환경에서 버튼 배치 및 기존 훅 경계를 확인했다.
- 상단 보조 도구는 320px에서 세트 선택과 한 줄을 유지하기 위해 32px 정사각형이다. 핵심 점수 증감 버튼은 48px을 유지했으며, 보조 도구의 터치 목표 확대는 세트 수가 많은 FT3·FT4 배치와 함께 별도 검토가 필요하다.
- 로컬 통합 검증은 저장된 4명 경기방을 사용했다. 참가자 수와 경기 수가 크게 늘어나는 경우의 경기방 표 스크롤은 Stage 2에서 구조를 확인했지만, 모든 조합을 실제 데이터로 반복하지는 않았다.

## 다음 단계 영향

- 구현 Stage는 모두 끝났다. 다음 단계에서는 `task-final-report` 절차로 `mydocs/report/task_50_report.md`를 작성하고 오늘할일을 완료 처리한 뒤 최종 커밋, `publish/task50` push, `main` 대상 PR 생성을 수행한다.
- 최종 보고서에는 Stage 1의 공통 UI·홈, Stage 2의 경기방 배치, Stage 3의 점수 입력 배치와 전체 181개 테스트·프로덕션 빌드 결과를 통합한다.
- Fullscreen API와 다양한 참가자 수에 대한 잔여 위험은 최종 보고서에도 그대로 전달한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 최종 보고서 작성과 PR 게시 단계로 진행한다.
