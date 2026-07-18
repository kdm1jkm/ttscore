# Task #72 최종 보고서

GitHub Issue: [#72](https://github.com/kdm1jkm/ttscore/issues/72)

## 작업 요약

- 대상 이슈: #72
- 단계 수: 3
- 작업 목적: 일반 전체화면 경로를 제거하고, 편집 화면에서 실시간 점수판으로 전환할 수 있는 모바일 전용 전체화면 모드를 제공한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/_room/room-client.tsx`, `room-page-header.tsx` | 경기방 일반 전체화면 상태·버튼·연결 props 제거 | 경기방 탭·정렬·공유·운영 흐름 유지 |
| `src/app/r/[roomCode]/_room/room-status-view.tsx` | 범용 전체화면 전용 상태 화면 삭제 | 일반 경기방 렌더링만 사용 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 입력/점수판 로컬 상태, 실시간 점수판 전환·복귀 연결 | 접근 권한·URL·실시간 구독·저장 유지 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`, `match-read-only-screen.tsx` | 텍스트 전환 동작과 모바일 전체화면 보조 버튼 추가 | 편집·기존 view/완료 읽기 전용 화면 분리 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts` | 현재 세트 포인트와 완료 세트 승수 계산 분리 | 점수판 실시간 표시와 일반 읽기 전용 표시 |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx` | 승자 입력의 범용 전체화면 경로 제거 | 승자 입력 및 읽기 전용 접근 유지 |
| `src/lib/use-fullscreen-wake-lock.ts` | F11·범용 Fullscreen API·wake lock 훅 삭제 | 일반 전체화면 경로 제거 |
| `src/lib/use-scoreboard-fullscreen.ts` | 터치 중심 모바일 점수판 전용 Fullscreen API·wake lock 추가 | 점수판 상태에서만 브라우저 전체화면 사용 |
| `tests/match-read-only-model.test.ts`, `scoreboard-fullscreen.test.ts` | 점수판 포인트·부분 점수·모바일 판정 회귀 테스트 추가 | 핵심 표시 모델과 지원 조건 검증 |
| `tests/room-access-ui.test.ts` | 삭제된 일반 경로와 편집 전용 점수판 source contract 갱신 | 접근 권한 UI 회귀 검증 |
| `mydocs/plans/task_72.md`, `task_72_impl.md`, `mydocs/working/task_72_stage*.md` | 계획서·3개 Stage 보고서 작성 | 작업 근거와 검증 기록 보존 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 계획서·Stage 보고서·최종 보고서 | `mydocs/plans`, `mydocs/working`, `mydocs/report` | 계획된 위치와 일치 | OK | 구현 계획서와 diff의 문서 경로가 일치한다. |
| 제품/사용자 문서 | 해당 없음 | 해당 없음 | OK | 이번 작업은 코드·테스트·작업 기록만 변경했다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 구현 diff 파일 수 | - | 19개 |
| 일반 전체화면 공용 훅 | 1개, 162줄 | 삭제 |
| 점수판 전용 전체화면 훅 | 없음 | 1개, 192줄 |
| 전체 자동 테스트 | - | 275 passed, 0 failed |
| production build | - | 성공 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 경기방·세부점수·승자 입력의 일반 전체화면, F11 처리, 공용 wake lock 제거 | OK — 잔여 식별자 검색과 Stage 1 source contract가 통과했다. |
| 편집 화면에서 권한·URL·실시간 상태를 유지한 채 점수판으로 전환·복귀 | OK — Stage 2/3 source contract와 전체 회귀 테스트가 통과했다. |
| Fullscreen API와 wake lock은 터치 중심 모바일 점수판에만 노출 | OK — coarse pointer/hover/API 지원 판정 테스트와 데스크톱 수동 확인이 통과했다. |
| 진행 중 세트의 현재 포인트와 완료 세트 승수를 올바르게 표시 | OK — 부분 점수·좌우 교체·진행 중 세트 미집계 모델 테스트와 2세션 검증이 통과했다. |
| 반응형·실시간 통합 및 기존 기능 회귀 없음 | OK — 390×844, 데스크톱, 두 브라우저 세션 검증과 전체 테스트가 통과했다. |

### 단계별 검증 결과

- [Stage 1 보고서](../working/task_72_stage1.md): 일반 전체화면 경로 제거, 전체 테스트·lint·diff check 통과.
- [Stage 2 보고서](../working/task_72_stage2.md): 모바일 점수판 전용 Fullscreen API/wake lock, production build 통과.
- [Stage 3 보고서](../working/task_72_stage3.md): 두 세션 실시간 갱신, 점수판 표시 보정, 반응형 검증과 전체 회귀 통과.
- 최종 rebase 후 검증: `pnpm lint` 통과, `pnpm test` 275 passed, `pnpm build` 성공.

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 iOS·Android 브라우저의 Fullscreen API 거부·해제와 wake lock 동작은 인앱 브라우저 검증으로 완전히 대체할 수 없다.
- 외부 호스팅 Supabase의 네트워크 단절·재접속 환경은 로컬 2세션 검증과 기존 lifecycle/recovery 테스트 범위 밖이다.

### 후속 작업 후보

- 없음. 실기기별 Fullscreen API 차이는 배포 환경 모니터링 항목으로 남긴다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 근거로 PR 게시 및 승인된 head의 merge 절차를 진행한다.
