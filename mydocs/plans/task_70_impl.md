# Task #70 구현계획서 — 동명이인 허용과 선택적 소속 정보

수행계획서: [`task_70.md`](task_70.md)
GitHub Issue: [#70](https://github.com/kdm1jkm/ttscore/issues/70)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 참가자 도메인과 v3 codec 계약 | `room-document.ts`, `room-document-codec.ts`, domain/codec 테스트 | 동명이인 허용, UUID 중복 거부, 소속 round-trip, v1/v2/v3 호환 |
| 2 | 생성 서비스와 실시간 경계 | 입력 파서, server service, snapshot/event 전파, 서비스 테스트 | 서버 정규화, rate limit·권한 유지, CAS·Realtime·UUID 독립성 |
| 3 | `_controls` UI와 공식 계약 문서 | 참가자 추가·관리 화면, `docs/architecture.md`, 통합 검증 | UI 수동 확인, lint·test·build, 저장 형식 불변 확인 |

## 문서 위치 확인

수행계획서에서 승인된 대로 v3 JSONB member 계약과 UUID 기반 식별 원칙은 공식 아키텍처 문서에 반영하고, 단계별 설계·검증 결과는 `mydocs/working/`에 기록한다. 제품 README나 별도 API 문서는 수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 JSONB·식별 계약 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 3에서 v3 member 소속 필드와 동명이인 원칙 갱신 |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_70.md`, `mydocs/plans/task_70_impl.md` | OK | 승인된 범위와 Stage 계약 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_70_stage{N}.md` | OK | 각 Stage 검증 결과와 다음 단계 승인 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_70_report.md` | OK | 모든 Stage 승인 후 작성 |

## 공통 구현 원칙

- 기존 `member.id` UUIDv7을 유일한 내부 식별자로 유지한다. `participantNumber`나 다른 공개 식별자는 추가하지 않는다.
- 기존 배열 순서 기반 `#번호` 표시는 유지하되, 삭제·이동·대진·점수 변경 명령은 계속 UUID로 처리한다.
- 저장 `schemaVersion`과 Supabase metadata column·SQL schema는 변경하지 않는다. 소속은 v3 JSONB `members[]`의 선택 필드로만 추가한다.
- `roomDocumentMemberSchema`가 UUID 중복은 계속 검증하고 `displayName` 중복은 허용한다. codec의 `projectMember`와 `mergeMembers`가 소속을 known canonical field로 다룬다.
- 소속은 서버에서 제어문자 제거, 앞뒤 공백 정리, 최대 40자 제한을 거친다. 빈 문자열은 `undefined`로 정규화하고 저장하지 않는다. 사용자 메시지는 내부 예외나 저장 payload를 노출하지 않는다.
- JSX에서는 소속을 일반 텍스트로 렌더링하며 `dangerouslySetInnerHTML`이나 HTML 해석을 사용하지 않는다.
- 구현 시작 시 현재 설치된 Next.js 16.2.10의 `node_modules/next/dist/docs/`에서 Server Actions·폼 처리 문서를 확인한다. 의존성이 없으면 잠금파일 기준 설치 후 확인한다.

## Stage 1 — 참가자 도메인과 v3 codec 계약

### 산출물

신규:

- `mydocs/working/task_70_stage1.md`

수정:

- `src/domain/room-document.ts`
- `src/domain/room-document-codec.ts`
- `src/domain/room-types.ts`
- `tests/room-document.test.ts`
- `tests/room-events.test.ts`

### 변경 내용

- `RoomDocumentMember`와 `roomDocumentMemberSchema`에 `affiliation?: string`을 추가하고 최대 40자 계약을 도메인 경계에 둔다.
- `validateDocument`의 member 이름 집합 검사를 제거하고 UUID 집합 검사는 유지한다. 같은 `displayName`의 서로 다른 UUID는 유효한 문서로 허용한다.
- codec의 `projectMember`가 legacy v1/v2와 v3 `members[]`에서 `affiliation`을 선택적으로 읽도록 한다. 필드가 없으면 정상적으로 undefined로 투영한다.
- `mergeMembers`의 known field 목록에 `affiliation`을 포함해 새 값은 canonical 위치에 저장하고, 기존 unknown field는 현재 codec 정책대로 보존한다.
- codec이 v3 metadata, settings, matches를 변경하지 않고 member 소속만 round-trip하는지 fixture로 확인한다. v1/v2 row는 소속 누락 상태로 읽히며 강제 backfill이나 version 상승을 하지 않는다.
- `room-events.ts`의 `member.added`가 재사용하는 member schema에 소속이 자동 반영되는지 확인하고, UUID 중복·동명이인·소속 포함 이벤트 fixture를 검증한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts
pnpm lint
git diff --check
```

- 같은 이름과 서로 다른 UUID를 가진 member 문서가 parse·serialize된다.
- 같은 UUID를 두 번 사용한 문서는 계속 거부된다.
- 소속 없음, 정상 소속, 공백 정규화 결과와 40자 경계가 schema/codec 테스트에 있다.
- v1/v2 legacy와 소속 없는 v3 row를 읽고 v3 소속 값을 encode/decode round-trip한다.
- unknown member field가 unrelated encode에서 보존되고 known `affiliation`은 canonical 값으로 갱신된다.

### 커밋

```text
Task #70 Stage 1: 참가자 도메인과 v3 codec 계약 구현
```

Stage 1 커밋과 보고서 승인 전에는 서버·화면 구현으로 진행하지 않는다.

## Stage 2 — 생성 서비스와 실시간 경계

### 산출물

신규:

- `mydocs/working/task_70_stage2.md`

수정:

- `src/domain/room-rules.ts`
- `src/domain/room-messages.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/rooms.ts`
- `src/app/actions/room-form.ts`
- `src/app/actions/rooms.ts`
- `tests/room-application-service.test.ts`
- `tests/room-form.test.ts`
- `tests/room-live-model.test.ts`
- `tests/room-messages.test.ts`
- `tests/room-realtime-mutations.test.ts`

### 변경 내용

- 기존 display name 입력과 동일한 서버 경계에 `readAffiliation`과 affiliation 정규화 함수를 추가한다. FormData 값은 `String`으로 직접 저장하지 않고 허용 문자·공백·길이 정책을 거친다.
- `addMemberAction`이 소속을 읽고 기존 room code 검증, rate limit, fallback error 경계를 유지한 채 service로 전달하도록 한다.
- `RoomApplicationService.addMember`는 이름 중복 검사를 제거하고 UUID를 새로 생성한다. 기존 호출부와 테스트의 세 번째 `skillLevel` 인자를 유지하면서 네 번째 인자로 `affiliation?: string`을 추가해 변경 범위를 최소화한다.
- 참가자 생성·삭제·이동·대진 생성이 UUID로만 member를 찾는지 확인한다. 동명이인 추가 후 한 명의 삭제·이동·부수 변경이 다른 동명이인에 영향을 주지 않아야 한다.
- `projectRoomSnapshot`이 members와 `member.added` change에 affiliation을 전달한다. `room-events.ts`가 schema를 재사용하므로 raw storage payload가 event 밖으로 노출되지 않는지 확인한다.
- `room-live-model.ts`의 member added reducer가 새 field를 보존하는지 테스트한다. 기존 revision·change kind·CAS retry semantics는 변경하지 않는다.
- 더 이상 사용하지 않는 duplicate-name 사용자 메시지와 해당 테스트 기대값을 제거하거나, 다른 경로에서 필요하면 보존 여부를 검증한다.

### 보안 검증

- 모든 사용자 입력은 서버 Action과 application service 양쪽 경계 중 적어도 신뢰 경계에서 검증한다.
- 소속을 SQL 문자열이나 HTML로 조합하지 않는다. 현재 Supabase 저장은 codec/RPC의 구조화된 값 경계를 사용한다.
- 오류 응답에는 저장 문서, UUID 목록, stack trace와 같은 내부 세부사항을 포함하지 않는다.
- 기존 add-member rate limit과 edit/read-only 권한 검사를 우회하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-form.test.ts tests/room-live-model.test.ts tests/room-messages.test.ts tests/room-realtime-mutations.test.ts
pnpm lint
git diff --check
```

- 동명이인 추가가 성공하고 각 member UUID와 snapshot identity가 다르다.
- 소속 미입력, 공백, 제어문자, 40자 초과, 정상 입력을 각각 검증한다.
- 동명이인 한 명의 삭제·이동·부수 업데이트가 다른 한 명에 영향을 주지 않는다.
- 최초 snapshot과 `member.added` realtime 적용 결과에 같은 affiliation이 존재한다.
- CAS conflict 재시도 뒤에도 affiliation과 다른 unknown member field가 유지된다.
- read-only room, setup lock, rate limit failure는 기존 사용자 메시지와 저장 불변성을 유지한다.

### 커밋

```text
Task #70 Stage 2: 참가자 생성 서비스와 실시간 경계 구현
```

Stage 2 커밋과 보고서 승인 전에는 UI·공식 문서 Stage로 진행하지 않는다.

## Stage 3 — `_controls` UI와 공식 계약 문서

### 산출물

신규:

- `mydocs/working/task_70_stage3.md`

수정:

- `src/app/r/[roomCode]/_controls/room-add-member-form.tsx`
- `src/app/r/[roomCode]/_controls/room-participants-control.tsx`
- `docs/architecture.md`

### 변경 내용

- 참가자 추가 form에 선택적 `소속` input을 추가한다. `name="affiliation"`, `autoComplete="organization"`, required 없는 상태를 사용한다.
- handicap on/off와 좁은 화면에서 이름·소속·부수·추가 버튼·오류 메시지 grid가 깨지지 않도록 반응형 column을 조정한다.
- 참가자 관리 표에 기존 `#` 순서 번호와 이름을 유지하고, 소속이 있을 때만 보조 텍스트로 표시한다. UUID를 표시하거나 소속을 HTML로 해석하지 않는다.
- empty affiliation은 빈 괄호·불필요한 placeholder로 표시하지 않는다. 긴 소속은 UI의 기존 truncate 정책을 적용한다.
- `docs/architecture.md`의 “안정 식별과 의미 필드” 및 v3 JSONB aggregate 설명에 이름은 식별 키가 아니고 UUID가 안정 식별자이며, `members[]`의 `affiliation`은 선택적 metadata라는 점을 기록한다. storage column·schema version·unknown-field 보존 정책은 변경하지 않는다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
```

- 참가자 추가 form에서 소속 없이 submit할 수 있다.
- 같은 이름을 두 번 입력하면 두 행이 생성되고 기존 #순서 번호로 구분된다.
- 소속이 있는 행과 없는 행이 모두 읽기·편집 화면에서 자연스럽게 표시된다.
- 모바일·데스크톱에서 입력 form, 참가자 표와 오류 메시지가 겹치지 않는다.
- UUID가 사용자 표시 텍스트에 포함되지 않는다.
- 공식 문서의 v3 JSONB member 설명이 실제 schema/codec 코드와 일치한다.

### 커밋

```text
Task #70 Stage 3: 참가자 UI와 v3 식별 계약 문서화
```

## 전체 검증과 단계 게이트

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행하고 실패 상태로 커밋하지 않는다.
- 각 Stage 소스·문서·`mydocs/working/task_70_stage{N}.md`를 해당 Stage 커밋에 함께 넣고 다음 단계 승인을 기다린다.
- `pnpm verify`는 lint·전체 test·production build를 포함하므로 Stage 3에서 실행한다.
- `git diff --check`와 `git status --short`는 Stage별 커밋 전후 모두 확인한다.
- 승인된 파일 밖 변경, schema version/SQL 변경, 새 dependency, public API shape 확장이 필요하면 구현계획서를 먼저 갱신하고 재승인을 요청한다.
- 최종 보고서와 PR 절차는 Stage 3 보고서 및 통합 검증 승인 후 `task-final-report` 절차로 진행한다.

## 단계 의존성

- Stage 2는 Stage 1의 domain schema·codec round-trip·legacy compatibility 검증과 보고서 승인이 완료된 뒤 시작한다.
- Stage 3은 Stage 2의 server input·UUID 독립성·Realtime/CAS 검증과 보고서 승인이 완료된 뒤 시작한다.
- 최종 보고·PR은 Stage 3의 UI·공식 문서·`pnpm verify` 검증과 보고서 승인 후 시작한다.

## 승인 요청 사항

- 3개 Stage의 파일 범위, 산출물, 검증 명령과 지정 커밋 메시지
- `affiliation`을 v3 JSONB `members[]`의 선택 필드로만 추가하고 schema version·SQL metadata column은 변경하지 않는 경계
- 도메인과 codec 모두에서 동명이인을 허용하되 UUID 중복은 유지하는 정책
- 소속 입력에 서버 정규화·40자 제한·React 텍스트 렌더링·기존 rate limit/권한 검사를 적용하는 보안 경계
- `_controls` 참가자 화면과 `docs/architecture.md`를 Stage 3에서 갱신하는 범위

Stage 1 승인 후 구현과 단계 보고서를 시작한다.
