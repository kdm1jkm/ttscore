# Proposal

## Why

현재 점수 입력은 서버의 현재 점수에 증감을 적용하지만 직접 정정·초기화는 절대값으로 덮어쓰고, 브라우저의 mutation ID 중복 제거는 영속 저장의 재전송 방지를 보장하지 않는다. 점수 변경을 로컬 관측값 기준의 불변 증감 연산으로 통일하여 동시 입력·중복 전달·전송 순서와 무관하게 동일한 점수 상태로 수렴하도록 한다.

## What Changes

- 상세 점수의 `step`, 직접 정정, 초기화를 모두 고유 ID를 가진 정수 증감 연산으로 표현한다. 정정은 `목표 점수 - 당시 로컬 점수`, 초기화는 `0 - 당시 로컬 점수`로 한 번만 계산한다.
- 독립 연산은 합산하고 동일 ID의 동일 연산은 한 번만 반영한다. 로컬 5점에서 두 기기의 `+1`은 7점, 10점 정정과 동시 `+1`은 11점, 초기화와 동시 `+1`은 1점이다.
- 서버와 브라우저가 동일한 연산 집합 병합·점수 투영을 사용한다. 영속 승인 연산과 임시 optimistic 연산을 분리하고, 점수 pending을 전체 경기 snapshot으로 덮어쓰지 않는다.
- Postgres 문서에 기준 점수와 승인 연산 ID·내용을 영속 저장한다. CAS 재시도와 저장 성공 후 응답 유실에 따른 동일 요청 재전송에도 중복 득점이 발생하지 않는다.
- **BREAKING** 상세 점수의 직접 정정·초기화는 서버 최신값을 강제 지정하거나 점수 필드를 삭제하지 않는다. 당시 로컬 관측값에서 계산한 증감만 반영하므로 동시 입력이 있으면 결과가 입력한 목표값과 다를 수 있고, 초기화는 숫자 0을 목표로 한다.
- **BREAKING** 상세 점수 쓰기 계약과 저장 문서 버전을 전환하고 모든 상세 점수 쓰기 경로를 이 계약으로 이행한다. 기존 데이터의 점수·서브·핸디캡·경기 상태·소유권은 보존한다.
- 방 설정·참가자·대진·서브·승자만 기록하는 모드는 CRDT로 전환하지 않는다. 기존 편집 권한, 서버 경기 판정, private Broadcast, CAS 저장과 DB-backed 복구는 유지한다.

## Capabilities

### New Capabilities

- `room-score-sync`: 경기방 상세 점수의 로컬 기준 증감 생성, 교환·결합·멱등 병합, 영속 중복 제거와 화면 수렴.

### Modified Capabilities

없음. 현재 등록된 기본 명세가 없으므로 기존 제품 문서를 일괄 명세화하지 않고 이번 변경의 점수 동기화 계약만 추가한다.

## Impact

- 도메인: `src/domain/room/scoring.ts`, `document.ts`, `document-codec.ts`, `document-extensions.ts`, `events.ts`, `match-results.ts`와 신규 순수 점수 CRDT 모듈.
- 서버: `src/server/room/application-service.ts`, `match-mutation.ts`, snapshot projector와 Supabase room 저장·record 변환. 새 문서 버전의 소유권 분기는 Competition 연동에서도 함께 이행한다.
- 클라이언트: `src/app/_actions/room/`의 입력 계약, `src/app/r/[roomCode]/_live/`의 optimistic·authoritative 모델, 경기 입력 화면과 상세 점수 정정·세트 편집 호출자.
- 저장소: `supabase/migrations/`의 문서 버전 전환과 RPC 제약, `supabase/schema.sql`의 신규 DB 초기화 계약. DB와 기존 Supabase 전송을 유지하며 새 동기화 서비스나 범용 협업 라이브러리는 추가하지 않는다.
- 검증·문서: 기존 점수·문서·서비스·Realtime 테스트, 실제 두 화면의 동시 입력 및 재연결 검증, `docs/architecture.md`, `docs/testing.md`.
