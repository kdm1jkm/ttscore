# Task #128 Stage 5 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)
구현계획서: [`task_128_impl.md`](../plans/task_128_impl.md)
Stage: 5

## 단계 목적

`/r/[roomCode]` 아래의 모든 화면이 동일한 Zustand room snapshot과 하나의 Realtime 구독을 사용하도록 경계를 통합한다. 방 진입 시 layout에서 초기 snapshot을 읽고, 내부 route 이동에서는 DB를 다시 읽지 않으며, 방 범위를 벗어나거나 다른 방으로 이동할 때 provider cleanup으로 구독을 취소한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/layout.tsx` | 방 초기 snapshot을 읽고 roomCode keyed provider로 하위 route를 감싼다. |
| `src/app/r/[roomCode]/_live/room-live-provider.tsx` | room store 생성, snapshot 교체, 단일 Realtime 구독과 unmount cleanup을 소유한다. |
| `src/app/r/[roomCode]/_live/room-live-state.ts` | provider context의 Zustand room live state hook으로 단순화한다. |
| `src/app/r/[roomCode]/_room/*` | 방 화면이 server props가 아닌 provider snapshot을 읽도록 변경한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/*` | 경기 route를 provider snapshot 기반 client route로 전환하고 별도 Realtime 구독을 제거한다. |
| `src/app/r/[roomCode]/[tab]/page.tsx`, `[...roomRest]/page.tsx` | 내부 route의 snapshot/room DB 재조회를 제거한다. |
| `docs/architecture.md` | `/r/[roomCode]` layout/provider 및 Zustand snapshot 경계를 문서화한다. |
| `tests/architecture/client-component-boundaries.test.ts`, `tests/ui/room-access-ui.test.ts` | 단일 provider 구독, route DB 재조회 제거, client boundary를 회귀 검증한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이다. 기존 RoomLiveStore의 provisional·authoritative·rejected 상태 모델과 `RoomSnapshot` 전체 구조는 유지하고, 구독 소유 위치와 route 데이터 공급 경계만 변경했다. 경기 입력의 사용자 접근 제어·서버 mutation 호출·화면 동작은 유지했다.

## 검증 결과

실행 명령:

```powershell
corepack pnpm lint
node_modules/.bin/tsc.CMD --noEmit
corepack pnpm test
corepack pnpm build
git diff --check
```

결과:

- OK — `corepack pnpm lint`: 230개 파일 검사 통과.
- OK — `node_modules/.bin/tsc.CMD --noEmit`: TypeScript 오류 없음.
- OK — `corepack pnpm test`: 340 pass / 0 fail.
- OK — `corepack pnpm build`: Next.js 16.2.10 production build 성공.
- OK — `git diff --check`: whitespace 오류 없음.
- OK — 정적 client boundary·room access 테스트가 setup phase 포함 provider 구독, 경기 route의 별도 구독 제거, 내부 route DB 조회 제거를 확인했다.

## 잔여 위험

- 실제 브라우저에서 다른 roomCode 및 `/r` 바깥으로 이동할 때 Supabase channel 제거 호출까지 확인하는 수동 시나리오는 이번 Stage에서 다시 실행하지 않았다. provider unmount와 adapter의 기존 cleanup 계약을 정적 검사 및 lifecycle 테스트로 확인했다.
- layout의 `router.refresh()`는 의도적으로 새 DB snapshot을 받아 provider store를 교체한다. Realtime 재연결 자체는 DB를 읽지 않는다.

## 다음 단계 영향

- Stage 5에서 구현·검증한 소스와 문서를 최종 보고서에 반영하고, 기존 PR #131의 head를 갱신한다.
- PR 게시 후에는 최신 head에 대한 작업지시자 merge 승인을 별도로 받는다.

## 승인 요청

- Stage 5 산출물과 검증 결과를 승인하면 최종 보고서 갱신 및 PR #131 업데이트 단계로 진행한다.
