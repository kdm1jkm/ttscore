# Task #73 최종 보고서

GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)

## 작업 요약

- 대상 이슈: #73
- 단계 수: 5
- 작업 목적: 경기방 저장 row와 도메인 모델을 분리하고 설정별 유효 상태를 union으로 표현한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `supabase/schema.sql` | 안정 metadata 5개와 원자적 create/replace RPC를 추가했다. | DB schema, migration, transaction |
| `src/domain/room-document-codec.ts` | 이전 저장 형식과 v3 row 사이의 codec 및 unknown 보존을 구현했다. | 저장 호환성 |
| `src/domain/room-document.ts`, `src/domain/tournament-*.ts` | 설정과 결과를 유효한 variant 중심의 domain union으로 재구성했다. | 도메인 검증, 경기 계산 |
| `src/server/**` | typed row를 읽고 쓰며 legacy 조회와 최초 mutation 전환을 처리한다. | 생성, 조회, CAS mutation |
| `src/app/r/[roomCode]/**` | canonical 설정·결과 union을 사용하도록 화면 모델을 전환했다. | 경기방 설정, 입력, 현황 표시 |
| `scripts/verify-local-supabase.mjs` | backfill, v3 전환, CAS와 transaction rollback 통합 검증을 추가했다. | 로컬 통합 검증 |
| `docs/architecture.md` | metadata와 JSONB의 책임, 호환성, 원자성 원칙을 문서화했다. | 공식 아키텍처 문서 |
| `tests/*.test.ts` | schema, codec, 서비스, Realtime, 화면과 winner-only 회귀를 보강했다. | 자동 회귀 검증 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `docs/architecture.md` | `docs/architecture.md` | `docs/architecture.md` | OK | 수행계획서의 공식 아키텍처 문서 위치와 일치한다. |
| 작업 계획·단계 보고서 | `mydocs/plans`, `mydocs/working` | 계획된 경로 | OK | 하이퍼-워터폴 내부 작업 문서 정책과 일치한다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 최신 저장 형식 | JSONB 중심 v2 | metadata column + JSONB v3 |
| 실제 metadata column | 0개 | 승인된 5개 |
| 결과 모델 | 점수와 승자 필드 혼합 가능 | detailed / winner-only 분리 union |
| 단계별 보고서 | 0개 | 5개 |
| 전체 자동 테스트 | Task 시작 기준 | 231개 통과 |
| Task 변경량 | 해당 없음 | 62개 파일, 3,195줄 추가, 942줄 삭제 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| metadata column은 승인된 5개만 사용한다. | OK — schema와 정적 테스트로 확인했다. |
| JSONB에는 비정규 aggregate와 조건부 설정만 저장한다. | OK — codec 및 domain 테스트로 확인했다. |
| legacy 조회는 쓰지 않고 최초 mutation에서 v3로 전환한다. | OK — 서비스 테스트와 실제 DB 시나리오로 확인했다. |
| create/replace는 metadata, JSONB, revision과 관련 기록을 원자적으로 처리한다. | OK — schema 검사와 강제 실패 rollback 시나리오로 확인했다. |
| 설정과 결과의 불가능한 조합을 union과 runtime 검증으로 차단한다. | OK — TypeScript, codec, 경기 계산 테스트로 확인했다. |
| winner-only 결과에 가짜 점수가 남지 않는다. | OK — 완료·수정·재완료 회귀 테스트로 확인했다. |
| unknown 확장 필드를 관련 없는 mutation에서 보존한다. | OK — codec 단위 테스트와 CAS 통합 시나리오로 확인했다. |
| 전체 품질 검증을 통과한다. | OK — lint, 테스트 231개, production build 통과. |

### 단계별 검증 결과

- Stage 1: [task_73_stage1.md](../working/task_73_stage1.md) — metadata column과 원자 저장 RPC
- Stage 2: [task_73_stage2.md](../working/task_73_stage2.md) — row codec과 domain union
- Stage 3: [task_73_stage3.md](../working/task_73_stage3.md) — store, application, Realtime, snapshot 경계
- Stage 4: [task_73_stage4.md](../working/task_73_stage4.md) — 계산·화면 소비자와 winner-only 회귀
- Stage 5: [task_73_stage5.md](../working/task_73_stage5.md) — 공식 문서와 로컬 Supabase 통합 검증

## 잔여 위험과 후속 작업

### 잔여 위험

- 운영 데이터에 변환할 수 없는 legacy row가 있으면 migration이 의도적으로 중단된다. 배포 전 데이터 점검과 backup이 필요하다.
- rollback 대상 버전도 v3 metadata column과 저장 형식을 읽을 수 있어야 한다.

### 후속 작업 후보

- 실제 배포 전 운영 legacy 데이터 사전 점검 절차를 별도 운영 작업으로 수행한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
