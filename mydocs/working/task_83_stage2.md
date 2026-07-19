# 단계 보고서

GitHub Issue: [#83](https://github.com/kdm1jkm/ttscore/issues/83)
구현계획서: [`task_83_impl.md`](../plans/task_83_impl.md)
Stage: 2

## 단계 목적

미생성 설정 화면에서 입력한 최종 설정을 `경기 시작` 시점에만 서버에서 검증하고, 참가자·대진·접근 코드를 포함한 경기방 문서를 한 번의 생성 경로로 저장한 뒤 실제 경기방 URL로 이동한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/actions/room-create-form.ts` | 최종 draft JSON의 서버 스키마 검증, 이름·참가자·대진 옵션 정규화, room code 주입 차단 |
| `src/app/actions/rooms.ts` | rate limit과 서버 검증을 거치는 `createRoomWithSetupAction` 추가, 성공 시 `/r/[roomCode]` redirect |
| `src/app/create/create-room-setup.tsx` | `useActionState` 기반 pending/error UI와 최종 draft 제출 폼 연결 |
| `src/server/room-application-service.ts` | 서버 생성 ID, 참가자, round-robin 대진을 최종 문서에 포함하고 `RoomDocumentStore.insert` 한 번으로 저장 |
| `tests/room-application-service.test.ts` | 원자적 생성 결과, 접근 코드 2개, 저장 호출 횟수, 입력 인원 검증 테스트 |
| `tests/room-form.test.ts` | draft 정규화·클라이언트 ID 제거·room code 주입 거부 테스트 |
| `tests/create-room-flow.test.ts` | `/create` 설정 화면과 최종 서버 액션 연결 정적 검증 |
| `mydocs/working/task_83_stage2.md` | Stage 2 완료 보고서 |

## 본문 변경 정도 / 본문 무손실 여부

문서 본문 변경은 없으며 해당 없음이다. 기존 `createRoom({ name })` 호출과 이미 생성된 setup 경기방의 mutation 경로는 유지했고, 최종 draft 제출 경로만 참가자·대진을 포함하도록 확장했다.

## 검증 결과

실행 명령:

```powershell
pnpm test -- room-application-service room-form
pnpm test
git diff --check
node_modules/.bin/biome.CMD check src/app/actions/room-create-form.ts src/app/actions/rooms.ts src/app/create/create-room-setup.tsx src/server/room-application-service.ts tests/room-application-service.test.ts tests/room-form.test.ts tests/create-room-flow.test.ts
pnpm build
```

결과:

- OK — 전체 테스트 269개 통과.
- OK — Stage 2 대상 Biome 검사 통과.
- OK — `git diff --check` 통과.
- OK — Next.js 16.2.10 production build 및 TypeScript 검사 통과, `/create` 라우트 확인.
- OK — 잘못된 draft는 저장 전에 거부되고, 최종 생성 테스트에서 `insert` 1회·`replace` 0회가 확인됨.

## 잔여 위험

- 실제 브라우저에서 `경기 시작` 후 redirect와 생성 이후 공유·실시간 UI의 수동 확인은 Stage 4에서 수행한다.
- 생성 이후 UI의 공유 버튼·QR·실시간 연결 경계는 Stage 3 범위로 남아 있다.

## 다음 단계 영향

- Stage 3은 성공 redirect 후 `/r/[roomCode]`에서만 공유 URL·QR·실시간·방 코드 기반 UI가 활성화되는지 이어서 점검한다.
- Stage 2에서 서버가 생성한 회원 ID와 대진 문서 구조를 생성 이후 화면이 그대로 읽을 수 있다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 검토하고 승인하면 Stage 3으로 진행한다.
