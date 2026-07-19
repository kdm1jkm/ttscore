# Task #118 최종 보고서

GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)

## 작업 요약

- 대상 이슈: #118
- 단계 수: 6
- 작업 목적: 운영 `realtime.messages` 당일 파티션 누락으로 생성 후 세부 점수 수정이 실패하는 문제를 확인·복구하고, 저장이 Realtime 파티션 상태에 의존하지 않도록 수정하며 local 회귀 검증과 경량 CI 계약 검증을 추가한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/plans/task_118.md` | 작업 범위·수용 기준·문서 위치 판단 기록 | 작업 추적 |
| `mydocs/plans/task_118_impl.md` | Stage 1~5 수행·검증 계획 기록 | 작업 절차 |
| `mydocs/working/task_118_stage1.md` | 운영 파티션 누락 원인과 migration drift 배제 기록 | 운영 진단 |
| `mydocs/working/task_118_stage2.md` | local current-day partition guard와 회귀 검증 기록 | local 검증 |
| `mydocs/working/task_118_stage3.md` | 운영 Realtime 복구·저장·Broadcast 스모크 기록 | 운영 검증 |
| `mydocs/working/task_118_stage4.md` | 통합 검증·수용 기준·생성 후 세부 점수 수정 스모크 기록 | 최종 검증 |
| `mydocs/working/task_118_stage5.md` | 파티션 독립 저장·local Realtime 검증 기록 | 단계 검증 |
| `mydocs/working/task_118_stage6.md` | CI Supabase 기동 제거와 검증 범위 분리 기록 | 단계 검증 |
| `supabase/migrations/20260719153000_decouple_room_broadcast.sql` | 저장 RPC에서 `realtime.messages` 직접 insert 제거 | 재발 방지 |
| `src/server/data/realtime-broadcast.ts` | 서버측 private WebSocket Broadcast와 발행 실패 격리 | 저장·발행 분리 |
| `scripts/verify-local-supabase.mjs` | 구독 후 파티션 생성·파티션 제거 후 저장·Broadcast 회귀 검증 | local·CI 장애 검증 |
| `.github/workflows/verify.yml` | CI에서 local Supabase 단계를 제거하고 표준 `pnpm verify`만 실행 | 원격 자동 검증 |
| `tests/integration/supabase/realtime-publish.test.ts` | 저장/발행 분리와 current-day partition 계약 회귀 테스트 | 자동 테스트 |
| `tests/integration/supabase/supabase-verify-workflow.test.ts` | CI가 local Supabase에 의존하지 않는 계약 회귀 테스트 | 자동 테스트 |
| `mydocs/report/task_118_report.md` | 모든 Stage와 수용 기준을 장기 보관용으로 요약 | 최종 인계 |

운영 `realtime.messages` 관리 테이블 자체는 변경하지 않았다. 애플리케이션 migration으로 경기방 저장과 private Broadcast 발행을 분리했고, 운영 복구는 Supabase Realtime WebSocket 연결로 관리형 partition 생성을 유도하는 지원 경로만 사용했다.

## 문서 위치 검증

공식 제품·배포 문서는 변경하지 않았고, 수행계획서가 정한 작업 문서 위치인 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`에만 task 문서를 추가했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 작업 계획·단계·최종 보고서 | `mydocs/` 하위 task 문서 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | `mydocs/plans/task_118_impl.md`의 문서 위치 판단과 일치 |
| 공식 배포 문서 | 변경 없음 | 변경 없음 | OK | 운영 절차는 task 보고서에 기록하고 제품 문서는 변경하지 않음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| local Realtime current-day partition 검증 | 없음 | 생성 확인·누락 시나리오·local 실행 명령 추가 |
| 애플리케이션 migration | 4개 | 5개, 운영 dry-run에서 신규 1개 적용 예정 |
| 전체 자동 테스트 | 309개 통과 | 326개 통과 |
| lint 검사 파일 | 223개 검사 | 231개 검사, 오류·수정 없음 |
| 파티션 없는 저장 회귀 | `23514`로 실패 | 저장 revision 증가·데이터 보존 성공 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 운영 경기방 생성·수정 성공 | OK — 복구 후 운영 합성 경기방에서 생성 후 세부 점수 수정 2회 성공 |
| `23514` 및 `no partition of relation "messages" found for row` 재발 방지 | OK — 저장 RPC가 `realtime.messages`에 직접 insert하지 않고, local에서 파티션 제거 후 저장 성공 |
| 저장 결과가 Realtime 구독 화면에 반영 | OK — local private WebSocket Broadcast 수신, 기존 운영 private Broadcast 스모크 통과 |
| 현재·다음 경계에서 실패 방지 또는 사전 탐지 | OK — local 검증이 구독 후 current-day partition 생성과 누락 상태를 확인하며, 표준 CI는 해당 검증을 실행하지 않음 |
| 관련 테스트와 배포 검증 통과 | OK — lint, 전체 326 tests, build, local Supabase verify, migration dry-run 통과 |

### 단계별 검증 결과

- Stage 1: [운영 Realtime 파티션 원인 조사](../working/task_118_stage1.md) — 당일 partition 부재와 관리 주체 문제를 확인하고 migration drift를 배제했다.
- Stage 2: [Realtime 파티션 재발 방지 검증 보완](../working/task_118_stage2.md) — local current-day guard, 회귀 테스트, 원자적 Broadcast·rollback 검증을 추가했다.
- Stage 3: [운영 경기방 저장과 Realtime 스모크 검증](../working/task_118_stage3.md) — 운영 partition 복구, 기본 저장·Broadcast, port 10118을 확인했다.
- Stage 4: [통합 검증 결과 정리](../working/task_118_stage4.md) — 전체 자동 검증과 생성 후 세부 점수 수정 1→2 스모크를 최종 확인했다.
- Stage 5: [파티션 독립 저장과 local Realtime 검증](../working/task_118_stage5.md) — 저장/발행 분리, 파티션 없는 저장, WebSocket Broadcast, local 파티션 검증을 추가했다.
- Stage 6: [CI Supabase 기동 제거](../working/task_118_stage6.md) — 표준 Verify workflow에서 Docker 기반 Supabase 실행을 제거하고 계약 테스트로 비의존성을 고정했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 최초 partition 누락의 관리형 Realtime 내부 원인(janitor·tenant health·service trigger 중 어느 경로인지)은 service log가 없어 확정하지 않았다.
- 저장과 Broadcast는 분리된 eventual delivery다. Realtime 발행 장애 시 저장은 보존되지만 다른 구독 화면 반영은 재연결·복구 시점까지 지연될 수 있다.
- 새 애플리케이션 migration은 PR merge 후 배포 workflow가 적용해야 하며, 현재 운영 DB에는 아직 적용하지 않았다.
- 운영 anonymous sign-in은 비활성화되어 있어 스모크는 임시 확인 사용자로 수행했다.
- `local:final`은 앱 기동 후 중단 신호를 기다리는 대화형 절차이므로 비대화식 직접 실행은 timeout될 수 있다. 동일 `runLocalFinal` 경로의 controlled stop과 컨테이너 정리는 성공했다.
- 표준 GitHub Actions Verify는 실행 시간 절감을 위해 실제 local Supabase를 기동하지 않는다. 파티션 생성·누락 저장 시나리오는 로컬 또는 별도 통합 환경에서 수행해야 한다.

### 후속 작업 후보

- hosted Realtime partition 생성·tenant health 상태에 대한 운영 모니터링 또는 알림을 별도 task로 검토한다.
- 운영 service log 접근이 가능해지면 최초 누락의 내부 생성 경로를 보강 조사한다.

## 작업지시자 승인 요청

- Stage 5 변경과 최종 보고서 갱신을 기준으로 `publish/task118` head를 갱신하고 main 대상 PR Verify Check를 재확인한다.
- 운영 migration은 PR merge 후 배포 workflow의 기존 승인 조건으로 적용하며, merge 전 수동 완료 처리는 하지 않는다.
