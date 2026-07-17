# Task #72 Stage 2 완료 보고서

GitHub Issue: [#72](https://github.com/kdm1jkm/ttscore/issues/72)
구현계획서: [`task_72_impl.md`](../plans/task_72_impl.md)
Stage: 2

## 단계 목적

편집 가능한 세부점수 화면에 URL·접근 권한·실시간 구독을 바꾸지 않는 로컬 점수판 표시 상태를 추가하고, 터치 중심 모바일 환경의 점수판에서만 Fullscreen API와 화면 깨우기를 제공하는 단계다. 점수판 전환과 전체화면 전환을 독립적으로 구현하고 기존 `useMatchScoreSync` 상태를 그대로 재사용했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/lib/use-scoreboard-fullscreen.ts` | 모바일 판정, 점수판이 소유한 Fullscreen API 진입·해제, `fullscreenchange`, visibility와 wake lock 수명주기를 관리하는 192줄 훅을 추가했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | `input`/`scoreboard` 로컬 표시 상태와 점수판 전환·복귀를 추가하고 기존 세트·실시간 상태를 읽기 전용 점수판에 연결했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | `점수판으로 전환`, `점수 입력으로 돌아가기` 텍스트 동작과 모바일 점수판 전용 전체화면 보조 버튼을 추가했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 기존 읽기 전용 표현이 일반 `view` 복귀와 편집자의 점수판 복귀·전체화면 조작을 선택적으로 받을 수 있게 했다. |
| `tests/scoreboard-fullscreen.test.ts` | coarse pointer, hover 없음, Fullscreen API 지원을 모두 요구하는 순수 모바일 판정 테스트 34줄을 추가했다. |
| `tests/room-access-ui.test.ts` | 세부점수 편집에만 점수판 상태가 있고 `view`·승자 입력에는 노출되지 않는 source contract를 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 점수 저장·실시간 구독·복구·세트 상태·좌우 교체 선호·접근 권한·URL은 변경하지 않았다. `MatchInputClient`의 기존 `sets`와 `useMatchScoreSync`를 입력 화면과 점수판의 단일 진실 원천으로 사용했다.

`frontend-design` 기준에 따라 기존 TTScore 색상 토큰·폰트·카드·큰 세트 점수 위계를 유지했다. 입력과 점수판의 목적이 혼동되지 않도록 두 상태 전환은 아이콘이 아닌 `점수판으로 전환`, `점수 입력으로 돌아가기` 텍스트로 제공하고 전체화면만 모바일 점수판의 작은 보조 아이콘으로 배치했다.

## 검증 결과

실행 명령:

```bash
pnpm test -- tests/scoreboard-fullscreen.test.ts tests/room-access-ui.test.ts tests/match-score-sync-model.test.ts tests/match-input-sets-model.test.ts
rg -n 'F11|preventDefault' src/lib/use-scoreboard-fullscreen.ts 'src/app/r/[roomCode]'
rg -n 'requestFullscreen|exitFullscreen|fullscreenElement|fullscreenchange|wakeLock' src
pnpm lint
pnpm build
git diff --check
```

결과:

- OK — 전체 233개 테스트가 233 passed, 0 failed로 통과했다. 모바일 점수판 전체화면 판정과 편집 전용 점수판 source contract가 포함된다.
- OK — `pnpm lint`가 200개 파일을 검사해 수정 없이 통과했다.
- OK — `pnpm build`가 Next.js 16.2.10 production 컴파일, TypeScript, 페이지 데이터와 정적 페이지 생성을 모두 통과했다.
- OK — `F11` 검색은 빈 출력이다. `preventDefault` 1건은 기존 참가자 추가 form 제출 처리이며 전체화면과 무관하다.
- OK — Fullscreen API와 wake lock 검색은 `use-scoreboard-fullscreen.ts`와 점수판 복귀 연결에만 일치한다.
- OK — 점수판 전환 함수는 `setViewMode("scoreboard")`만 호출하고 Fullscreen API를 호출하지 않는다.
- OK — 전체화면 요청 실패는 훅 내부에서 점수판 표시 상태를 변경하지 않고, 복귀·원격 완료·unmount 시 점수판이 소유한 전체화면만 정리한다.
- OK — `git diff --check`가 경고 없이 통과했다.
- PARTIAL — 인앱 브라우저에서 로컬 Next.js 홈 렌더링과 경기방 생성 UI를 확인했다. 최초에는 공유 Supabase 스택이 중지돼 저장이 실패했으며, 이후 동일 `.env.local`의 공유 스택을 정상 기동했다. 브라우저 세션 정리 후였으므로 실제 세부점수·점수판 화면과 두 세션 실시간 반영은 Stage 3 통합 검증으로 이월한다.
- OK — 검증에 사용한 Next.js 개발 서버와 잔여 Node 프로세스는 종료했다. 공유 Supabase 스택만 Stage 3 검증을 위해 실행 상태로 유지했다.

## 잔여 위험

- 실제 모바일 브라우저의 Fullscreen API 지원·거부·해제와 wake lock 동작은 자동 테스트가 대체할 수 없다.
- 터치 노트북이 `(pointer: coarse)`와 `(hover: none)`을 함께 보고하면 모바일 대상에 포함될 수 있다.
- 실제 세부점수 점수판의 320px, 모바일 가로, 데스크톱 레이아웃과 두 브라우저 실시간 반영은 Stage 3에서 공유 Supabase 스택을 사용해 확인해야 한다.

## 다음 단계 영향

- Stage 3 시작 시 공유 Supabase 스택 상태를 확인하고 새 인앱 브라우저 세션에서 검증용 상세점수 경기방을 생성한다.
- 편집 세션에서 `점수판으로 전환`이 Fullscreen API 없이 표시만 바꾸는지, 다른 세션 점수가 즉시 반영되는지, 복귀 후 최신 상태로 편집되는지 확인한다.
- 데스크톱에서는 전체화면 버튼이 숨겨지고, 모바일 viewport와 API 지원 조건에서만 버튼이 나타나는지 확인한다. 지원되지 않는 브라우저는 버튼 미노출과 점수판 유지로 판단한다.
- Stage 3 종료 시 개발 서버를 종료하고 필요하면 공유 Supabase 스택도 정리한다.

## 승인 요청

- Stage 2 산출물과 자동·production 검증 결과, 실제 기능 화면 검증을 Stage 3로 이월한 잔여 위험을 승인하면 Stage 3 — 실시간·반응형 통합 검증으로 진행한다.
