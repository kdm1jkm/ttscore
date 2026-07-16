# 수행계획서 — Task #41

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)

## 목적

경기방 한 건을 저장하는 JSONB 문서에서 실제 읽기·갱신에 필요하지 않거나 다른 값에서 안전하게 계산할 수 있는 키를 식별해 제거한다. 저장 형식을 단순화하되 기존 경기방과 신규 경기방이 같은 사용자 기능을 제공하고, revision 기반 CAS 저장과 데이터 일관성을 유지하도록 한다.

제거 대상과 유지 이유를 근거 표로 남기고, 변경 전후 JSONB 표본과 코드 참조 검색 결과로 단순화 효과를 검증한다.

## 배경

선행 이슈 [#25](https://github.com/kdm1jkm/ttscore/issues/25)에서 방 상태를 Supabase `rooms.data` JSONB 문서 한 행으로 옮겼다. 현재 `src/domain/room-document.ts`의 v1 문서는 방 설정, 참가자, 대진을 한 문서에 저장하지만, 관계형 모델에서 옮겨 온 식별자·순서·상태 키와 계산 가능한 값이 그대로 남아 있다. `src/server/room-application-service.ts`와 `src/server/room-snapshot-projector.ts`는 이 저장 형식을 직접 변경하고 사용자용 `RoomSnapshot`으로 투영한다.

현재 파서는 알 수 없는 키를 거부하는 엄격한 단일 v1 스키마이므로 키 제거만 수행하면 기존 데이터 로딩이 깨질 수 있다. 따라서 저장 키 조사는 기존 기능의 식별·참조·정렬·상태 전이 요구를 함께 확인하고, 호환 읽기와 최신 형식 쓰기를 분리해야 한다.

## 범위

### 포함

- 현재 JSONB 키별 생성·읽기·갱신·검증 사용처와 파생 가능 여부 조사
- 제거 대상, 유지 대상과 각각의 근거를 변경 전후 표본과 함께 기록
- 단순화된 최신 방 문서 스키마와 내부 정규화 경계 정의
- 기존 v1 문서 호환 읽기와 신규 문서·갱신 문서의 최신 형식 저장
- 저장 형식 변경에 맞춘 애플리케이션 서비스와 스냅샷 투영 로직 보정
- 기존 데이터 로딩, 신규 데이터 저장·갱신, CAS 충돌, 경기 상태와 순위 회귀 검증
- 공식 아키텍처 문서에 방 JSONB 구조, 호환 정책과 제약 사항 반영

### 제외

- Supabase 자체 또는 `rooms` 한 문서 저장 방식 교체
- 근거 없이 모든 데이터를 한 객체에 중복 저장하는 변경
- 사용자용 `RoomSnapshot` 계약, 사용자 기능 또는 경기 규칙 변경
- revision 기반 CAS, 요청 제한, RLS와 보안 경계 변경
- 실시간 구독 도입 또는 동작 변경([#42](https://github.com/kdm1jkm/ttscore/issues/42))
- 승인 없이 운영 데이터 전체를 일괄 변환하는 파괴적 마이그레이션

## 설계 방향

- 각 키는 `저장 필수`, `다른 값에서 안전하게 파생`, `호환성에만 필요`, `미사용`으로 분류한다. 단순히 이름이 관계형 모델과 비슷하다는 이유만으로 제거하지 않는다.
- 경기·참가자 식별과 참조 무결성, 배열 재정렬 뒤의 안정성, `corrected` 같은 사용자 동작 구분에 필요한 값은 유지한다. 계산이 결정적이고 기존 동작을 보존할 수 있는 값만 제거한다.
- 저장 문서 버전은 기존 데이터를 구분하는 호환 경계로 유지한다. v1 문서를 읽어 최신 내부 문서로 정규화하고, 새 방 생성 및 이후 변경 저장은 단순화된 최신 버전만 기록하는 dual-read/single-write 방식을 우선한다.
- 기존 데이터는 읽는 순간 메모리에서 정규화하며, 최초 실제 변경의 CAS 저장 때 최신 형식으로 자연스럽게 갱신한다. 조사 결과 즉시 일괄 변환이 반드시 필요한 경우에만 별도 마이그레이션과 롤백 방안을 구현계획서에 제시하고 다시 승인받는다.
- 저장 문서와 사용자용 `RoomSnapshot`을 분리한다. 화면과 Server Action이 사용하는 스냅샷 필드·동작은 유지하고 저장 경계와 프로젝터 내부에서만 형식 차이를 흡수한다.
- 엄격한 스키마 검증과 문서 내부 참조 무결성 검사는 유지한다. 제거된 키가 신규 저장 JSONB에 다시 섞이지 않도록 직렬화 결과를 테스트한다.
- 새 추상화나 저장 계층을 추가하기보다 기존 `room-document`, `RoomApplicationService`, `room-snapshot-projector`, `RoomDocumentStore` 경계를 활용한다.
- 제품 소스 수정 전 현재 설치된 Next.js 16의 관련 `node_modules/next/dist/docs/` 가이드를 확인하고, 현재 서버 경계와 충돌하는 변경이 없는지 검토한다.

## 문서 위치 판단

JSONB 구조와 호환 정책은 서버 저장 계약과 아키텍처 제약에 해당하며 기여자가 구현 시 참조해야 한다. 저장소가 이미 공식 아키텍처 문서로 사용하는 `docs/architecture.md`를 수정하고, 조사 중의 키별 판단 근거와 표본은 작업 맥락인 `mydocs/tech/task_41_jsonb_structure.md`에 둔다. `mydocs/manual/`은 Hyper-Waterfall 운영 절차 위치이므로 사용하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자·유지보수자 | `docs/` | 신규 `docs/room-document.md` | 기존 문서가 Supabase 저장 경계와 구조 규칙을 이미 설명하므로 별도 문서 분산 없이 같은 진실 원천을 확장한다. |
| `mydocs/tech/task_41_jsonb_structure.md` | 기술 조사 | 내부 작업자·작업지시자 | `mydocs/tech/` | `docs/` | 키별 제거·유지 판단, 변경 전후 표본과 대안 비교는 이번 이슈의 조사 근거이며 공식 계약과 분리한다. |
| `mydocs/orders/20260716.md` | 작업 산출물 | 내부 작업자 | `mydocs/orders/` | 해당 없음 | 당일 task 상태를 기록하는 표준 위치다. |
| `mydocs/plans/task_41.md` | 작업 산출물 | 내부 작업자·작업지시자 | `mydocs/plans/` | 해당 없음 | 이슈 기반 수행계획서의 표준 위치다. |

## 예상 변경 파일

신규:

- `mydocs/tech/task_41_jsonb_structure.md`
- `tests/room-document.test.ts`
- `mydocs/plans/task_41_impl.md`
- `mydocs/working/task_41_stage{N}.md`
- `mydocs/report/task_41_report.md`

수정:

- `src/domain/room-document.ts`
- `src/server/room-application-service.ts`
- `src/server/room-snapshot-projector.ts`
- `tests/room-application-service.test.ts`
- `scripts/verify-local-supabase.mjs`
- `docs/architecture.md`
- `mydocs/orders/20260716.md`
- `mydocs/plans/task_41.md`

조사 결과에 따라 수정 가능:

- `src/domain/room-match-draft-snapshot.ts`
- `src/domain/room-types.ts`
- `supabase/schema.sql`
- `tests/supabase-schema.test.ts`

## 잠정 단계

- **Stage 1 — JSONB 키 사용처 조사와 목표 구조 확정**
  - 현재 키의 생성·읽기·갱신 경로, 파생 가능성, 무결성 역할을 표로 정리하고 변경 전후 대표 JSONB 표본을 작성한다.
  - 제거·유지 대상과 호환 전략이 이슈 범위 및 기존 기능 요구를 만족하는지 검색과 수동 검토로 확인한다.
- **Stage 2 — 버전 호환 스키마와 최신 저장 형식 구현**
  - v1 호환 읽기, 최신 내부 문서 정규화, 신규 저장 직렬화 경계를 구현한다.
  - 기존 v1 표본과 신규 표본의 파싱·직렬화·무결성 실패 사례를 전용 테스트로 검증한다.
- **Stage 3 — 읽기·쓰기 로직 전환과 기능 회귀 검증**
  - 방 생성, 설정·참가자·대진·점수 변경과 스냅샷 투영을 최신 형식에 맞춘다.
  - 기존 데이터와 신규 데이터에서 CAS 재시도, 상태 전이, 점수, 순위와 사용자용 스냅샷이 동일하게 동작하는지 검증한다.
- **Stage 4 — 실제 JSONB 통합 검증과 공식 문서 반영**
  - 로컬 Supabase에서 신규 저장과 기존 형식 갱신 후 JSONB 표본을 비교하고 제거 키의 잔여 참조를 확인한다.
  - `docs/architecture.md`에 현재 구조, 호환 정책과 제약을 반영한 뒤 전체 검증을 수행한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n "schemaVersion|roundIndex|sequenceIndex|playerAMemberId|playerBMemberId|status|updatedAt" src tests scripts docs`
  - 변경 전 JSONB 표본과 키별 제거·유지 근거 수동 검토
  - `git diff --check`
- Stage 2
  - `node --env-file-if-exists=.env --test tests/room-document.test.ts`
  - 신규 직렬화 결과에 제거 대상 키가 없고 v1 표본이 최신 내부 형식으로 읽히는지 확인
  - `git diff --check`
- Stage 3
  - `node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-application-service.test.ts`
  - `pnpm test`
  - 제거 대상 키의 제품 코드 참조 검색
- Stage 4
  - `pnpm env:local`
  - `pnpm supabase:up`
  - `pnpm supabase:verify`
  - `pnpm supabase:down`
  - `pnpm verify`
  - `git diff --check`

### 통합 검증

- 제거 대상 키와 유지 이유가 기술 조사 및 공식 아키텍처 문서에서 확인된다.
- 새로 저장되거나 갱신되는 JSONB에 제거 대상 키가 포함되지 않는다.
- 기존 v1 데이터와 최신 데이터에서 사용자용 스냅샷과 경기방 기능이 동일하게 동작한다.
- 기존 데이터의 호환 읽기와 최초 변경 시 최신 형식 저장이 검증된다.
- 저장 문서 내부 참조 무결성과 revision 기반 CAS가 유지된다.
- 관계형 정규화와 같은 과도한 조합 없이 한 방 문서 읽기로 주요 조회가 완성된다.
- `pnpm verify`와 필요한 로컬 Supabase 통합 검증이 통과한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **파생 가능성 오판**: 배열 재정렬, 경기 상태 교정 또는 동시 수정에서 필요한 키를 제거하면 데이터 의미가 달라질 수 있다. 모든 후보를 생성·변경 경로와 역산 가능 조건까지 추적한 뒤 제거한다.
- **기존 데이터 호환 실패**: 엄격한 v1 파서와 최신 형식을 분리하고 대표 구버전 표본을 회귀 테스트에 고정한다.
- **부분 업그레이드 혼재**: dual-read/single-write로 읽기 호환을 유지하고 저장 시 문서 전체를 최신 형식으로 기록해 한 문서 안의 혼합 버전을 허용하지 않는다.
- **데이터 크기 감소와 읽기 복잡도의 역전**: 키 수만 줄이기 위해 조회 시 반복 탐색이나 취약한 추론을 늘리지 않는다. 크기, 읽기 경로와 갱신 안정성을 함께 비교한다.
- **운영 데이터 일괄 변환 위험**: 기본 계획에서는 파괴적 일괄 마이그레이션을 하지 않는다. 필요성이 확인되면 별도 절차와 롤백 계획을 승인받는다.
- **로컬 Supabase 검증 환경**: Docker Desktop 또는 로컬 환경값이 준비되지 않으면 단위·통합 테스트 결과와 분리해 검증 한계로 기록하고, 서버가 시작된 경우 작업 후 반드시 종료한다.

## 승인 요청 사항

- 키별 근거 조사 후 안전하게 파생 가능한 값만 제거하고 안정 식별·참조·상태 의미에 필요한 값은 유지하는 기준
- 기존 v1은 읽고 신규·갱신 저장은 최신 형식만 쓰는 dual-read/single-write 호환 방향
- 기존 데이터는 최초 실제 변경 시 자연스럽게 최신 형식으로 전환하고, 파괴적 일괄 마이그레이션은 기본 범위에서 제외하는 방향
- 사용자용 `RoomSnapshot`, 경기 규칙, revision CAS와 실시간 동작을 변경하지 않는 범위
- 공식 저장 구조 문서는 기존 `docs/architecture.md`, 상세 조사 근거는 `mydocs/tech/task_41_jsonb_structure.md`에 두는 문서 위치
- 잠정 4개 Stage와 단계별·통합 검증 계획

승인되면 `task_41_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
