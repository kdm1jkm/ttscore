# Task #36 구현계획서 — 경기방 편집용·읽기 전용 공유 코드 분리

수행계획서: [`task_36.md`](task_36.md)
GitHub Issue: [#36](https://github.com/kdm1jkm/ttscore/issues/36)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 공유 코드·접근 모델 구축 | 저장소·서비스 접근 해석, 스키마, Stage 1 보고서 | 두 코드 생성·조회·재접속과 스키마 테스트 |
| 2 | 서버 쓰기 권한 강제 | 모든 변경 서비스·서버 액션 경계, Stage 2 보고서 | 읽기 전용 직접 변경 거부와 편집 회귀 테스트 |
| 3 | 권한별 화면·공유 선택 적용 | 읽기 전용 UI, 권한별 공유·QR, Stage 3 보고서 | 화면 경계와 권한별 링크 동작 테스트 |
| 4 | 통합 검증과 최종 결과 정리 | Stage 4·최종 보고서, 오늘할일 완료 갱신 | 전체 테스트·정적 검사·빌드·보안 검토 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 제품·사용자·API 문서는 새로 만들거나 수정하지 않으며, 코드·테스트와 내부 작업 산출물만 변경한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 제품 문서 변경 범위가 아니다. |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_36.md`, `mydocs/plans/task_36_impl.md` | OK | 이슈 기반 승인 산출물이다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_36_stage{N}.md` | OK | Stage별 검증 결과와 승인 근거를 남긴다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_36_report.md` | OK | 최종 결과를 보관한다. |

## Stage 1 — 공유 코드·접근 모델 구축

### 산출물

신규:

- `src/server/room-access.ts` 또는 동등한 접근 코드 해석 모듈
- `tests/room-access.test.ts`
- `mydocs/working/task_36_stage1.md`

수정:

- `supabase/schema.sql`
- `src/server/room-document-store.ts`
- `src/server/data/supabase.ts`
- `src/server/room-application-service.ts`
- `src/server/rooms.ts`
- `src/server/room-snapshot-projector.ts`
- `src/domain/room-types.ts`
- `src/server/ids.ts`
- `tests/room-application-service.test.ts`
- `tests/supabase-schema.test.ts`

### 변경 내용

- 방 내부 식별자와 URL 공유 코드를 분리하고, 방 생성 시 서로 다른 편집용·읽기 전용 코드를 높은 엔트로피의 UUIDv7 base64url 형식으로 발급한다.
- Supabase `rooms` 저장 구조와 `RoomDocumentStore`를 확장해 두 공유 코드를 고유하게 저장·조회한다. 접근 코드 조회는 매개변수화된 Supabase 질의와 데이터베이스 고유성 제약을 사용한다.
- 코드 해석 결과를 `edit` 또는 `view` 접근 권한, 내부 방 식별자, 현재 URL 코드로 정규화한다. 잘못되었거나 존재하지 않는 코드는 방 존재 여부·권한 정보를 구분해 누출하지 않는 동일한 실패 경로로 처리한다.
- 스냅샷에는 현재 접근 권한과 접근 코드에서 파생한 내부 링크·공유 정보만 담는다. 읽기 전용 응답에는 편집용 코드를 절대 포함하지 않는다.
- 두 URL에서 같은 방의 실시간 갱신을 수신할 수 있도록, 공유 코드와 분리된 안정적인 재검증·실시간 발행 키를 서버 내부 결과와 클라이언트 구독 모델에 반영한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-access.test.ts tests/room-application-service.test.ts tests/supabase-schema.test.ts
git diff --check
```

- 한 방에서 생성한 편집용·읽기 전용 코드가 서로 다르고, 각각 같은 방을 `edit`·`view` 권한으로 해석하는지 확인한다.
- 존재하지 않는 코드, 형식 오류, 코드 충돌 시도, 두 코드로 재접속하는 경우를 확인한다.
- 읽기 전용 스냅샷에 편집용 코드 또는 편집용 URL이 직렬화되지 않는지 확인한다.

### 커밋

```text
Task #36 Stage 1: 공유 코드 접근 모델 구축
```

## Stage 2 — 서버 쓰기 권한 강제

### 산출물

신규:

- `tests/room-write-access.test.ts`
- `mydocs/working/task_36_stage2.md`

수정:

- `src/server/room-application-service.ts`
- `src/server/rooms.ts`
- `src/server/room-mutation-publisher.ts`
- `src/app/actions/rooms.ts`
- `src/app/actions/room-action-mutators.ts`
- `src/app/actions/room-match-input.ts`
- `src/app/actions/room-rate-limits.ts`
- 관련 서비스·변경 발행·경기 입력 테스트

### 변경 내용

- 참가자 추가·삭제·순서·실력 변경, 경기 규칙·핸디캡·세부 점수 설정, 대진 생성, 방 종료, 세트 및 경기 점수 저장의 모든 변경 경로를 하나의 쓰기 권한 경계로 통과시킨다.
- 서버 액션은 입력 형식을 검증한 뒤 변경·요청 제한·실시간 발행보다 먼저 접근 코드를 해석하고, `view` 권한이면 일관된 권한 거부 오류를 반환한다. 클라이언트의 버튼 숨김은 권한 검증으로 간주하지 않는다.
- 변경 성공 시에만 양쪽 URL에 해당하는 경로를 재검증하고, 공유 코드와 무관한 동일 방의 실시간 채널에 이벤트를 발행한다. 거부된 요청은 문서 저장, revision 증가, 이벤트 발행, 요청 제한 소모를 일으키지 않는다.
- 편집용 코드는 기존 변경 규칙·CAS 재시도·점수 임시 저장·실시간 알림 흐름을 그대로 유지한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-write-access.test.ts tests/room-application-service.test.ts tests/room-match-input.test.ts tests/room-mutation-publisher.test.ts
git diff --check
```

- 읽기 전용 코드로 각 변경 서비스를 직접 호출해 모두 거부되고 저장소 replace 호출·발행 호출·revision 변경이 없는지 확인한다.
- 편집용 코드로 참가자 관리, 대진 생성, 방 종료, 상세·승자 점수 입력이 기존과 같이 동작하는지 확인한다.
- 잘못된 코드와 읽기 전용 코드의 오류 응답이 방 식별자·다른 공유 코드를 노출하지 않는지 확인한다.

### 커밋

```text
Task #36 Stage 2: 서버 쓰기 권한 검증
```

## Stage 3 — 권한별 화면·공유 선택 적용

### 산출물

신규:

- `tests/room-access-ui.test.ts`
- `mydocs/working/task_36_stage3.md`

수정:

- `src/app/r/[roomCode]/page.tsx`
- `src/app/r/[roomCode]/[tab]/page.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/page.tsx`
- `src/app/r/[roomCode]/room-client.tsx`
- `src/app/r/[roomCode]/room-controls.tsx`
- `src/app/r/[roomCode]/room-run-controls.tsx`
- `src/app/r/[roomCode]/room-matches.tsx`
- `src/app/r/[roomCode]/room-match-row.tsx`
- `src/app/r/[roomCode]/room-page-header.tsx`
- `src/app/r/[roomCode]/room-share.tsx`
- `src/app/r/[roomCode]/room-share-qr-modal.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `tests/client-component-boundaries.test.ts`

### 변경 내용

- 서버 페이지는 접근 권한을 해석한 스냅샷을 전달하고, 탭·경기 상세·전체화면의 모든 내부 링크가 현재 공유 코드를 유지하게 한다.
- `view` 권한에서는 참가자·방 설정·대진·방 종료 제어와 점수 입력·수정 UI를 렌더링하지 않는다. 경기 상세는 기존 읽기 전용 표시를 재사용하거나 보완해 결과·진행 현황을 계속 볼 수 있게 한다.
- `edit` 권한에서만 공유 UI가 편집 링크와 읽기 전용 링크를 선택하도록 한다. 선택한 링크만 복사 및 QR 코드에 사용하며, 읽기 전용 화면에는 편집 링크 선택지를 제공하지 않는다.
- 권한별 props를 서버 조합에서 전달해 불필요한 클라이언트 진입점을 추가하지 않고, 읽기 전용 화면이 숨겨진 액션을 호출할 수 없는지 컴포넌트 경계 테스트로 확인한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts tests/room-tabs.test.ts tests/room-match-display.test.ts
git diff --check
```

- 편집용 화면에서 두 공유 옵션과 기존 변경 UI가 보이는지, 읽기 전용 화면에서는 변경 UI와 편집 링크가 없는지 확인한다.
- 읽기 전용 링크가 상태·대진·순위·경기 상세·전체화면에서 유지되며 결과 조회와 실시간 새로고침을 지원하는지 수동 시나리오로 확인한다.

### 커밋

```text
Task #36 Stage 3: 권한별 공유 화면 적용
```

## Stage 4 — 통합 검증과 최종 결과 정리

### 산출물

신규:

- `mydocs/working/task_36_stage4.md`
- `mydocs/report/task_36_report.md`

수정:

- `mydocs/orders/20260716.md`
- Stage 1~3에서 발견된 회귀를 해결하는 최소 코드·테스트 파일

### 변경 내용

- 이슈 수용 기준에 따라 코드 발급·링크 선택·읽기 전용 차단·편집 회귀·정보 노출·실시간 동기화를 최종 점검한다.
- 보안 검토 결과로 공유 코드의 하드코딩·로그 노출·비매개변수화된 데이터 질의가 없는지 확인한다. 계정·쿠키·새 공개 API를 도입하지 않으므로 해당 항목은 변경하지 않는다.
- 모든 검증이 통과한 뒤에만 Stage 4 보고서, 최종 결과보고서, 오늘할일 완료 상태를 작성한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
pnpm audit --prod
git diff --check
git status --short
```

- 자동 검증에 더해 편집·읽기 전용 링크를 각각 새 브라우저 세션에서 열고, 읽기 전용 직접 변경 요청 거부와 편집·읽기 전용 간 실시간 갱신을 확인한다.
- `pnpm audit --prod`가 네트워크 또는 레지스트리 접근 문제로 실행되지 않으면, 실패 원인과 영향을 검증 한계에 기록하고 다른 검증을 완료 처리하지 않는다.

### 커밋

```text
Task #36 Stage 4 + 최종 보고서: 공유 권한 분리 통합 검증
```

## 검증

- 각 Stage 검증은 해당 Stage 보고서를 작성하기 전에 실행하며, 실패하면 Stage 완료로 처리하지 않는다.
- Stage 1은 저장·접근 모델, Stage 2는 서버 권한 경계, Stage 3은 UI·공유 경험에만 집중한다.
- Stage 4 전까지 제품 문서와 제외 범위의 기능을 추가하지 않는다.
- 모든 Stage 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 커밋

- Stage 1: `Task #36 Stage 1: 공유 코드 접근 모델 구축`
- Stage 2: `Task #36 Stage 2: 서버 쓰기 권한 검증`
- Stage 3: `Task #36 Stage 3: 권한별 공유 화면 적용`
- Stage 4: `Task #36 Stage 4 + 최종 보고서: 공유 권한 분리 통합 검증`

## 단계 의존성

- Stage 2는 Stage 1에서 공유 코드의 저장·해석·공통 실시간 키가 확정되고 승인된 뒤 진행한다.
- Stage 3은 Stage 2에서 모든 서버 변경 경로의 권한 거부와 편집 회귀 검증이 통과하고 승인된 뒤 진행한다.
- Stage 4는 Stage 3의 권한별 화면·공유 시나리오가 통과하고 승인된 뒤 진행한다.
- 최종 보고서와 PR 게시 절차는 Stage 4의 통합 검증과 승인 뒤에만 진행한다.

## 위험과 대응

- **편집 코드 유출**: 읽기 전용 스냅샷·공유 UI·실시간 이벤트에 편집 코드를 포함하지 않는다. 권한별 직렬화 테스트로 고정한다.
- **서버 권한 우회**: UI 조건 분기와 독립적으로 모든 변경 서비스를 공통 쓰기 권한 경계 뒤에 둔다. 읽기 전용 코드의 직접 서비스 호출 테스트가 통과해야 한다.
- **실시간 채널 분리**: 접근 코드별 채널을 유지하면 한쪽 링크가 다른 쪽 변경을 받지 못한다. 공유 코드와 분리된 안정적인 내부 채널 키로 발행·구독을 통일한다.
- **코드 중복·경합**: 난수 기반 코드와 데이터베이스 고유 제약을 함께 사용하고, 충돌 시 제한된 재시도로 새 코드를 발급한다.
- **기존 데이터 호환성**: 이번 범위는 기존 저장 데이터 마이그레이션을 제외한다. 스키마 적용 전 운영 데이터의 호환성 판단이 필요하면 구현을 멈추고 별도 승인으로 분리한다.

## 승인 요청 사항

- Stage 1에서 방 ID와 두 공유 코드를 분리하고, 읽기 전용 응답에 편집 코드를 직렬화하지 않는 설계를 승인해 주십시오.
- Stage 2에서 요청 제한·실시간 발행·CAS 저장 전에 서버 쓰기 권한을 확인하고, 모든 변경 경로를 거부하는 범위를 승인해 주십시오.
- Stage 3에서 읽기 전용 화면에는 변경 UI와 편집 링크를 제공하지 않고, 편집 화면에서만 두 공유 링크를 선택하도록 하는 동작을 승인해 주십시오.
- 각 Stage의 산출물·검증 명령·커밋 메시지와 4단계 순서를 승인해 주십시오.
