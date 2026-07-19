# Task #72 Stage 1 완료 보고서

GitHub Issue: [#72](https://github.com/kdm1jkm/ttscore/issues/72)
구현계획서: [`task_72_impl.md`](../plans/task_72_impl.md)
Stage: 1

## 단계 목적

경기방, 세부점수 입력·읽기 전용 화면, 승자 입력 화면에 있던 일반 전체화면 UI를 제거하고 앱 전용 F11 처리, Fullscreen API, 일반 화면 wake lock 경로를 없애는 단계다. Stage 2에서 모바일 점수판 전용 전체화면을 독립적으로 추가할 수 있도록 기존 범용 전체화면 구현을 완전히 정리했다.

소스 수정 전 Next.js 16 번들 문서의 Server/Client Components, `'use client'`, 지원 브라우저 가이드를 확인했다. 상태·이벤트·브라우저 API는 Client Component 경계 안에서 사용해야 하고 모든 하위 파일에 별도 지시어가 필요하지 않다는 기준에 따라 기존 3개 Client Component 진입점을 유지했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_room/room-client.tsx` | 범용 전체화면 훅, 탭 상태, 상태 전용 화면 분기와 헤더 연결 props를 제거했다. |
| `src/app/r/[roomCode]/_room/room-page-header.tsx` | 경기방 일반 전체화면 버튼과 관련 import·props를 제거했다. |
| `src/app/r/[roomCode]/_room/room-status-view.tsx` | Fullscreen API 상태에서만 사용하던 경기방 상태 전용 화면 98줄을 삭제했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 세부점수 입력·기존 읽기 전용 화면의 범용 전체화면 연결을 제거했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 전체화면 진입·해제 아이콘 버튼과 관련 props를 제거했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 기존 읽기 전용 화면의 전체화면 props 전달을 제거했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx` | 승자 입력·읽기 전용 화면의 전체화면 훅과 버튼을 제거했다. |
| `src/lib/use-fullscreen-wake-lock.ts` | F11 가로채기, 범용 Fullscreen API와 wake lock을 관리하던 훅 162줄을 삭제했다. |
| `tests/room-access-ui.test.ts` | 삭제된 상태 전용 화면의 공유 UI source contract를 제거하고 현행 헤더 계약은 유지했다. |

전체 소스 변경은 추가 4줄, 삭제 371줄이다.

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 이슈 #72가 제거하도록 지정한 일반 전체화면 버튼·상태·F11 처리·Fullscreen API·wake lock 경로만 삭제했다. 경기방 탭·정렬·공유·운영, 점수 입력, 승자 입력, 기존 읽기 전용 접근, 실시간 구독과 저장 경로는 변경하지 않았다.

`frontend-design` 검토에서는 새 색상·서체·장식이나 대체 아이콘을 추가하지 않고 기존 조작 묶음에서 전체화면 요소만 제거했다. 따라서 현재 TTScore 정보 위계와 반응형 배치가 유지된다.

## 검증 결과

실행 명령:

```bash
rg -n 'useFullscreenWakeLock|StatusOnlyView|fullscreenTab|onFullscreenOpen|fullscreenAvailable|onToggleFullscreen|event\.key !== "F11"' src tests
rg -n 'requestFullscreen|exitFullscreen|fullscreenElement|fullscreenchange|wakeLock' src tests
pnpm test -- tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 일반 전체화면 식별자와 앱 전용 F11 처리 검색이 빈 출력이다.
- OK — `requestFullscreen`, `exitFullscreen`, `fullscreenElement`, `fullscreenchange`, `wakeLock` 검색이 빈 출력이다.
- OK — `pnpm test -- ...`가 프로젝트 전체 231개 테스트를 실행해 231 passed, 0 failed로 통과했다.
- OK — Client Component 진입점은 `_room/room-client.tsx`, `match-input-client.tsx`, `winner-only-match-input.tsx` 3개로 유지됐다.
- OK — `pnpm lint`가 198개 파일을 검사해 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — sandbox에서 pnpm의 로컬 데이터베이스 접근이 거부되어 승인된 외부 실행으로 동일 명령을 재실행했다. 의존성 설치는 lockfile 변경 없이 완료됐다.

## 잔여 위험

- Stage 1은 의도적으로 모든 앱 전용 전체화면 경로를 제거한 중간 상태다. 모바일 점수판 전체화면, 실패 독립성, wake lock은 Stage 2에서 점수판 상태에 한정해 새로 구현해야 한다.
- 자동 테스트는 삭제된 소스와 기존 회귀를 검증하지만 실제 브라우저 레이아웃은 Stage 2~3 수동 검증에서 확인한다.

## 다음 단계 영향

- Stage 2는 삭제된 범용 훅을 복원하지 않고 `use-scoreboard-fullscreen.ts`를 새로 만들어 세부점수 점수판 상태에만 연결한다.
- 기존 `MatchReadOnlyScreen`과 `MatchSetStrip`은 전체화면 props가 없는 단순한 읽기 전용 기반으로 정리됐다. Stage 2에서 점수판 전환·복귀와 모바일 전체화면 보조 동작을 명시적인 props로 구분해야 한다.
- F11 이벤트 리스너는 다시 추가하지 않으며 데스크톱에는 앱 전용 전체화면 버튼을 노출하지 않는다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 — 실시간 점수판과 모바일 전체화면 구현으로 진행한다.
