# Task #118 최종 보고서

GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)

## 작업 요약

- 대상 이슈: #118
- 단계 수: 4
- 작업 목적: 운영 `realtime.messages` 당일 파티션 누락으로 생성 후 세부 점수 수정이 실패하는 문제를 확인·복구하고 재발 감지 검증을 추가한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/plans/task_118.md` | 작업 범위·수용 기준·문서 위치 판단 기록 | 작업 추적 |
| `mydocs/plans/task_118_impl.md` | Stage 1~4 수행·검증 계획 기록 | 작업 절차 |
| `mydocs/working/task_118_stage1.md` | 운영 파티션 누락 원인과 migration drift 배제 기록 | 운영 진단 |
| `mydocs/working/task_118_stage2.md` | local current-day partition guard와 회귀 검증 기록 | local 검증 |
| `mydocs/working/task_118_stage3.md` | 운영 Realtime 복구·저장·Broadcast 스모크 기록 | 운영 검증 |
| `mydocs/working/task_118_stage4.md` | 통합 검증·수용 기준·생성 후 세부 점수 수정 스모크 기록 | 최종 검증 |
| `scripts/verify-local-supabase.mjs` | Realtime subscriber 연결 후 당일 `messages` partition을 읽기 전용 확인 | local 장애 조기 탐지 |
| `tests/realtime-publish.test.ts` | current-day partition guard 계약 회귀 테스트 추가 | 자동 테스트 |
| `mydocs/report/task_118_report.md` | 모든 Stage와 수용 기준을 장기 보관용으로 요약 | 최종 인계 |

운영 `realtime.messages` 관리 테이블, 애플리케이션 migration, 공식 제품 문서는 변경하지 않았다. 운영 복구는 Supabase Realtime public WebSocket 연결로 관리형 partition 생성을 유도하는 지원 경로만 사용했다.

## 문서 위치 검증

공식 제품·배포 문서는 변경하지 않았고, 수행계획서가 정한 작업 문서 위치인 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`에만 task 문서를 추가했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 작업 계획·단계·최종 보고서 | `mydocs/` 하위 task 문서 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | `mydocs/plans/task_118_impl.md`의 문서 위치 판단과 일치 |
| 공식 배포 문서 | 변경 없음 | 변경 없음 | OK | 운영 절차는 task 보고서에 기록하고 제품 문서는 변경하지 않음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| local Realtime current-day partition 누락 탐지 | 없음 | 읽기 전용 guard 1개와 회귀 테스트 1개 |
| 운영 migration drift | 원격 오류 시점에도 4개 일치 | 최종 재확인 시 4개 일치, dry-run 최신 |
| 전체 자동 테스트 | 기준 확인 전 | 309개 통과 |
| lint 검사 파일 | 기준 확인 전 | 223개 검사, 오류·수정 없음 |
| 운영 상세 점수 수정 스모크 | `23514`로 실패 | revision 2·3 저장 및 `match.updated` Broadcast 2건 수신 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 운영 경기방 생성·수정 성공 | OK — 운영 합성 경기방 생성 후 상세 점수 수정 2회 성공 |
| `23514` 및 `no partition of relation "messages" found for row` 재발 없음 | OK — 파티션 복구 후 생성 후 상세 점수 수정 스모크 통과 |
| 저장 결과가 Realtime 구독 화면에 반영 | OK — private `room:changed`/`match.updated` Broadcast 수신 |
| 현재·다음 경계에서 실패 방지 또는 사전 탐지 | OK — 운영 `2026-07-19`~`2026-07-22` bound 확인 및 local guard 추가 |
| 관련 테스트와 배포 검증 통과 | OK — lint, 전체 309 tests, build, local Supabase verify 통과 |

### 단계별 검증 결과

- Stage 1: [운영 Realtime 파티션 원인 조사](../working/task_118_stage1.md) — 당일 partition 부재와 관리 주체 문제를 확인하고 migration drift를 배제했다.
- Stage 2: [Realtime 파티션 재발 방지 검증 보완](../working/task_118_stage2.md) — local current-day guard, 회귀 테스트, 원자적 Broadcast·rollback 검증을 추가했다.
- Stage 3: [운영 경기방 저장과 Realtime 스모크 검증](../working/task_118_stage3.md) — 운영 partition 복구, 기본 저장·Broadcast, port 10118을 확인했다.
- Stage 4: [통합 검증 결과 정리](../working/task_118_stage4.md) — 전체 자동 검증과 생성 후 세부 점수 수정 1→2 스모크를 최종 확인했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 최초 partition 누락의 관리형 Realtime 내부 원인(janitor·tenant health·service trigger 중 어느 경로인지)은 service log가 없어 확정하지 않았다.
- local guard는 누락을 탐지하지만 hosted Realtime을 자동 복구하지 않는다. 운영 Realtime 상태·partition janitor 모니터링과 알림이 필요하다.
- 운영 anonymous sign-in은 비활성화되어 있어 스모크는 임시 확인 사용자로 수행했다.
- `local:final`은 앱 기동 후 중단 신호를 기다리는 대화형 절차이므로 비대화식 직접 실행은 timeout될 수 있다. 동일 `runLocalFinal` 경로의 controlled stop과 컨테이너 정리는 성공했다.

### 후속 작업 후보

- hosted Realtime partition 생성·tenant health 상태에 대한 운영 모니터링 또는 알림을 별도 task로 검토한다.
- 운영 service log 접근이 가능해지면 최초 누락의 내부 생성 경로를 보강 조사한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 기준으로 `publish/task118` 게시 및 main 대상 PR을 진행한다.
- 대상 Issue #118은 PR merge 시 `Closes #118` closing keyword에 따라 GitHub가 자동 종료하도록 연결하고, merge 전 수동 완료 처리는 하지 않는다.
