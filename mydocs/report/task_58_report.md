# Task #58 최종 결과보고서 — 로컬 Supabase 포트 자동 선택 및 초기화 안정화

GitHub Issue: [#58](https://github.com/kdm1jkm/ttscore/issues/58)

## 작업 요약

- 대상 이슈: #58
- 단계 수: 3
- 작업 목적: Windows 예약 범위와 사용 중인 포트를 피해 로컬 Supabase 포트를 자동 선택하고, 안전한 환경파일 생성과 실제 스택 초기화·검증 절차를 완성한다.

`pnpm env:local`이 API와 DB 포트를 직접 선택해 `.env.local`의 URL·포트 설정을 함께 갱신하도록 변경했다. Windows 예약 범위 조회와 실제 loopback 바인딩 검사를 조합하고, 기존 파일 보호·검증 실패 무손실·비밀 미출력·Docker 비자동삭제 경계를 자동 테스트로 고정했다.

비밀번호가 불일치하던 기존 `ttscore-supabase` DB 볼륨은 사용자 승인과 다른 작업의 점유 종료를 확인한 뒤 정확히 한 번 초기화했다. 새 환경에서는 API `8000`, DB `54366`으로 전체 스택과 계약 검증이 통과했으며, 검증 후 컨테이너를 종료하고 새 DB 볼륨만 보존했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `scripts/local-port-selection.mjs` | Windows 예약 범위 파싱, 실제 TCP 바인딩 판정, 유한 후보 탐색과 API·DB 포트 선택 | 로컬 개발환경 포트 결정 |
| `scripts/create-local-env.mjs` | 자동 포트·URL 기록, import-safe 생성 함수, 기존 파일 보호, 검증 후 쓰기와 `0600` 권한 | `pnpm env:local`과 로컬 비밀파일 생성 |
| `tests/local-port-selection.test.ts` | 예약·점유·명시 제외 회피와 오류·중복 방지 테스트 7개 | 포트 선택 회귀 방지 |
| `tests/create-local-env.test.ts` | 포트·URL 일치, 비밀 생성, 비덮어쓰기, 강제 교체와 실패 무손실 테스트 7개 | 환경파일·비밀 관리 회귀 방지 |
| `README.md` | 자동 포트 확인, `--force`와 볼륨 삭제 경계, worktree 공유 주의 | 로컬 실행 사용자·기여자 안내 |
| `mydocs/plans/task_58.md` | 승인된 목적·범위·설계·검증과 문서 위치 판단 | 수행 방향 추적 |
| `mydocs/plans/task_58_impl.md` | 3개 Stage의 산출물·검증·커밋 경계 | 구현 절차 추적 |
| `mydocs/working/task_58_stage1.md` | 포트 선택 구현과 Windows 스모크 검증 | Stage 1 근거 |
| `mydocs/working/task_58_stage2.md` | 환경 생성 연동·보안 점검·테스트 | Stage 2 근거 |
| `mydocs/working/task_58_stage3.md` | 점유 판단·1회 초기화·실제 Supabase·재실행 안전성 검증 | Stage 3 근거 |
| `mydocs/orders/20260717.md` | Task #58 완료 상태와 완료 시각 기록 | 오늘할일 보드 |

로컬 전용 산출물인 `.env.local`과 `ttscore-supabase_supabase-db`는 Git 변경에 포함하지 않았다.

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 로컬 실행·포트·초기화 안내 | 저장소 루트 `README.md` | `README.md` | OK | 기존 로컬 실행 진입점 바로 아래에 실제 검증된 동작과 위험을 반영 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_58.md`, `task_58_impl.md` | OK | 내부 task 계획 문서 규칙 준수 |
| 단계 완료보고서 | `mydocs/working/` | `mydocs/working/task_58_stage{1,2,3}.md` | OK | 각 Stage 산출물과 같은 커밋에 포함 |
| 최종 결과보고서 | `mydocs/report/` | `mydocs/report/task_58_report.md` | OK | 장기 보관용 수용 기준과 검증 결과 정리 |

`docs/architecture.md`는 수정하지 않았다. 이번 변경은 제품 아키텍처 계약이 아니라 로컬 실행 진입점과 환경 생성 동작에 한정되므로 승인된 README 위치를 유지했다.

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| DB 포트 선택 | 고정 `54322` | 기본 `54322`부터 예약·점유 구간을 건너뛰어 선택, 실제 환경 `54366` |
| API URL·포트 일관성 | 템플릿 고정 `8000` | 선택 API 포트를 URL과 `SUPABASE_API_PORT`에 동시 기록 |
| Windows 예약 범위 대응 | 없음 | `netsh` 숫자 범위 파싱 + 실제 loopback 바인딩 검사 |
| task 전용 자동 테스트 | 0개 | 14개(포트 선택 7개, 환경 생성 7개) |
| 전체 자동 테스트 | 202개 | 216개, 전부 통과 |
| 외부 패키지 추가 | 0개 | 0개, Node.js 표준 라이브러리만 사용 |
| 환경 재실행의 파일 보호 | 기존 파일 거부 | 기존 파일 거부 유지 + 포트 탐색 전 보호·강제 검증 실패 무손실 테스트 |
| 자동 Docker 볼륨 삭제 | 없음 | 없음, 명시적 사용자 초기화로만 제한 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 자동 생성된 API·DB 포트가 예약 범위와 사용 중인 포트를 피한다. | OK — Windows 예약 범위 `54266–54365`를 피해 API `8000`, DB `54366`을 선택했고 생성 직후 두 포트의 바인딩 가능성을 확인했다. |
| 선택 결과가 `.env.local`의 URL·포트에 일관되게 기록된다. | OK — `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:8000`, `SUPABASE_API_PORT=8000`, `SUPABASE_DB_PORT=54366`을 확인했다. |
| 새 환경에서 `pnpm supabase:up`이 별도 수정 없이 통과한다. | OK — DB·Auth·REST·Realtime·Kong이 모두 healthy, migration은 exit code 0으로 완료됐다. |
| `pnpm supabase:verify`가 통과한다. | OK — JSONB 호환·CAS·Broadcast RPC·anonymous auth·receive-only Realtime 계약이 통과했다. |
| 비밀번호 불일치 기존 볼륨을 새 환경으로 초기화한다. | OK — Docker label과 Task #50 인계 기록을 확인하고 대상 컨테이너·네트워크·DB 볼륨만 1회 제거 후 재생성했다. |
| 재실행 시 예상치 못한 로컬 데이터 삭제가 없다. | OK — 두 번째 `pnpm env:local`은 기존 파일 보호로 종료했고 DB 볼륨 생성 시점 `2026-07-17T12:47:07Z`가 유지됐다. |
| 자동 검증이 통과한다. | OK — `pnpm lint` 202개 파일, `pnpm test` 216개 테스트, `git diff --check` 모두 통과했다. |
| 검증 후 로컬 서비스를 실행 상태로 남기지 않는다. | OK — `pnpm supabase:down` 후 Compose 프로젝트는 없고 새 DB 볼륨만 보존됐다. |
| 로컬 비밀값이 저장소나 로그에 노출되지 않는다. | OK — `.env.local`은 Git 제외·미추적 상태이고 문서·검증 출력에는 URL과 포트만 기록했다. |

### 단계별 검증 결과

- Stage 1: [`task_58_stage1.md`](../working/task_58_stage1.md) — 포트 선택 단위 테스트 7개, Windows 예약 범위 조회와 실제 포트 선택 스모크 검증 통과.
- Stage 2: [`task_58_stage2.md`](../working/task_58_stage2.md) — 환경 생성 통합 테스트 포함 대상 15개, lint와 비밀·Docker 경계 검증 통과.
- Stage 3: [`task_58_stage3.md`](../working/task_58_stage3.md) — 제한된 1회 초기화, 실제 스택·계약·재실행 안전성과 전체 테스트 216개 통과.

최종 보고 직전에도 `pnpm lint`, `pnpm test`, `pnpm supabase:up`, `pnpm supabase:verify`, `pnpm supabase:down`을 다시 실행해 같은 결과를 확인했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 포트 확인과 Docker의 실제 바인딩 사이에는 짧은 경쟁 가능성이 남는다. 실패 시 자동 삭제나 무한 재시도 대신 원인을 확인하고 사용자가 환경 재생성을 명시적으로 결정한다.
- 여러 worktree가 고정된 `ttscore-supabase` 프로젝트와 DB 볼륨을 공유한다. 서로 다른 `.env.local`로 번갈아 기동하면 비밀번호 불일치가 재발할 수 있어 README에 한 환경만 사용하도록 명시했다.
- Windows의 POSIX `0600` mode는 Unix ACL과 동일하지 않다. `.env.local`의 Git 제외·로컬 위치·비밀 미출력 경계를 유지해야 한다.

### 후속 작업 후보

- 병렬 worktree에서 로컬 Supabase 스택을 동시에 사용해야 한다면 worktree별 Compose 프로젝트명·볼륨·환경값 격리를 별도 이슈로 검토한다.

## 작업지시자 승인 요청

- 승인된 `task-final-report` 절차에 따라 이 보고서와 오늘할일 완료 처리를 커밋하고 PR을 게시한다.
- PR 생성 후 현재 head SHA와 검증 결과를 기준으로 별도의 merge 승인을 요청한다.
