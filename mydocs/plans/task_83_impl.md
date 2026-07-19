# Task #83 구현계획서 — 설정 완료 시점까지 경기방 생성과 공유 UI 노출을 지연

수행계획서: [`task_83.md`](task_83.md)
GitHub Issue: [#83](https://github.com/kdm1jkm/ttscore/issues/83)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 미생성 설정 흐름과 URL 경계 구현 | 미생성 설정 클라이언트 흐름, 임시 상태 모델, Stage 1 보고서 | 미생성 단계 URL에 방 코드가 없고 서버 mutation·DB·실시간 연결이 호출되지 않는지 확인 |
| 2 | 경기 시작 시점의 경기방 생성 구현 | 최종 생성 서버 액션·서비스·테스트, Stage 2 보고서 | 설정·참가자·대진을 한 번의 생성 경로로 검증하고 경기방 URL로 이동하는지 확인 |
| 3 | 생성 이후 UI와 실시간 경계 적용 | 공유·메타데이터·실시간·방 코드 기반 UI 보정, Stage 3 보고서 | 공유 URL·QR·탭·실시간 연결이 생성 이후에만 나타나고 기존 경기방이 유지되는지 확인 |
| 4 | 통합 검증과 릴리스 전 정리 | 통합 검증 결과, Stage 4 보고서 | `pnpm lint`, `pnpm test`, `pnpm build`, 수동 시나리오와 clean 상태 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 따른다. 이번 구현은 제품 코드와 테스트를 변경하며, 공식 제품 문서 생성·이동·수정은 수행하지 않는다. 단계별 완료 보고서는 Hyper-Waterfall 작업 산출물로 `mydocs/working/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 단계별 완료 보고 | `mydocs/working/` | `mydocs/working/task_83_stage{N}.md` | OK | 각 Stage의 소스 변경 및 검증 결과와 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_83_report.md` | OK | 모든 Stage 승인 후 최종 보고 절차에서 작성 |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 이번 task의 제품 문서 변경은 범위 밖 |

## Stage 1 — 미생성 설정 흐름과 URL 경계 구현

### 산출물

신규:

- 미생성 설정 화면 또는 흐름 컴포넌트
- 미생성 설정 입력·임시 상태 모델
- 관련 입력·상태 테스트
- `mydocs/working/task_83_stage1.md`

수정 예상:

- `src/app/new-room-form.tsx`
- `src/app/actions/room-form.ts`
- 설정 UI에서 재사용할 공통 입력·표시 컴포넌트
- 관련 테스트 파일

### 변경 내용

- 메인 화면에서 이름 제출 시 방 코드나 접근 코드를 만들지 않고 미생성 설정 화면으로 전환한다.
- 미생성 설정 화면의 주소에는 방 코드를 포함하지 않는다. 경로 세그먼트뿐 아니라 쿼리와 해시에도 방 코드·접근 코드를 넣지 않는다.
- 방 이름, 경기 방식, 세부 점수, 핸디, 참가자, 대진 방식과 셔플 선택을 클라이언트 임시 상태로 관리한다.
- 임시 상태 변경은 기존 방 mutation 서버 액션과 분리하고, 설정 중에는 `RoomApplicationService`, Supabase 저장소, 실시간 채널을 호출하지 않는다.
- 기존 설정 UI의 라벨·검증·참가자 관리 의미를 재사용하되, 저장 대상이 방 코드인지 임시 상태인지 컴포넌트 경계에서 분명하게 만든다.
- 새로고침이나 미생성 화면 이탈 후 상태 보존은 이번 task의 대상에서 제외하고, 사용자가 다시 메인 화면에서 시작할 수 있는 정상 흐름을 제공한다.

### 검증

```powershell
rg -n -- "roomCode|shareUrl|realtime|createRoom|addMember|updateRoom|generateSchedule" src/app/new-room-form.tsx src/app/actions src/app
pnpm test -- room-form
git diff --check
```

- 메인 제출 시 실제 경기방 경로로 이동하지 않는다.
- 미생성 단계 URL의 경로·쿼리·해시에 방 코드가 없다.
- 임시 설정 조작이 방 생성·접근 코드 발급·DB 저장·실시간 연결로 이어지지 않는다.
- 참가자와 설정 입력이 새로고침 전까지 화면 내에서 일관되게 유지된다.

### 커밋

```text
Task #83 Stage 1: 미생성 설정 흐름과 URL 경계 구현
```

## Stage 2 — 경기 시작 시점의 경기방 생성 구현

### 산출물

수정 예상:

- `src/app/actions/rooms.ts`
- `src/app/actions/room-form.ts`
- `src/server/rooms.ts`
- `src/server/room-application-service.ts`
- 관련 저장소 타입과 도메인 생성 로직
- `tests/room-application-service.test.ts`
- 최종 생성 액션·흐름 테스트
- `mydocs/working/task_83_stage2.md`

### 변경 내용

- 미생성 설정의 최종 입력을 받는 경기 시작 서버 액션을 추가한다.
- 서버에서 방 이름, 경기 설정, 참가자, 대진 옵션을 다시 검증하고 클라이언트가 전달한 식별자·상태를 신뢰하지 않는다.
- 방 문서, 접근 코드, 대진을 하나의 최종 생성 경로에서 구성하고 기존 `RoomDocumentStore.insert`와 Supabase 생성 RPC 계약을 활용한다.
- 설정 단계에서 참가자별 mutation을 반복한 뒤 대진을 만드는 방식 대신, 최종 문서에 검증된 참가자와 생성된 대진을 포함해 최초 저장한다.
- 경기 시작 성공 시 발급된 편집 코드로 실제 경기방 URL에 redirect하고, 실패 시 공유 가능한 불완전 경기방을 남기지 않는다.
- 기존 `createRoom`과 이미 생성된 `setup` 경기방을 읽고 수정하는 동작은 호환성을 유지한다.
- 클라이언트의 pending 상태와 서버 rate limit을 유지해 정상적인 중복 클릭을 막고, 서비스 테스트에서는 최종 생성 경로의 저장 호출 횟수와 결과를 확인한다.

### 검증

```powershell
pnpm test -- room-application-service room-form
pnpm test
git diff --check
```

- 최종 생성 성공 시 저장소 insert와 접근 코드 발급이 수행되고 실제 경기방 코드가 반환된다.
- 최종 생성 전에는 저장소 insert가 호출되지 않는다.
- 참가자·설정·대진이 최종 경기방 문서에 함께 반영된다.
- 잘못된 입력과 생성 실패가 사용자 오류로 처리되고 불완전 공유 링크를 만들지 않는다.
- 기존 경기방 생성·접근 코드·문서 읽기 테스트가 통과한다.

### 커밋

```text
Task #83 Stage 2: 경기 시작 시점의 경기방 생성 구현
```

## Stage 3 — 생성 이후 UI와 실시간 경계 적용

### 산출물

수정 예상:

- `src/app/r/[roomCode]/page.tsx`
- `src/app/r/[roomCode]/_room/room-client.tsx`
- `src/app/r/[roomCode]/_room/room-page-header.tsx`
- `src/app/r/[roomCode]/_room/room-share.tsx`
- `src/app/r/[roomCode]/_live/room-live-state.ts`
- 방 탭·정렬·전체화면·방 코드 기반 선호도 관련 파일
- `tests/room-access-ui.test.ts`
- 관련 페이지·실시간 회귀 테스트
- `mydocs/working/task_83_stage3.md`

### 변경 내용

- 미생성 설정 흐름이 `RoomClient`와 `useRoomLiveState`를 사용하지 않도록 경계를 유지한다.
- 공유 URL·QR·편집/읽기 전용 링크는 실제 방 스냅샷과 공유 URL이 존재할 때만 표시한다.
- 방 코드와 공유 URL을 전제로 하는 canonical, Open Graph, Twitter metadata는 실제 경기방 라우트에서만 생성한다.
- 실제 경기방 생성 이후에만 실시간 채널 구독, 방 코드 기반 정렬·화면 선호도, 경기 현황·경기 탭·전체화면을 초기화한다.
- 설정 단계에서 유지해야 하는 이름·경기 설정·참가자·대진 옵션 UI와 생성 이후에만 나타나야 하는 공유·경기 진행 UI를 구분한다.
- 기존 `/r/[roomCode]` 편집 링크, 읽기 전용 링크, 경기 결과·실시간 갱신 동작은 그대로 유지한다.

### 검증

```powershell
rg -n -- "RoomShare|shareUrls|shareUrl|useRoomLiveState|realtime|roomCode|RoomTabSwitcher|전체화면" src/app tests
pnpm test -- room-access-ui room-tabs room-realtime-lifecycle room-realtime-mutations
git diff --check
```

- 미생성 단계에서 공유 버튼·QR·방 코드·실시간 연결이 렌더링되지 않는다.
- 실제 경기방 URL로 이동한 뒤 공유 버튼·QR과 실시간 현황이 렌더링된다.
- 기존 편집·읽기 전용 공유 URL의 접근 권한이 변하지 않는다.
- 방 코드 기반 로컬 선호도와 경기 탭·전체화면이 실제 경기방에서만 작동한다.
- 기존 metadata와 경기 진행 회귀 테스트가 통과한다.

### 커밋

```text
Task #83 Stage 3: 경기방 생성 이후 UI와 실시간 경계 적용
```

## Stage 4 — 통합 검증과 릴리스 전 정리

### 산출물

신규:

- `mydocs/working/task_83_stage4.md`

수정:

- 승인된 범위 안에서 통합 검증을 통해 발견한 최소 보정 파일만 수정한다.
- 범위 밖 변경이 필요하면 Stage 4를 완료하지 않고 구현계획서 보정 승인을 요청한다.

### 변경 내용

- 메인 화면에서 이름을 제출하고 미생성 설정을 구성한 뒤 경기 시작하는 전체 시나리오를 확인한다.
- 미생성 단계 URL에 방 코드가 없는지, 설정 중 DB·공유 코드·실시간 연결이 생기지 않는지 확인한다.
- 경기 시작 후 실제 URL 이동, 방 문서·대진 생성, 공유 URL·QR, 실시간 현황을 확인한다.
- 기존에 생성된 경기방의 편집·읽기 전용 링크와 경기 입력·결과 집계를 확인한다.
- 검증 후 로컬 개발 서버와 운영 서버를 남겨 두지 않는다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

수동 시나리오:

1. 메인 화면에서 이름을 제출한다.
2. URL에 방 코드가 없는 미생성 설정 단계에서 경기 설정과 참가자를 입력한다.
3. 설정 단계에서 공유 URL·QR·경기 탭·실시간 연결이 없는지 확인한다.
4. `경기 시작`을 누르고 방 코드가 포함된 실제 경기방 URL로 이동하는지 확인한다.
5. 실제 경기방에서 공유 URL·QR, 실시간 현황, 경기 입력을 확인한다.
6. 기존 경기방 URL로 편집·읽기 전용 접근과 결과 조회를 확인한다.

- 자동 검증과 수동 시나리오가 모두 통과해야 Stage 4를 완료한다.
- 실패한 검증은 보고서와 커밋에 성공으로 기록하지 않는다.

### 커밋

```text
Task #83 Stage 4: 통합 검증과 단계 보고서 정리
```

## 검증

- 각 Stage의 검증 명령은 해당 Stage 보고서 작성 전에 실행한다.
- 각 Stage 완료 시 `task-stage-report` 절차로 보고서를 작성하고 소스 변경과 같은 Stage 커밋에 포함한다.
- Stage 승인 없이 다음 Stage의 소스 수정·검증을 시작하지 않는다.
- 구현계획서 범위를 벗어난 공식 문서·DB schema·인증 변경이 필요하면 작업지시자에게 보정 승인을 요청한다.
- 모든 자동 검증과 수동 시나리오가 끝난 뒤 최종 결과 보고와 PR 절차는 `task-final-report`로 진행한다.
- 로컬 서버는 검증 후 종료하고 작업 완료 상태로 남겨 두지 않는다.

## 단계 의존성

- Stage 2는 Stage 1 소스 변경과 Stage 1 보고서가 승인된 뒤 시작한다.
- Stage 3은 Stage 2의 최종 생성 경로와 Stage 2 보고서가 승인된 뒤 시작한다.
- Stage 4는 Stage 3의 UI·실시간 경계와 Stage 3 보고서가 승인된 뒤 시작한다.
- 최종 결과 보고와 PR 게시 절차는 Stage 4 보고서 승인 뒤 진행한다.

## 위험과 대응

- **미생성 URL에 방 코드가 섞이는 문제**: 라우트·쿼리·해시·클라이언트 저장 키에 방 코드가 전파되지 않도록 미생성 흐름과 실제 경기방 라우트를 분리하고 URL 테스트를 둔다.
- **설정 UI의 서버 mutation 잔존**: 설정 컴포넌트의 임시 상태 callback과 기존 방 mutation callback을 분리하고, 생성 전 저장소 호출 검증을 둔다.
- **최종 생성 중 불완전 저장**: 최종 문서를 서버에서 검증한 뒤 하나의 insert 경로로 저장하고, 실패 테스트에서 공유 코드와 방 레코드 잔존 여부를 확인한다.
- **기존 경기방 회귀**: 기존 `/r/[roomCode]` 접근·공유·실시간·경기 입력 테스트를 통합 검증에 포함한다.
- **중복 제출**: pending 비활성화와 기존 rate limit을 유지하고, 서비스 생성 호출의 정상 경로를 단일 요청 기준으로 검증한다.
- **새로고침 상태 손실 오해**: 미생성 임시 상태는 새로고침 보존 대상이 아님을 UI와 계획 범위에 명시한다.

## 승인 요청 사항

- 위 4개 Stage의 순서와 각 Stage의 구현·검증 범위
- 미생성 단계 URL에 방 코드·접근 코드가 경로·쿼리·해시 어디에도 포함되지 않는 설계
- `경기 시작` 시 최종 설정과 대진을 검증한 뒤 경기방을 생성하는 서버 경로
- 각 Stage 승인 후 다음 Stage로 진행하고, Stage 산출물과 완료 보고서를 같은 커밋에 포함하는 방식

승인되면 Stage 1 구현을 시작한다.
## 추가 라우팅 결정

앞선 Stage 설명의 URL 경계를 다음처럼 구체화한다.

- Stage 1의 미생성 설정 진입 경로는 고정된 `/create`로 구현한다.
- `/create`에는 경로 세그먼트·쿼리·해시·라우트 파라미터 어느 곳에도 room code가 없으며, 미생성 임시 상태·props·저장 키에도 room code 개념을 포함하지 않는다.
- `/r/[roomCode]`는 경기 시작 서버 액션이 방 코드와 실제 경기방을 생성한 뒤 redirect하는 최종 화면 전용 경로다.
- Stage 1 URL 테스트는 `/create`에서 room code가 전혀 나타나지 않는지 확인하고, Stage 2 성공 시에만 `/r/[roomCode]`로 이동하는지 확인한다.
