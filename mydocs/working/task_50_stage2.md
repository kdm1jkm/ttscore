# Task #50 Stage 2 완료 보고서 — 경기방 운영 화면 배치 정돈

GitHub Issue: [#50](https://github.com/kdm1jkm/ttscore/issues/50)
구현계획서: [`task_50_impl.md`](../plans/task_50_impl.md)
Stage: 2

## 단계 목적

경기방의 준비·진행·읽기 전용 화면을 실제 사용 순서에 맞게 재배치하는 단계다. 작업지시자의 배치 피드백에 따라 준비 화면은 데스크톱 2영역과 모바일 순서형 흐름으로 나누고, 진행 화면은 방 정보·운영과 보기·정렬·공유를 두 줄로 분리했다. 현황표와 경기표는 제어 영역보다 넓게 사용하되 모바일 스크롤은 표 내부로 한정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/plans/task_50_impl.md` | 승인된 배치 피드백을 Stage 2의 데스크톱·모바일·표 배치 기준으로 구체화했다. |
| `src/app/r/[roomCode]/room-controls.tsx` | 준비 화면을 경기 설정·참가자 관리 2영역과 대진 설정·경기 시작 후속 단계로 재구성했다. |
| `src/app/r/[roomCode]/room-participants-control.tsx` | 2영역 배치에 맞게 자체 최대 폭과 불필요한 상단 여백을 제거하고 참가자 수·안내 정렬을 단순화했다. |
| `src/app/r/[roomCode]/room-page-header.tsx` | 방 정보·운영과 보기·정렬·공유·전체화면을 두 줄의 반응형 묶음으로 분리했다. |
| `src/app/r/[roomCode]/room-status-view.tsx` | 전체화면 헤더도 동일한 제어 묶음 순서와 모바일 재배치 규칙을 사용하도록 정돈했다. |
| `src/app/r/[roomCode]/room-share.tsx` | 모바일에서 공유 제어가 한 줄 영역을 확보하고 왼쪽부터 읽히도록 조정했다. |
| `src/components/ui/choice-group.tsx` | 선택 항목의 그림자를 제거하고 최소 폭·포커스 링·색상 전환을 평면 기준으로 정돈했다. |
| `src/app/r/[roomCode]/room-schedule-picker.tsx` | 대진 설정 영역에 맞게 자체 여백과 최대 폭을 제거하고 선택 상태의 그림자를 없앴다. |
| `src/app/r/[roomCode]/room-match-table.tsx` | 데스크톱 경기표 최대 폭을 768px에서 1024px로 확대했다. |
| `src/app/r/[roomCode]/room-view-sections.tsx` | 표를 포함하는 grid가 자식 최소 폭 때문에 페이지를 넓히지 않도록 `min-width: 0`을 적용했다. |
| `src/app/r/[roomCode]/room-matrix.tsx` | 현황표 viewport 폭은 부모에 고정하고 더 넓은 표만 내부 가로 스크롤하도록 조정했다. |
| `src/app/r/[roomCode]/room-matrix-summary.tsx` | 모바일 집계표에도 같은 내부 스크롤 경계를 적용했다. |
| `mydocs/working/task_50_stage2.md` | Stage 2 변경·검증·잔여 위험과 Stage 3 전달 사항을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 참가자·경기 설정·대진 생성·정렬·공유·전체화면·권한 분기의 상태와 호출 경로는 변경하지 않았고, 컴포넌트의 렌더링 순서와 Tailwind 배치 클래스만 조정했다. 구현계획서 수정은 작업지시자가 승인한 배치 기준을 기존 Stage 2 범위에 구체화한 것이다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts tests/room-tabs.test.ts tests/room-matrix-view-data.test.ts tests/room-matrix-cell-display.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 접근 권한 UI, 탭 경로, 현황표 데이터·셀 표시, 클라이언트 경계의 10개 테스트가 모두 통과했다.
- OK — `pnpm lint`가 198개 파일을 검사하고 오류나 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — 테스트 실행 시 `.env`가 없다는 안내가 있었으나 대상 테스트는 환경값 없이 정상 실행됐고 실패·skip이 없었다.

수동 검증:

- OK — Windows 예약 포트 범위와 겹치는 기본 DB 포트 대신 Git 제외 `.env.local`에서 `54366`을 사용하고, 기존 volume과 분리된 `ttscore-task50` Compose 프로젝트로 로컬 Supabase를 구성했다.
- OK — 4명 경기방의 데스크톱 준비 화면에서 경기 설정과 참가자 관리가 같은 시작선의 2영역으로 배치되고, 대진 설정과 경기 시작이 두 영역 아래에 놓였다.
- OK — 320px 준비 화면의 heading 위치가 경기 설정 → 참가자 관리 → 대진 설정 순서로 증가해 DOM과 시각 순서가 일치했고 문서 전체 가로 폭은 320px을 유지했다.
- OK — 진행 화면에서 첫째 줄은 방 이름·경기 종료, 둘째 줄은 현황·경기·정렬과 공유·전체화면으로 분리됐다.
- OK — 320px 현황 화면의 문서 폭은 320px, 표 viewport는 300px이며 현황표와 집계표의 332px·380px 콘텐츠만 각 표 내부에서 스크롤했다.
- OK — 1280px 현황표는 952px, 경기표는 1024px을 사용하고 문서 전체 폭은 viewport 1280px을 넘지 않았다.
- OK — 읽기 전용 링크에서는 공유·경기 종료·입력 UI가 사라지고 읽기 전용 안내, 현황·정렬·보기 링크만 유지됐다.
- OK — 준비·진행·읽기 전용 화면 검증 중 브라우저 console error·warning이 없었다.
- OK — 검증 후 viewport를 복원하고 Next.js 개발 서버와 Task #50 전용 Supabase 컨테이너를 종료했으며 로컬 데이터 volume은 보존했다.

## 잔여 위험

- 브라우저 환경에서 Fullscreen API를 사용할 수 없어 전체화면 버튼이 disabled인 상태였다. `room-status-view.tsx`의 배치와 기존 컴포넌트 경계는 자동 검증했지만 실제 전체화면 화면은 Stage 3 통합 수동 검증에서 지원 환경이 있으면 다시 확인한다.
- 4명 경기방에서는 경기 순서 선택안이 하나뿐이라 `RoundRobinSchedulePicker`가 렌더링되지 않았다. 컴포넌트 구조와 정적 검증은 통과했으며, 선택안이 여러 개인 참가자 수의 실제 배치는 통합 검증에서 확인한다.
- 참가자 수가 더 많아지면 현황표 내부 스크롤 거리가 늘어난다. 페이지 전체 폭을 넓히지 않는 경계는 확인했지만 다양한 인원 수의 가독성은 Stage 3 통합 검증에서 추가 확인한다.

## 다음 단계 영향

- Stage 3 점수 입력 화면은 이번 단계의 헤더 제어 묶음과 같은 원칙으로 세트·보조 동작을 위쪽, 선수명·점수를 중앙, 증감 동작을 아래에 둔다.
- 점수 입력 화면의 좁은 높이 규칙은 경기방의 일반 viewport 규칙과 다르므로 이번 단계의 2열 준비 grid를 재사용하지 않고, 점수 입력 전용 grid를 최소 변경한다.
- 통합 검증에서는 홈·준비·진행·읽기 전용·점수 입력 흐름과 함께 프로덕션 빌드 및 다양한 참가자 수를 확인한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 점수 입력 정돈과 통합 검증으로 진행한다.
