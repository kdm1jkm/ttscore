# Task #41 최종 보고서 — JSONB 문서 지향 구조 단순화

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)

## 작업 요약

- 대상 이슈: #41
- 단계 수: 4
- 작업 목적: 경기방 JSONB를 문서 지향적으로 정리하되 참가자 이름을 키로 사용하지 않고 안정 UUID와 도메인 의미를 보존한다.

Task #41은 `schemaVersion: 1`의 평면 참가자 참조를 `playerA`·`playerB` 스냅샷으로 바꾸고, v1 호환 읽기와 v2 단일 쓰기를 구현했다. 참가자·대진 UUID, 라운드·순서·상태·점수·초안 시각은 그대로 유지하며 status와 맞지 않는 빈 `sets`·null `draft`만 저장하지 않는다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/room-document.ts` | v1/v2 strict schema, v1→v2 변환, v2 직렬화와 스냅샷 일관성 검증을 추가했다. | 저장 문서 호환·무결성 |
| `src/server/room-application-service.ts` | 생성·조회·CAS mutation을 v2 경계에 연결하고 상태별 대진 객체를 교체하도록 전환했다. | 방 생성·참가자·대진·점수 저장 |
| `src/server/room-snapshot-projector.ts` | 대진 player snapshot에서 외부 `RoomSnapshot`을 직접 투영한다. | 현황·순위·Realtime 소비 계약 |
| `src/domain/room-handicap.ts`, `src/domain/tournament-types.ts` | player snapshot 부수 기반 핸디캡 진입점과 정확한 종료 상태 반환 타입을 추가했다. | 핸디캡·상태 전이 |
| `tests/room-document.test.ts`, `tests/room-application-service.test.ts` | v1 호환, v2 키 모양, UUID·semantic field, CAS 재시도와 순위 회귀를 고정했다. | 자동 회귀 검증 |
| `scripts/verify-local-supabase.mjs` | 실제 v1 JSONB, 무쓰기 조회, CAS 충돌, v2 저장과 크기 비교를 검증한다. | 로컬 Supabase 통합 검증 |
| `docs/architecture.md` | 최종 JSONB aggregate 구조, 중복 조건, 버전 호환과 롤백 제약을 공식화했다. | 기여자·유지보수자 아키텍처 계약 |
| `mydocs/tech/task_41_jsonb_structure.md`, `mydocs/plans/task_41*.md`, `mydocs/working/task_41_stage*.md` | 조사 근거, 계획, 단계 결과를 기록했다. | 작업 추적·설계 근거 |
| `mydocs/orders/20260716.md` | Task #41을 완료 상태로 갱신하고 main의 Task #33 완료 행도 보존했다. | 오늘할일 보드 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| JSONB 키 조사·표본 | `mydocs/tech/` | `mydocs/tech/task_41_jsonb_structure.md` | OK | 수행계획서의 이슈별 기술 조사 위치 판단과 일치 |
| 공식 JSONB 계약 | `docs/` | `docs/architecture.md` | OK | 수행계획서의 공식 아키텍처 문서 위치 판단과 일치 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_41.md`, `task_41_impl.md` | OK | 이슈 기반 계획서 표준 위치와 일치 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_41_stage1.md` ~ `stage4.md` | OK | Stage별 보고서 표준 위치와 일치 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_41_report.md` | OK | 최종 보고서 표준 위치와 일치 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 저장 문서 버전 | v1 | v2 (v1 dual-read 유지) |
| 대진의 참가자 표현 | `playerAMemberId`, `playerBMemberId` + 루트 참가자 조합 | `playerA`, `playerB` 스냅샷의 `memberId`, 이름, 부수 |
| 상태 불일치 placeholder | 모든 대진의 `sets: []`, `draft: null` 가능 | status에 맞는 `draft` 또는 `sets`만 저장 |
| 3인·3경기 대표 JSONB | 1,434B | 1,646B (+14.8%) |
| 실제 한 경기 진행 JSONB | 659B (v1) | 834B (v2, +26.6%) |
| 전체 자동 테스트 | 최종 검증 기준 미실행 | 181건 통과 |

크기 증가는 참가자 이름과 부수를 대진 안에서 완결해 읽기 지역성을 얻기 위한 의도적인 비용이다. 표본별 증가율은 고정 루트 필드와 대진 수의 비율에 따라 달라진다.

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 제거·유지 근거와 최신 계약 확인 | OK — [기술 조사](../tech/task_41_jsonb_structure.md)와 [공식 아키텍처 문서](../../docs/architecture.md)에 키별 판단·중복 조건·호환 정책을 기록했다. |
| 최신 저장 JSONB에 평면 참가자 참조 없음 | OK — v2 직렬화·서비스·Supabase 검증이 `playerAMemberId`·`playerBMemberId` 부재를 확인했다. |
| 이름은 키가 아니며 UUID·semantic field 보존 | OK — player snapshot의 `memberId`, `displayName`, `skillLevel`과 대진 UUID·라운드·순서·상태·점수·초안 시각을 테스트·실제 JSONB로 확인했다. |
| v1 호환 읽기와 최초 변경 시 v2 저장 | OK — 단순 조회는 revision 1/v1을 유지하고, 실제 CAS 재시도 뒤 revision 3/v2로 저장됨을 로컬 Supabase에서 확인했다. |
| CAS·사용자 기능·순위 회귀 | OK — 서비스 테스트와 전체 테스트 181건이 통과했다. |
| RLS·RPC·Realtime 경계 유지 | OK — 기존 로컬 Supabase rate limit, 익명 Auth, private Realtime 검증과 schema 검증이 통과했다. |
| 전체 빌드·정적 검증 | OK — 최신 main 병합 뒤 `pnpm verify`에서 Biome 195개 파일, 테스트 181건, Next.js 16.2.10 프로덕션 빌드가 통과했다. |
| 로컬 서버 정리 | OK — 성공한 Stage 4 통합 검증 뒤 `pnpm supabase:down`과 `docker compose ps -a`로 TTScore 컨테이너 미잔존을 확인했다. |

### 단계별 검증 결과

- Stage 1: [목표 구조와 키별 판단](../working/task_41_stage1.md) — 안정 UUID·semantic field 보존, 이름·배열 위치 식별 금지, 대표 표본 비교를 확정했다.
- Stage 2: [버전 호환 문서 스키마](../working/task_41_stage2.md) — v1→v2 strict 변환·v2 직렬화와 전용 테스트 7건을 통과했다.
- Stage 3: [문서 지향 읽기·쓰기 전환](../working/task_41_stage3.md) — 서비스·프로젝터·핸디캡을 snapshot 기반으로 전환했고, 최신 main 병합 뒤 전체 테스트 181건을 통과했다.
- Stage 4: [Supabase 통합 검증과 공식 문서화](../working/task_41_stage4.md) — 실제 JSONB·CAS·Realtime 검증, 크기 비교, 공식 계약 반영과 컨테이너 종료를 완료했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 참가자 스냅샷 중복으로 JSONB 크기가 증가한다. 참가자·대진 수가 큰 방의 실제 운영 크기는 별도 관찰이 필요하다.
- v2가 저장된 방은 v1 전용 애플리케이션에서 읽을 수 없다. 롤백 대상도 반드시 v2 read를 지원해야 한다.
- 기존 v1 데이터가 앱에서 만들 수 없는 상태·점수 모순을 가지면 추정 복구하지 않고 strict 검증 오류로 처리한다.
- 최종 PR 직전 추가 Supabase 재실행은 다른 작업의 활성 로컬 스택과 공유 Docker 환경의 포트·역할 초기화 간섭으로 완료하지 못했다. 동일 코드의 성공한 Stage 4 통합 검증 결과는 보존했으며, 병합 후에는 `pnpm verify`를 다시 통과했다.

### 후속 작업 후보

- 운영 데이터에서 v1·v2 비율과 실제 문서 크기를 관측할 필요가 생기면 별도 이슈로 등록한다.
- 대진 생성 뒤 참가자 편집 잠금 정책을 완화하려면 player snapshot 갱신 또는 과거값 보존 정책을 별도 이슈로 결정한다.

## 작업지시자 승인 요청

- 최종 보고서, 수용 기준 검증 결과와 main 병합 충돌 해소를 기록했으며, 승인에 따라 `publish/task41` 원격 브랜치와 main 대상 Open PR을 게시한다.
