GitHub Issue: [#83](https://github.com/kdm1jkm/ttscore/issues/83)
구현계획서: [`task_83_impl.md`](../plans/task_83_impl.md)
Stage: 1

## 단계 목적

메인 화면에서 이름을 제출해도 경기방·방 번호·접근 코드·DB 레코드를 만들지 않고, 고정된 `/create` 설정 단계로 진입하도록 변경했다. 설정 중에는 경기 방식, 점수 기록, 핸디, 참가자, 대진 방식과 셔플을 클라이언트 임시 상태로만 관리하고, 실제 경기방 생성과 공유·실시간 기능은 다음 단계로 미뤘다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/new-room-form.tsx` | 이름을 정제한 뒤 방 생성 액션 대신 `/create`로 이동하도록 변경하고 설정 진입 pending UI를 추가했다. |
| `src/app/actions/room-form.ts` | `/create`의 초기 이름 처리에 재사용할 `sanitizeRoomName`을 분리해 입력 정제를 유지했다. |
| `src/app/create/page.tsx` | 방 코드 없는 고정 `/create` 서버 페이지를 추가하고 검색 이름을 정제하며 검색 엔진 색인을 차단했다. |
| `src/app/create/create-room-draft.ts` | 방 코드·저장 키 없이 설정과 참가자를 담는 임시 상태 모델을 추가했다. |
| `src/app/create/create-room-setup.tsx` | 경기 설정, 참가자 추가·이동·삭제, 핸디, 대진 선택과 셔플을 로컬 상태로 관리하는 설정 UI를 추가했다. |
| `tests/create-room-flow.test.ts` | 메인 폼의 `/create` 이동, 생성 액션 미호출, 방 코드 없는 임시 상태 경계를 정적 검증한다. |
| `mydocs/working/task_83_stage1.md` | Stage 1 구현·검증·잔여 위험을 기록한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 대상은 해당 없다. 기존 `/r/[roomCode]` 경기방 동작과 기존 방 생성 액션은 보존했으며, 메인 화면의 제출 시점만 미생성 설정 단계 진입으로 변경했다. 기존 방 전용 컨트롤 중 저장과 무관한 표시·입력 컴포넌트만 재사용했다.

## 검증 결과

실행 명령:

```powershell
rg -n -- "roomCode|shareUrl|realtime|createRoom|addMember|updateRoom|generateSchedule" src/app/new-room-form.tsx src/app/actions src/app
pnpm test -- room-form
git diff --check
biome check
pnpm build
```

결과:

- `rg`: 기존 `/r/[roomCode]` 전용 액션·실시간 코드가 기존 경계에 남아 있음을 확인했고, 신규 정적 테스트가 `/create` 경로의 생성 액션·공유·실시간 연결 미사용을 별도로 검증했다.
- `pnpm test -- room-form`: 전체 265개 테스트 통과.
- `git diff --check`: 통과.
- `biome check`: 211개 파일 검사 및 통과.
- `pnpm build`: Next.js 16.2.10 production build와 TypeScript 검사 통과. 빌드 라우트에 `ƒ /create`가 생성되었다.

검증을 위해 lockfile 기준 의존성을 설치했으며, 애플리케이션 소스와 lockfile은 변경하지 않았다.

## 잔여 위험

- `경기 시작`은 아직 비활성 상태이며, Stage 2에서 최종 설정을 서버에서 재검증하고 단일 생성 경로로 연결해야 한다.
- 미생성 임시 상태는 새로고침이나 화면 이탈 시 보존하지 않는 범위이며, 현재 화면 내 입력 변경만 보존한다.
- 설정 UI가 재사용하는 일부 입력 컴포넌트의 파일 경로는 기존 `/r/[roomCode]` 아래에 있으나, 해당 컴포넌트는 표시·입력만 수행하고 생성 전 서버 mutation·DB·Realtime을 호출하지 않는다.

## 다음 단계 영향

- Stage 2는 `CreateRoomDraft`의 이름·설정·참가자·대진 상태를 최종 생성 서버 액션의 입력으로 연결해야 한다.
- Stage 2 서버 경로는 클라이언트 임시 식별자와 상태를 신뢰하지 않고 이름·참가자·설정·대진을 다시 검증해야 한다.
- 성공 시에만 방 코드가 발급되고 `/r/[roomCode]`로 이동하도록 하며, 실패 시 불완전한 공유 경기방을 남기지 않아야 한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 최종 생성 서버 경로 구현으로 진행한다.
