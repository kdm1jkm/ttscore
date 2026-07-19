# 단계 보고서

GitHub Issue: [#83](https://github.com/kdm1jkm/ttscore/issues/83)
구현계획서: [`task_83_impl.md`](../plans/task_83_impl.md)
Stage: 3

## 단계 목적

실제 경기방이 생성된 뒤에만 공유 URL·QR·방 코드 기반 선호도·실시간 채널·경기 탭·전체화면이 활성화되도록 생성 전후 UI 경계를 적용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_room/room-page-header.tsx` | setup phase에서는 공유 버튼을 렌더링하지 않도록 조건 강화 |
| `src/app/r/[roomCode]/_room/room-client.tsx` | setup phase의 실시간·정렬 선호도·전체화면·fullscreen status view 초기화 차단 |
| `src/app/r/[roomCode]/_live/room-live-state.ts` | `enabled` 옵션으로 setup phase의 실시간 구독 생략 |
| `src/app/r/[roomCode]/_room/use-room-sort-preferences.ts` | 생성 전 방 코드 기반 localStorage 읽기·쓰기를 생략 |
| `src/lib/use-fullscreen-wake-lock.ts` | 비활성 상태에서 전체화면 감시·F11·화면 깨움 잠금 초기화 생략 |
| `tests/room-access-ui.test.ts` | setup phase의 공유·실시간·정렬 선호도·전체화면 경계 회귀 검증 |
| `mydocs/working/task_83_stage3.md` | Stage 3 완료 보고서 |

## 본문 변경 정도 / 본문 무손실 여부

문서 본문 변경은 없으며 해당 없음이다. 기존 `/create` 흐름의 `RoomClient`·공유 URL·실시간 미사용 경계는 유지했고, 기존 실제 경기방과 경기 입력 화면은 기본 활성 동작을 보존했다.

## 검증 결과

실행 명령:

```powershell
rg -n -- "RoomShare|shareUrls|shareUrl|useRoomLiveState|realtime|roomCode|RoomTabSwitcher|전체화면" src/app tests
pnpm test -- room-access-ui room-tabs room-realtime-lifecycle room-realtime-mutations
node --test tests/room-access-ui.test.ts tests/create-room-flow.test.ts tests/room-realtime-lifecycle.test.ts tests/room-realtime-mutations.test.ts tests/room-live-model.test.ts tests/room-view-preferences.test.ts
node_modules/.bin/biome.CMD check src/app/r/[roomCode]/_live/room-live-state.ts src/app/r/[roomCode]/_room/room-client.tsx src/app/r/[roomCode]/_room/room-page-header.tsx src/app/r/[roomCode]/_room/use-room-sort-preferences.ts src/lib/use-fullscreen-wake-lock.ts tests/room-access-ui.test.ts
pnpm build
git diff --check
```

결과:

- OK — 생성 전 `/create` 흐름에는 `RoomClient`, 공유 URL, 실시간 사용이 없음을 기존 테스트로 확인했다.
- OK — Stage 3 관련 테스트 20개와 전체 테스트 270개가 통과했다.
- OK — Biome 검사와 `git diff --check`가 통과했다.
- OK — Next.js 16.2.10 production build 및 TypeScript 검사가 통과했고 `/create`, `/r/[roomCode]` 라우트가 생성됐다.
- OK — 검증 중 시작한 로컬 서버는 없으며 실행 상태를 남기지 않았다.

## 잔여 위험

- 실제 브라우저에서 메인 → `/create` → `경기 시작` → `/r/[roomCode]` 이동과 공유·QR·실시간 표시를 확인하는 수동 시나리오는 Stage 4에서 수행한다.
- 기존 setup 경기방을 새로고침한 뒤 대진을 생성하는 실사용 흐름은 Stage 4 통합 시나리오에서 확인한다.

## 다음 단계 영향

- Stage 4는 전체 자동 검증과 수동 시나리오를 실행하고, 생성 전 DB·공유 코드·실시간 연결 부재 및 생성 후 실제 공유·경기 진행을 확인한다.
- Stage 3에서 실제 경기방에는 기존처럼 실시간·방 코드 기반 기능이 기본 활성화되어 있다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 검토하고 승인하면 Stage 4 통합 검증으로 진행한다.
