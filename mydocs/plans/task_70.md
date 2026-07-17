# Task #70 수행계획서 — 참가자 고유 식별과 선택적 소속 정보

GitHub Issue: [#70](https://github.com/kdm1jkm/ttscore/issues/70)

## 목적

동일한 이름의 참가자를 한 경기방에 여러 명 등록할 수 있도록 이름과 참가자 식별의 책임을 분리한다. 기존 UUIDv7 `id`는 저장·변경 명령에 사용하는 내부 식별자로 유지하고, 사용자에게는 경기방 안에서 고유한 영속 참가자 번호를 표시해 동명이인을 구분한다.

참가자 추가 화면에는 선택적인 `소속` 입력을 제공한다. 입력한 소속은 경기방 문서와 실시간 스냅샷에 보존하고 참가자 표시에서 확인할 수 있게 하되, 입력하지 않은 기존 참가자와 새 참가자도 정상 처리한다.

## 배경

현재 참가자 문서는 이미 각 참가자에게 UUIDv7 `id`를 부여하지만 `validateMembers`와 `RoomApplicationService.addMember`가 같은 `displayName`을 거부한다. 화면의 `#번호`는 참가자 배열의 현재 인덱스에서 계산되므로 위아래 재정렬 시 바뀌며 저장 데이터에는 존재하지 않는다.

저장 문서는 엄격한 Zod 스키마와 `schemaVersion`으로 관리되고, 현재 최신 버전은 v2다. 따라서 참가자 번호와 소속 필드를 단순 추가하면 기존 v1/v2 문서를 읽지 못한다. 새 문서 버전과 명시적인 읽기 호환 변환을 도입해 기존 방을 보존해야 한다.

## 범위

### 포함

- 기존 참가자 UUIDv7 `id`를 내부 고유 식별자로 유지
- 경기방 안에서 고유한 양의 정수 참가자 번호 저장 및 사용자 화면 표시
- 동일한 `displayName`을 가진 참가자의 생성·저장·실시간 반영 허용
- 선택적 소속 입력의 클라이언트 UI, 서버 정규화·검증, 저장·조회·표시
- 참가자 필드를 포함하는 새 경기방 문서 버전과 v1/v2 읽기 호환 변환
- 참가자 문서, 서비스, 폼 입력, 스냅샷, 실시간 이벤트 및 주요 화면의 회귀 테스트

### 제외

- 소속별 권한, 검색, 필터, 집계 또는 별도 소속 관리 테이블
- 참가자 계정·인증, 참가자 병합, 기존 중복 데이터 자동 정리
- 참가자 번호나 소속을 수정하는 별도 편집 화면
- UUID를 사용자 화면의 구분값으로 렌더링하는 기능
- UUID를 클라이언트 내부 키와 변경 명령 식별자에서 제거하는 대규모 프로토콜 변경

## 설계 방향

- 기존 `member.id`는 이미 UUIDv7이므로 새 UUID 필드를 중복 추가하지 않는다. 저장소 참조, React key, 서버 변경 명령에는 `id`를 유지하되 사용자에게 보이는 모든 참가자 라벨은 `participantNumber`를 사용한다.
- 최신 경기방 문서를 v3로 올리고 참가자에 필수 `participantNumber`와 선택적 `affiliation`을 둔다. v1/v2 문서는 현재 참가자 배열 순서대로 `1..N` 번호를 부여하고 소속은 없음으로 변환한다. 첫 변경 시 기존의 지연 마이그레이션 정책에 따라 전체 문서를 최신 버전으로 다시 저장한다.
- 참가자 번호는 정렬 순서와 분리한다. 새 참가자는 현재 참가자 번호의 최댓값에 1을 더해 배정하고, 위아래 재정렬에서는 번호를 바꾸지 않는다. 대진 생성 뒤 참가자 변경 금지라는 기존 규칙은 유지한다.
- 문서 검증은 UUID와 참가자 번호 중복을 거부하되 이름 중복은 허용한다. 참가자 번호는 양의 정수로 제한한다.
- 소속은 이름과 같은 짧은 일반 문자열로 취급한다. 서버에서 제어문자를 제거하고 앞뒤 공백을 정리한 뒤 최대 40자로 제한하며, 빈 문자열은 `undefined`로 정규화해 저장하지 않는다. React 텍스트 렌더링을 사용하고 HTML 삽입은 도입하지 않는다.
- 참가자 추가의 기존 rate limit, 편집 권한 확인, 경기 시작 후 변경 금지 정책을 그대로 거친다. 소속 때문에 별도 API나 DB 쿼리는 추가하지 않는다.
- 참가자 스냅샷과 `member.added` 실시간 이벤트에 번호·소속을 전달하고, 참가자 관리 표와 공통 `RoomMemberLabel`에서 `#번호`, 이름, 선택적 소속을 일관되게 보여준다.
- 구현 시작 전 설치된 Next.js 16.2.10의 `node_modules/next/dist/docs/`에서 Server Actions와 폼 처리 관련 문서를 읽고 현재 API 규칙을 확인한다. 의존성이 없다면 먼저 잠금파일 기준으로 설치한 후 문서를 확인한다.

## 문서 위치 판단

이번 변경은 기존 참가자 추가 화면과 내부 경기방 문서 형식을 확장하지만, 저장소에는 이 기능을 설명하는 별도 공식 사용자/API 문서 루트가 선택되어 있지 않다. README는 설치·실행 안내가 중심이므로 제품 동작 설명을 추가하지 않는다. 설계·마이그레이션 판단과 검증 결과는 하이퍼-워터폴 작업 산출물에 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_70.md` 및 후속 task 산출물 | 작업 산출물 | 내부 작업자와 리뷰어 | `mydocs/` | `README.md` | 번호 정책, 문서 버전 호환, 입력 검증 및 검증 결과는 제품 사용 안내가 아니라 이번 task의 구현·검토 근거다. |

## 예상 변경 파일

신규:

- `tests/room-snapshot-projector.test.ts`

수정:

- `src/domain/room-document.ts`
- `src/domain/room-rules.ts`
- `src/domain/room-types.ts`
- `src/domain/room-messages.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/rooms.ts`
- `src/app/actions/room-form.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/room-add-member-form.tsx`
- `src/app/r/[roomCode]/room-participants-control.tsx`
- `src/app/r/[roomCode]/room-member-label.tsx`
- `src/app/r/[roomCode]/room-match-member-pair.tsx`
- `src/app/r/[roomCode]/room-matrix.tsx`
- `src/app/r/[roomCode]/room-matrix-summary.tsx`
- `tests/room-document.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-events.test.ts`
- `tests/room-form.test.ts`
- `tests/room-messages.test.ts`

구현 중 타입 전파나 테스트 fixture 갱신으로 직접 연관 파일이 추가되면 구현계획서와 단계 보고서에 이유를 기록한다.

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_70.md`
- `mydocs/plans/task_70_impl.md`
- `mydocs/working/task_70_stage1.md`
- `mydocs/working/task_70_stage2.md`
- `mydocs/working/task_70_stage3.md`
- `mydocs/report/task_70_report.md`

## 잠정 단계

- **Stage 1 — 참가자 문서 v3와 읽기 호환**
  - 영속 참가자 번호와 선택적 소속을 포함하는 최신 스키마 및 타입
  - v1/v2 문서의 번호 부여 변환, 이름 중복 허용, 번호·UUID 중복 거부
  - 직렬화·지연 마이그레이션·실시간 이벤트 스키마 회귀 검증
- **Stage 2 — 참가자 생성 서비스와 서버 입력 경로**
  - 소속 정규화·검증과 폼 파싱
  - 중복 이름 허용, 최대 번호 다음 값 배정, 스냅샷 투영
  - 동명이인·번호 안정성·소속 입력 유무·CAS 재시도 테스트
- **Stage 3 — 생성 화면과 사용자 표시 통합**
  - 참가자 추가 화면의 선택적 소속 입력
  - 참가자 관리 표, 대진, 현황표, 요약표의 영속 번호·소속 표시
  - 모바일 레이아웃, UUID 비표시, 전체 린트·테스트·빌드 검증

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts`
  - v1/v2 fixture가 현재 순서의 `1..N` 번호와 소속 없음으로 변환되는지 확인
  - v3에서 동명이인 허용, UUID·번호 중복 거부, 알 수 없는 필드 거부 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-snapshot-projector.test.ts tests/room-form.test.ts tests/room-messages.test.ts`
  - 동명이인에게 서로 다른 UUID와 번호가 배정되고, 재정렬 후에도 번호가 유지되는지 확인
  - 소속의 미입력·공백·제어문자·길이 제한·저장·재조회와 CAS 재시도 확인
- Stage 3
  - `pnpm lint`
  - 참가자 추가 화면에서 소속 입력 유무와 동명이인 추가를 수동 확인
  - 참가자 관리·대진·현황표·요약표에서 `#participantNumber`와 소속이 보이고 UUID 문자열은 렌더링되지 않는지 확인
  - 좁은 화면과 넓은 화면에서 폼·라벨 잘림 및 정렬 확인

### 통합 검증

- `pnpm verify`
- 기존 v1/v2 저장 문서와 신규 v3 문서가 모두 로드되고 첫 변경 후 v3로 저장된다.
- 동일 이름 참가자들이 UUID와 참가자 번호로 독립 처리되며 경기 생성·점수 입력·순위 집계가 회귀하지 않는다.
- 소속을 비워도 참가자 생성이 가능하고, 입력한 소속은 저장·실시간 갱신·재조회·화면 표시에서 유지된다.
- 사용자 화면의 참가자 구분에는 UUID가 아닌 영속 참가자 번호가 사용된다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **엄격한 문서 스키마의 호환성**: 필드 추가만으로는 v1/v2 문서를 읽을 수 없다. 버전별 스키마를 분리하고 fixture 기반 변환 테스트로 모든 읽기 경로를 고정한다.
- **번호와 정렬 순서 혼동**: 기존 화면 번호는 배열 인덱스라 재정렬에 따라 바뀐다. 영속 번호를 별도 필드로 저장하고 정렬 작업에서는 수정하지 않는 테스트를 둔다.
- **동명이인 오조작**: 이름만 보이는 삭제·대진 화면에서는 잘못된 참가자를 선택할 수 있다. 공통 라벨에 번호를 항상 함께 표시하고 서버 변경은 계속 UUID로 처리한다.
- **실시간 타입 전파 누락**: `member.added` 이벤트나 스냅샷에서 새 필드가 빠지면 최초 로드와 실시간 상태가 달라진다. 문서 스키마를 이벤트에서 재사용하고 projector·live model 테스트로 확인한다.
- **사용자 입력 오염과 레이아웃 확장**: 긴 소속이나 제어문자는 저장 및 UI를 흐릴 수 있다. 서버 정규화·40자 제한과 React 텍스트 렌더링을 적용하고 반응형 화면을 확인한다.

## 승인 요청 사항

- 기존 UUIDv7 `id`를 내부 식별자로 유지하고, 사용자 구분용 영속 `participantNumber`를 별도로 추가하는 경계
- 기존 v1/v2 참가자는 현재 배열 순서대로 `1..N`, 새 참가자는 현재 최대 번호 다음 값으로 배정하며 재정렬해도 번호를 유지하는 정책
- 소속을 선택적 최대 40자 문자열로 저장하고 빈 값은 미저장하는 입력 정책
- 경기방 문서를 v3로 올리고 기존 문서는 읽기 시 변환한 뒤 첫 변경에서 최신 버전으로 저장하는 호환 전략
- 공식 제품 문서는 추가하지 않고 task 산출물에 설계·마이그레이션·검증 근거를 기록하는 문서 위치 판단
- 3개 Stage 분할, 예상 변경 파일, 범위·제외 항목 및 검증 계획

승인되면 `task_70_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
