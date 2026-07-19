# 단계 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)
구현계획서: [`task_128_impl.md`](../plans/task_128_impl.md)
Stage: 3

## 단계 목적

direct Broadcast의 provisional delta·authoritative snapshot·rejected 이벤트를 브라우저 클라이언트가 즉시 반영하도록 live 상태 모델과 Supabase adapter를 변경했다. provisional 변경은 pending mutation으로 관리하고, 저장 성공 시 authoritative 전체 mutable snapshot으로 확정하며, 거절 시 optimistic 변경을 제거한다. Replay와 재연결 후 자동 DB recovery는 제거하고 초기 로드와 전체 새로고침만 DB snapshot 경계로 유지했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_live/room-live-model.ts` | provisional·authoritative·rejected 이벤트의 pending/revision/중복·순서 역전 처리와 room mutable snapshot projection 구현 |
| `src/app/r/[roomCode]/_live/room-live-state.ts` | 이벤트 수신 중심으로 단순화하고 재연결 DB recovery 및 `router.refresh` 경로 제거 |
| `src/app/r/[roomCode]/_live/room-live-store.ts` | 새 live 이벤트 envelope 적용 및 recovery 상태 제거 |
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | 세 종류 Broadcast live 이벤트 포트 계약 적용 |
| `src/app/r/[roomCode]/_live/supabase-room-realtime.ts` | private self Broadcast의 provisional·authoritative·rejected 구독, Replay 설정 제거 |
| `src/app/r/[roomCode]/_room/room-client.tsx` | room live 상태의 recovery callback 제거 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | match 입력의 recovery 전달 제거 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts` | match live 포트를 새 이벤트 계약으로 변경 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts` | match 대상 delta와 canonical snapshot projection 추가 |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | pending live 상태를 통한 즉시 반영과 authoritative 확정 적용 |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx` | winner-only 화면의 live 상태 적용과 recovery 제거 |
| `src/server/rooms.ts` | 서버 공개 타입을 `RoomRealtimeLiveEvent`로 갱신 |
| `tests/domain/match/match-score-sync-model.test.ts` | match delta·snapshot 반영과 대상 필터 회귀 테스트 추가 |
| `tests/domain/room/room-live-model.test.ts` | 중복·순서 역전·rollback·access 필드 보존·새로고침 경계 테스트 추가 |
| `tests/domain/room/room-realtime-lifecycle.test.ts` | 세 Broadcast 이벤트, private/self 설정, Replay 부재 구독 테스트 추가 |
| `tests/ui/room-access-ui.test.ts` | 재연결 시 DB recovery·Replay·refresh 부재 정적 검증 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 단계로 문서 본문 무손실 검토 대상은 없다. 기존 room access·share URL과 접속자별 `access`, `shareUrl`, `shareUrls` 값은 authoritative Broadcast snapshot 적용 시 보존한다. room 및 match 입력의 기존 mutation Server Action은 유지하되, 성공 결과를 DB 재조회하는 대신 Broadcast 이벤트가 화면 상태의 갱신 경로가 되도록 변경했다.

## 검증 결과

실행 명령:

```powershell
corepack pnpm test -- room-realtime-lifecycle room-live-model room-realtime-mutations
corepack pnpm test -- room-access-ui room-realtime-lifecycle
corepack pnpm lint
& 'node_modules/.bin/tsc.CMD' --noEmit
git diff --check
```

결과:

- OK: Stage 3 계획의 두 테스트 명령 모두 전체 테스트 333개 통과, 실패 0개.
- OK: `corepack pnpm lint`가 225개 파일을 검사하고 오류 0개로 종료.
- OK: TypeScript `tsc --noEmit` 통과.
- OK: `git diff --check` 통과.
- 참고: 이 환경에서는 pnpm shim이 Scoop 전역 store의 SQLite index 쓰기 권한을 요구하므로 검증 명령에 `corepack pnpm`을 사용했다. 프로젝트의 `packageManager` 버전인 pnpm 11.7.0으로 실행되며 소스 검증 결과에는 영향을 주지 않는다.

## 잔여 위험

- setup phase에서 room Realtime 구독을 열지 않는 기존 경계는 유지했다. 생성 직후 화면의 통합 동작은 Stage 4에서 확인해야 한다.
- Realtime 재연결 중 누락된 이벤트는 자동 DB 조회로 보정하지 않는다. 사용자가 전체 새로고침할 때 DB snapshot으로 수렴한다.
- authoritative 이벤트마다 전체 mutable room snapshot을 전송하므로 큰 경기방에서는 Broadcast payload와 전송 시간이 증가할 수 있다.
- provisional Broadcast 자체가 실패한 경우 서버는 저장을 계속할 수 있으므로, 해당 클라이언트는 authoritative 이벤트를 받지 못하면 새로고침 전까지 stale 상태일 수 있다.
- pending mutation 식별자 기억은 bounded map으로 제한되어 있으며, 이 단계에서는 이벤트 유실을 위한 자동 recovery를 추가하지 않았다.

## 다음 단계 영향

- Stage 4에서 `docs/architecture.md`를 direct Broadcast·DB SOT·새로고침 복구 경계에 맞게 갱신한다.
- 두 브라우저 세션에서 provisional 즉시 반영, authoritative snapshot 확정, rejected rollback, 새로고침 수렴을 검증한다.
- Stage 3에서는 로컬 Supabase와 브라우저 HTTP smoke 통합 검증을 실행하지 않았다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4 통합 검증 및 아키텍처 문서 인계를 진행한다.
