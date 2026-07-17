# Task #73 수행계획서

GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)

## 목적

Supabase JSONB 저장 문서를 읽고 쓰는 codec을 경기방 도메인 모델과 분리한다. 저장 경계는 레거시 문서와 알 수 없는 추가 필드를 안전하게 수용하고, 애플리케이션 내부에서는 상세 점수 결과와 승자 전용 결과를 명시적인 union으로 다루도록 한다.

승자 전용 세트의 정식 저장 형태를 `{ winner }`로 고정하고, 기존 `{ playerAScore: 0, playerBScore: 0, winner }` 문서는 읽기 호환 후 다음 쓰기에서 정규화한다. 이를 통해 후속 Task #64가 가짜 점수 없이 승자 전용 경기 흐름을 구현할 수 있는 저장·도메인 경계를 제공한다.

## 배경

현재 `src/domain/room-document.ts`는 v1/v2 저장 스키마, 레거시 변환, 도메인 타입, 의미 검증과 writer 역할을 한 파일에서 수행한다. 루트와 중첩 객체의 `.strict()`는 미래 필드를 포함한 문서를 거부하며, `SetScore`는 두 점수를 필수로 요구하고 `winner`만 선택적으로 허용해 승자 전용 세트에도 0:0 점수를 만들어야 한다.

`src/server/room-application-service.ts`는 저장 문서를 파싱한 결과를 직접 변경한 뒤 같은 strict schema로 다시 직렬화한다. 이 구조에서는 저장 형식의 진화, 도메인 의미 검증, 알 수 없는 필드 보존 정책을 독립적으로 다루기 어렵다. 기존 Task #41의 v1/v2 dual-read/single-write 정책과 Task #42의 typed Realtime change 계약은 유지하되, 이번 task에서 저장 codec과 도메인 모델의 책임을 다시 나눈다.

## 범위

### 포함

- 저장 문서의 관대한 decoder와 정식 writer를 도메인 모델·검증에서 분리
- 상세 점수 `{ playerAScore, playerBScore }`와 승자 전용 `{ winner }` 결과를 명시적인 union으로 표현
- v1/v2 문서 및 기존 `{ 0, 0, winner }` 세트 읽기 호환과 다음 쓰기 시 `{ winner }` 정규화
- 필수 식별자, 경기 상태, 방 모드, 대진·참가자 참조 관계에 대한 도메인 검증 유지
- 알 수 없는 추가 필드를 이유로 문서 전체를 거부하지 않고, 무관한 mutation에서 해당 필드를 보존하는 정책 구현
- 드래프트, 완료 결과, Realtime match change, snapshot 투영 경계의 새 도메인 모델 적용
- 승자 전용 경기의 완료·수정·재완료 및 codec round-trip 회귀 검증
- Task #64가 사용할 수 있는 선행 도메인 계약 확정

### 제외

- Task #64의 화면 UX 구현
- Supabase 테이블 또는 RPC 구조 변경과 운영 데이터 일괄 마이그레이션
- 경기 규칙, 순위 규칙, Realtime 전송 방식 변경
- 외부 API 또는 새 런타임 의존성 추가

## 설계 방향

- `src/domain/room-document.ts`에는 애플리케이션이 사용하는 경기방 도메인 타입, 결과 union과 의미 검증을 두고, 저장 버전·레거시 shape·정규화는 별도 codec 모듈로 분리한다.
- decoder는 알려진 필수 필드의 타입과 도메인 의미 오류는 거부하되 저장 문서의 알 수 없는 추가 필드는 허용한다. writer는 현재 canonical shape를 쓰면서 기존 문서의 알 수 없는 필드를 무관한 mutation에서 보존한다.
- 상세 점수와 승자 전용 결과는 서로 배타적인 union으로 만들며, 방의 `detailedScoreEnabled`와 세트 variant가 일치하는지 도메인 경계에서 검증한다.
- v1/v2 레거시 입력은 현재 도메인 모델로 변환하고, winner와 함께 0:0 점수가 저장된 기존 승자 전용 세트는 winner-only variant로 정규화한다. 신규·변경 저장은 현재 schema version의 canonical writer만 사용한다.
- Realtime change는 저장용 raw 문서가 아니라 검증된 도메인 match 계약을 계속 전송한다. snapshot과 화면 어댑터는 union을 명시적으로 좁혀 점수형 결과에만 점수 계산을 적용한다.
- 기존 `RoomDocumentStore` 포트와 CAS 저장 흐름을 유지하고 새 저장소 추상화나 외부 의존성을 추가하지 않는다.

## 문서 위치 판단

저장 문서와 도메인 경계는 기여자·유지보수자가 따라야 하는 공식 아키텍처 계약이므로 기존 공식 문서 루트의 `docs/architecture.md`를 수정한다. task별 계획·검증·결과는 Hyper-Waterfall 작업 산출물이므로 `mydocs/`의 표준 위치에 둔다. 별도 제품 문서 파일이나 `mydocs/manual/` 문서는 만들지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자·유지보수자 | `docs/architecture.md` | `mydocs/tech/task_73_room_document_codec.md` | 기존 JSONB 문서 계약과 계층 경계의 진실 원천이므로 codec·도메인 분리와 호환 정책을 같은 문서에서 갱신한다. |
| `mydocs/plans/task_73*.md`, `mydocs/working/task_73_stage*.md`, `mydocs/report/task_73_report.md` | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/` 표준 폴더 | `docs/` | 이슈별 계획·승인·검증 결과이며 공개 제품 계약이 아니다. |

## 예상 변경 파일

신규:

- `src/domain/room-document-codec.ts`
- 필요 시 codec fixture 또는 전용 테스트 파일

수정:

- `src/domain/room-document.ts`
- `src/domain/tournament-types.ts`
- 결과 union을 소비하는 `src/domain/` 계산 모듈
- `src/domain/room-events.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- 결과 union을 투영·표시하는 `src/app/r/[roomCode]/` 하위 모델 모듈
- `tests/room-document.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-realtime-mutations.test.ts`
- 승자 전용·순위·snapshot 관련 회귀 테스트
- `docs/architecture.md`

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_73.md`
- `mydocs/plans/task_73_impl.md`
- `mydocs/working/task_73_stage{N}.md`
- `mydocs/report/task_73_report.md`

## 잠정 단계

- **Stage 1 — 저장 codec과 도메인 결과 계약 분리**
  - 저장 raw shape, decoder, canonical writer, 도메인 문서·세트 union의 책임과 API를 구현한다.
  - v1/v2, 레거시 winner-only 정규화, 필수 필드 거부와 알 수 없는 필드 보존을 단위 테스트로 고정한다.
- **Stage 2 — mutation·Realtime·snapshot 경계 전환**
  - application service의 생성·조회·CAS mutation을 새 codec에 연결하고 Realtime change와 snapshot 투영이 도메인 union을 사용하도록 전환한다.
  - 무관한 mutation에서 알 수 없는 필드가 유지되고 canonical writer가 변경된 결과만 정규화하는지 검증한다.
- **Stage 3 — 결과 소비자와 승자 전용 회귀 정비**
  - 점수 계산, 순위, 편집·표시 모델이 결과 union을 안전하게 좁히도록 정비한다.
  - 승자 전용 경기 완료·수정·재완료, 상세 점수 경기와 실시간 match change 회귀 테스트를 추가한다.
- **Stage 4 — 공식 계약 갱신과 통합 검증**
  - `docs/architecture.md`의 JSONB codec, 도메인 모델, 호환·필드 보존 정책을 실제 구현과 맞춘다.
  - 전체 lint, test, build와 구조 경계 검증을 수행해 Task #64 선행 조건 충족을 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/room-document.test.ts`
  - 상세 점수·승자 전용 union, v1/v2 변환, 레거시 0:0 winner 정규화, unknown-field round-trip 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts`
  - 생성·조회·CAS 재시도와 무관한 mutation의 unknown-field 보존 확인
- Stage 3
  - `pnpm test`
  - 승자 전용 완료·수정·재완료, 상세 점수, 순위, snapshot·Realtime 회귀 확인
- Stage 4
  - `node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts`
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`

### 통합 검증

- 승자 전용 세트의 정식 저장 JSON에는 `winner`만 있고 점수 필드가 없다.
- 상세 점수 세트에는 `playerAScore`와 `playerBScore`가 모두 필수이며 winner-only 필드와 혼합되지 않는다.
- v1/v2 및 기존 `{ playerAScore: 0, playerBScore: 0, winner }` 문서를 읽고 다음 쓰기에서 canonical 형태로 정규화한다.
- 알 수 없는 추가 필드가 문서 decode를 실패시키지 않고 무관한 mutation 뒤에도 보존된다.
- 필수 식별자, 참조 관계, 경기 상태와 방 모드에 맞지 않는 문서는 계속 거부한다.
- 승자 전용 경기가 완료·수정·재완료되고 Realtime·snapshot·순위 결과가 일관된다.
- Task #64가 가짜 점수 없이 새 도메인 결과 계약을 사용할 수 있다.
- `pnpm verify`와 `git diff --check`가 통과한다.
- `git status --short`가 PR 준비 전 빈 출력이다.

## 리스크

- **알 수 없는 필드 보존과 삭제 의미 충돌**: raw 문서에 canonical 결과를 병합할 때 제거되어야 할 레거시 점수나 상태별 금지 필드가 되살아날 수 있다. 알려진 필드는 writer가 완전히 소유해 교체하고, 알 수 없는 필드만 보존하는 경계를 테스트로 고정한다.
- **union 전파 범위 확대**: 기존 `SetScore` 소비자가 숫자 점수를 항상 가정한다. 타입 오류를 억제하지 않고 계산·표시·snapshot 경계별로 variant narrowing을 적용하며 전체 테스트로 누락을 찾는다.
- **레거시 문서 오인 정규화**: 0:0과 winner가 함께 있는 입력을 상세 점수 결과로 잘못 해석할 수 있다. 방 모드와 winner 존재를 함께 사용해 변환하고 모순된 혼합 입력은 거부한다.
- **Realtime 계약 불일치**: 저장 raw shape를 이벤트에 노출하면 클라이언트 계약까지 느슨해질 수 있다. 이벤트는 검증된 도메인 match schema를 유지하고 parser·적용 테스트를 함께 갱신한다.
- **Task #64와 변경 충돌**: #64 브랜치가 기존 결과 shape를 전제로 진행 중이다. 이번 task에서는 #64 UI를 수정하지 않고, 병합 후 #64가 새 계약을 기준으로 재개하도록 선행 관계를 유지한다.

## 승인 요청 사항

- 저장 codec을 별도 모듈로 분리하고 도메인 모델에는 상세 점수/승자 전용 결과 union과 의미 검증을 두는 방향
- 알려진 필드는 canonical writer가 소유하고 알 수 없는 필드는 무관한 mutation에서 보존하는 정책
- v1/v2와 기존 0:0 winner 문서를 읽되 다음 쓰기에서 winner-only canonical 형태로 정규화하는 호환 정책
- Realtime event에는 raw 저장 shape가 아닌 검증된 도메인 match 계약을 유지하는 방향
- `docs/architecture.md`를 공식 계약 진실 원천으로 갱신하고 별도 제품 문서를 만들지 않는 문서 위치 판단
- 잠정 4개 Stage와 Task #64 UI, Supabase 스키마, 규칙 변경, 일괄 마이그레이션을 제외하는 범위

승인되면 `task_73_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
