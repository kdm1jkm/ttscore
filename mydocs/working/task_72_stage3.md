# Task #72 Stage 3 완료 보고서

GitHub Issue: [#72](https://github.com/kdm1jkm/ttscore/issues/72)
구현계획서: [`task_72_impl.md`](../plans/task_72_impl.md)
Stage: 3

## 단계 목적

두 브라우저 세션의 실시간 점수판 반영과 데스크톱·모바일 반응형 UI를 통합 검증하고, 검증 중 발견한 진행 중 세트의 점수판 표시 오류를 이슈 범위 안에서 보완하는 단계다.

실시간 구독·저장·복구 프로토콜은 변경하지 않았다. 점수판 모드의 큰 숫자가 세트 승수가 아닌 현재 세트 포인트를 표시하도록 하여 원격 `1→2` 변경이 점수판에 직접 보이게 했고, 일반 읽기 전용 화면의 세트 승수는 유효하게 완료된 세트만 집계하도록 분리했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts` | 점수판 현재 포인트와 완료 세트 승수 계산을 분리하고 좌우 교체를 동일 규칙으로 적용하는 순수 모델을 추가했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 점수판 모드에서는 현재 세트 포인트를 크게 표시하고, 일반 읽기 전용 모드에서는 완료된 세트 승수만 표시하도록 연결했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 기존 실시간 세트 상태에서 점수판 포인트를 계산해 읽기 전용 화면에 전달하고, 부분 입력 점수를 0으로 소실시키지 않도록 조정했다. |
| `tests/match-read-only-model.test.ts` | 부분 점수·좌우 교체·진행 중 세트 미집계 회귀 테스트를 추가했다. |
| `mydocs/working/task_72_stage3.md` | Stage 3 구현·검증·잔여 위험을 기록했다. |
| `mydocs/orders/20260718.md` | Stage 3 완료와 최종 보고 승인 대기 상태를 반영했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 점수 저장, Realtime 이벤트 형식, 구독 경로, 복구 흐름, 접근 권한, URL, 일반 전체화면 제거 범위는 보존했다. 변경은 점수판 표시 모델과 해당 모델을 연결하는 클라이언트 표현에 한정했다.

`frontend-design` 기준에 따라 기존 TTScore의 색상 토큰·폰트·카드·원거리 가독성 위계를 유지했다. 점수판은 선수명과 현재 세트 포인트를 시각적 중심으로 두고, 세트 strip은 세트별 맥락으로 남겼다. 새 장식·애니메이션·팔레트는 추가하지 않았다.

## 검증 결과

실행 명령:

```bash
rg -n "F11|useFullscreenWakeLock|StatusOnlyView|room-status-view" src tests
rg -n "전체화면|requestFullscreen|exitFullscreen|fullscreenElement|fullscreenchange|wakeLock" src tests
pnpm lint
pnpm test
pnpm build
git diff --check
```

결과:

- OK — 일반 전체화면·F11·삭제된 상태 화면 잔여 검색은 `NO_MATCHES`로 빈 결과였다.
- OK — Fullscreen API·wake lock 검색은 점수판 전용 훅과 점수판 복귀 연결, 승인된 전체화면 문구에만 일치했다.
- OK — `pnpm lint`가 202개 파일을 검사해 통과했다.
- OK — `pnpm test`가 235 passed, 0 failed로 통과했다. 새 점수판 모델 테스트 2개를 포함한다.
- OK — `pnpm build`가 Next.js 16.2.10 컴파일, TypeScript 검사, 정적 페이지 생성을 모두 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 두 브라우저 세션에서 한쪽의 `Alpha` 점수를 `0→1→2`로 변경했을 때 다른 쪽 점수판 큰 숫자가 `0→1→2`로 실시간 갱신됐다. 이전에 확인된 `1` 고정 현상은 세트 승수를 현재 포인트로 오인한 표시 계산 문제였다.
- OK — 데스크톱 입력 화면과 점수판에서 앱 전체화면 버튼이 노출되지 않았다.
- OK — 390×844 viewport에서 점수판의 선수명·현재 점수·세트 strip·`점수 입력으로 돌아가기` 배치와 overflow를 확인했다.
- OK — 점수판 전환 후 입력 복귀 동작과 현재 점수 유지 흐름을 확인했다.

## 잔여 위험

- 실제 iOS·Android 브라우저의 Fullscreen API 거부·해제 및 wake lock 동작은 인앱 브라우저 viewport 검증으로 대체할 수 없다. 모바일 대상 판정과 API 지원 조합은 Stage 2 순수 테스트로 검증했으며, 실기기 차이는 배포 환경에서 확인해야 한다.
- Stage 3 재현은 로컬 Supabase와 두 인앱 브라우저 탭을 사용했다. 외부 호스팅 Supabase의 네트워크 단절·재접속 환경은 기존 Realtime lifecycle 및 recovery 테스트 범위로 남는다.

## 다음 단계 영향

- Stage 3 구현과 통합 검증이 완료되어 최종 보고서·PR 준비 단계로 진행할 수 있다.
- 최종 보고서에는 점수판 포인트 표시 수정, 두 세션 실시간 반영, 전체 자동 검증 결과와 실기기 Fullscreen 잔여 위험을 함께 기록한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Task #72 최종 보고서 작성 및 PR 준비 단계로 진행한다.
