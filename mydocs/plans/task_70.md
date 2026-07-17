# Task #70 수행계획서 — 동명이인 허용과 선택적 소속 정보

GitHub Issue: [#70](https://github.com/kdm1jkm/ttscore/issues/70)

## 목적

동일한 이름의 참가자를 한 경기방에 여러 명 등록할 수 있도록 이름 중복 제한을 제거한다. 참가자는 이미 UUIDv7 `id`로 내부 식별되므로 별도 식별 필드나 영속 참가자 번호를 추가하지 않는다. 기존 화면의 순서 번호 표시는 그대로 사용해 사용자가 동명이인을 구분할 수 있게 한다.

참가자 추가 화면에는 선택적인 `소속` 입력을 제공한다. 입력한 소속은 도메인 모델과 v3 JSONB 저장 문서, 실시간 이벤트와 스냅샷에 보존하고 참가자 관리 화면에서 확인할 수 있게 한다. 소속 없는 기존 v1/v2/v3 참가자도 정상 처리한다.

## 배경

현재 `roomDocumentMemberSchema`는 UUIDv7 `id`, `displayName`, `skillLevel`을 검증한다. `src/domain/room-document.ts`의 문서 의미 검증과 `RoomApplicationService.addMember`가 같은 `displayName`을 각각 거부한다. 화면은 참가자 배열의 현재 순서를 `#번호`로 표시하고 실제 변경 명령은 UUID를 사용하므로, 두 이름 중복 제한을 제거해도 참가자를 독립적으로 처리할 수 있다.

Task #73 이후 저장 row와 도메인 모델은 분리됐다. `src/domain/room-document.ts`는 저장 버전과 무관한 도메인 문서를 검증하고, `src/domain/room-document-codec.ts`는 v1/v2 legacy row와 현재 v3 metadata+JSONB row를 decode/encode하면서 알 수 없는 확장 필드를 보존한다. 따라서 소속은 도메인 참가자의 선택 필드와 v3 codec의 알려진 member 필드로 함께 반영해야 하며, 저장 `schemaVersion`은 현재 v3를 유지한다.

Task #62 이후 경기방 UI는 책임별 하위 폴더로 재배치됐다. 참가자 생성과 관리 화면의 실제 위치는 `src/app/r/[roomCode]/_controls/`다.

## 범위

### 포함

- 기존 참가자 UUIDv7 `id`를 내부 고유 식별자로 유지
- 동일한 `displayName`을 가진 참가자의 도메인 검증·생성·저장·실시간 처리 허용
- 선택적 소속 입력의 UI, 서버 정규화·검증, 도메인 모델, codec 저장·조회, 스냅샷 표시
- v1/v2 legacy row 및 소속 없는 기존 v3 row의 읽기 호환
- v3 writer의 canonical 소속 저장과 기존 unknown-field 보존 정책 유지
- 참가자 문서, codec, 서비스, 폼 입력, 스냅샷, 실시간 이벤트와 주요 화면의 회귀 테스트
- `docs/architecture.md`의 참가자 식별 및 v3 JSONB member 계약 갱신

### 제외

- 소속별 권한, 검색, 필터, 집계 또는 별도 소속 관리 테이블
- 참가자 계정·인증, 참가자 병합, 기존 중복 데이터 자동 정리
- 소속을 수정하는 별도 편집 화면
- 영속 참가자 번호나 추가 공개 식별자 도입
- 저장 schema version 상승 또는 Supabase metadata column·SQL schema 변경
- UUID를 클라이언트 내부 키와 변경 명령 식별자에서 제거하는 프로토콜 변경

## 설계 방향

- 기존 `member.id` UUIDv7을 저장 참조, React key, 서버 변경 명령의 유일한 식별자로 유지한다. 새 UUID 필드나 영속 번호를 추가하지 않는다.
- 사용자 화면의 기존 `#번호`는 현재 배열 순서를 나타내는 표시값으로 유지한다. 재정렬하면 번호가 바뀔 수 있지만 내부 식별과 데이터 연결에는 영향을 주지 않는다.
- `src/domain/room-document.ts`의 참가자 스키마에 선택적 `affiliation`을 추가하고 UUID 중복 검증은 유지하되 이름 중복 검증만 제거한다.
- `src/domain/room-document-codec.ts`의 `projectMember`가 v1/v2/v3 JSONB의 선택적 소속을 도메인 모델로 투영하고, `mergeMembers`가 소속을 알려진 canonical member 필드로 기록하도록 한다. 소속 없는 기존 row는 `undefined`로 읽고 별도 backfill이나 강제 migration을 하지 않는다.
- 저장 metadata의 `schemaVersion`은 v3를 유지한다. `affiliation`은 JSONB `members[]`의 선택적 의미 필드이며 metadata column 또는 DB constraint를 추가하지 않는다.
- 소속은 짧은 일반 문자열로 취급한다. 서버에서 이름 입력과 같은 허용 문자 정책으로 제어문자를 제거하고 앞뒤 공백을 정리한 뒤 최대 40자로 제한한다. 빈 문자열은 `undefined`로 정규화해 저장하지 않는다.
- React 텍스트 렌더링만 사용하고 HTML 삽입은 도입하지 않는다. 참가자 추가의 기존 rate limit, 편집 권한, 경기 시작 후 변경 금지 정책도 유지한다.
- 참가자 스냅샷과 `member.added` 실시간 이벤트에 선택적 소속을 전달한다. 이벤트는 기존 `roomDocumentMemberSchema`를 재사용하고, live model의 member 추가 경로가 필드를 보존하는지 회귀 테스트로 확인한다.
- 참가자 관리 표에는 기존 순서 번호와 이름 옆에 선택적 소속을 표시한다. 대진·현황표 공통 라벨에는 이번 범위에서 소속을 확장하지 않는다.
- 구현 시작 전 설치된 Next.js 16.2.10의 `node_modules/next/dist/docs/`에서 Server Actions와 폼 처리 관련 문서를 읽고 현재 API 규칙을 확인한다. 의존성이 없다면 잠금파일 기준으로 설치한 후 문서를 확인한다.

## 문서 위치 판단

`docs/architecture.md`는 경기방 JSONB 문서 계약과 안정 식별 정책의 공식 진실 원천이다. 참가자 이름이 식별 키가 아니라는 기존 원칙을 동명이인 허용과 연결하고, v3 JSONB `members[]`의 선택적 소속 필드와 호환 정책을 이 문서에 반영한다. 작업별 계획·검증·보고는 `mydocs/` 표준 위치에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자·유지보수자 | `docs/architecture.md` | `README.md` | v3 JSONB member 계약과 UUID 기반 식별 원칙을 이미 설명하는 문서다. |
| `mydocs/plans/task_70*.md`, 단계 보고서, 최종 보고서 | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/` 표준 폴더 | `docs/` | 이슈별 승인·검증 결과이며 공개 아키텍처 계약이 아니다. |

## 예상 변경 파일

신규:

- 없음

수정:

- `src/domain/room-document.ts`
- `src/domain/room-document-codec.ts`
- `src/domain/room-rules.ts`
- `src/domain/room-types.ts`
- `src/domain/room-messages.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/rooms.ts`
- `src/app/actions/room-form.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/_controls/room-add-member-form.tsx`
- `src/app/r/[roomCode]/_controls/room-participants-control.tsx`
- `tests/room-document.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-events.test.ts`
- `tests/room-form.test.ts`
- `tests/room-live-model.test.ts`
- `tests/room-messages.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `docs/architecture.md`

구현 중 타입 전파나 fixture 갱신으로 직접 연관 파일이 추가되면 구현계획서와 단계 보고서에 이유를 기록한다.

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_70.md`
- `mydocs/plans/task_70_impl.md`
- `mydocs/working/task_70_stage1.md`
- `mydocs/working/task_70_stage2.md`
- `mydocs/working/task_70_stage3.md`
- `mydocs/report/task_70_report.md`

## 잠정 단계

- **Stage 1 — 참가자 도메인과 v3 codec 계약**
  - 선택적 소속을 포함하는 참가자 도메인 스키마와 이름 중복 허용
  - v1/v2/v3 decode, v3 encode, unknown-field 보존과 소속 없는 row 호환
  - UUID 중복 거부, 동명이인 허용, codec round-trip 회귀 검증
- **Stage 2 — 생성 서비스와 실시간 경계**
  - 소속 정규화·검증과 폼 파싱
  - 기존 UUID 생성, 중복 이름 허용, snapshot·`member.added` 필드 전파
  - 동명이인 독립 처리, 소속 입력 유무, CAS 재시도와 live model 검증
- **Stage 3 — 생성 화면·참가자 표시와 공식 문서**
  - `_controls` 참가자 추가 화면의 선택적 소속 입력
  - 참가자 관리 표의 기존 순서 번호 유지와 선택적 소속 표시
  - `docs/architecture.md` 갱신, 반응형 수동 확인과 전체 통합 검증

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts`
  - v1/v2 legacy와 소속 없는 v3 row가 그대로 decode되는지 확인
  - 소속 포함 v3 round-trip, unknown member 필드 보존, 동명이인 허용과 UUID 중복 거부 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-form.test.ts tests/room-live-model.test.ts tests/room-messages.test.ts tests/room-realtime-mutations.test.ts`
  - 동명이인에게 서로 다른 UUID가 배정되고 추가·삭제·정렬·대진이 독립 처리되는지 확인
  - 소속의 미입력·공백·제어문자·길이 제한·저장·재조회·Realtime과 CAS 재시도 확인
- Stage 3
  - `pnpm lint`
  - 참가자 추가 화면에서 소속 입력 유무와 동명이인 추가 수동 확인
  - 참가자 관리 표에서 기존 순서 번호로 동명이인이 구분되고 소속이 보이는지 확인
  - 좁은 화면과 넓은 화면에서 폼·참가자 표의 잘림 및 정렬 확인

### 통합 검증

- `pnpm verify`
- v1/v2 legacy row와 소속 없는·있는 v3 row가 모두 정상 로드된다.
- 관련 없는 mutation 뒤에도 기존 unknown JSONB member 필드가 보존된다.
- 동일 이름 참가자들이 기존 UUID로 독립 처리되며 경기 생성·점수 입력·순위 집계가 회귀하지 않는다.
- 소속을 비워도 참가자 생성이 가능하고, 입력한 소속은 저장·실시간 갱신·재조회·화면 표시에서 유지된다.
- 사용자 화면의 기존 순서 번호 표시는 유지되고 UUID는 구분값으로 렌더링되지 않는다.
- 저장 metadata column과 `schemaVersion`은 변경되지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **도메인/codec 경계 누락**: 도메인 스키마만 바꾸면 저장 decoder가 소속을 버리고, codec만 바꾸면 runtime 검증이 어긋난다. 두 경계와 round-trip을 한 단계에서 함께 검증한다.
- **unknown-field 보존과 canonical 필드 충돌**: `affiliation`을 unknown으로 남기면 삭제·정규화 의미가 불명확하다. 알려진 member 필드 목록에 포함하고 writer가 canonical 값을 소유하도록 한다.
- **legacy 호환 오해**: v1/v2 row에는 소속이 없다. 누락을 정상 상태로 처리하고 임의 기본값·backfill·schema version 상승을 하지 않는다.
- **동명이인 오조작**: 같은 이름만 보면 참가자를 혼동할 수 있다. 기존 순서 번호와 선택적 소속을 참가자 관리 표에 함께 표시하고 서버 변경은 UUID로 처리한다.
- **실시간 타입 전파 누락**: 최초 snapshot에는 소속이 있지만 `member.added` 적용 뒤 사라질 수 있다. 이벤트 parser와 live model 테스트를 함께 갱신한다.
- **사용자 입력 오염과 레이아웃 확장**: 긴 소속이나 제어문자는 저장 및 UI를 흐릴 수 있다. 서버 정규화·40자 제한과 React 텍스트 렌더링을 적용하고 반응형 화면을 확인한다.

## 승인 요청 사항

- 기존 UUIDv7 `id`만 내부 식별자로 유지하고 별도 영속 참가자 번호를 추가하지 않는 경계
- 기존 UI의 배열 순서 번호를 표시 용도로 유지하고 도메인·서비스의 이름 중복 검증만 제거하는 정책
- 소속을 선택적 최대 40자 문자열로 도메인과 v3 JSONB member 계약에 추가하고 빈 값은 미저장하는 정책
- 저장 schema version과 metadata column은 변경하지 않고 codec의 v1/v2/v3 호환 및 unknown-field 보존을 유지하는 전략
- 참가자 UI의 최신 `_controls` 경로와 공식 `docs/architecture.md`를 변경 범위에 포함하는 문서 위치 판단
- 3개 Stage 분할, 예상 변경 파일, 범위·제외 항목 및 검증 계획

승인되면 `task_70_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
