# Task #86 최종 보고서 — 빌드 기반 로컬 최종 확인용 Docker Compose flow

GitHub Issue: [#86](https://github.com/kdm1jkm/ttscore/issues/86)

## 작업 요약

- 대상 이슈: #86
- 단계 수: 3
- 작업 목적: 필요할 때 직접 실행할 수 있는 production build/start 기반 로컬 앱·Supabase 최종 확인 flow를 제공한다.

`local:final`은 개발자가 필요할 때 직접 실행하는 선택적 수동 확인용이다. 실행할
때마다 `env:local -- --force`로 `.env.local`을 재생성하므로 기존 local secret과
port가 교체된다.
하이퍼-워터폴 각 Stage의 필수 검증 명령이나 일반 `verify` 절차에는 포함하지
않는다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `scripts/local-final.mjs` | CLI 인자 우선 및 `local`·`publish` branch fallback으로 task 번호를 결정하고 env·build·foreground Compose up·cleanup 순서를 실행 | 직접 실행용 CLI flow |
| `tests/local-final.test.ts` | CLI·branch 우선순위, port·project·순서·foreground·cleanup·Ctrl-C 계약 검증 | 자동 회귀 테스트 |
| `Dockerfile.local-final` | production runtime 입력을 명시적 `COPY`로 구성하고 non-root `next start` 실행 | 수동 Docker 확인 image |
| `docker-compose.local-final.yml` | production 앱을 기존 Supabase 스택과 내부 network로 연결하고 task port 노출 | 수동 Compose 확인 환경 |
| `.dockerignore` | credentials·cache·불필요한 context 제외 | Docker build 보안 경계 |
| `src/server/supabase-url.ts`, `src/server/data/supabase.ts` | Compose 내부 server-side Supabase URL 주입 지원 | Docker runtime 연결 |
| `tests/docker-local-final.test.ts`, `tests/supabase-server-url.test.ts` | Docker 입력과 내부 URL 선택 규칙 검증 | 자동 회귀 테스트 |
| `README.md` | 일반형 수동 실행법과 직접 실행·종료 경계 안내 | 사용자·기여자 안내 |
| `mydocs/plans/task_86*.md`, `mydocs/working/task_86_stage*.md` | 수행계획과 Stage별 결과 기록 | Hyper-Waterfall 추적 |
| `mydocs/orders/20260718.md` | Task #86 완료 상태 기록 | 오늘할일 관리 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `README.md` | `README.md` | `README.md` | OK | 구현계획서의 사용자 수동 실행 안내 위치와 일치 |
| 수행계획·Stage 보고서 | `mydocs/plans/`, `mydocs/working/` | 동일 | OK | 저장소 문서 구조와 각 Stage 산출물 경로가 일치 |
| 최종 보고서 | `mydocs/report/task_86_report.md` | 동일 | OK | 최종 보고서 템플릿 및 구현계획서 위치 판단과 일치 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 직접 실행용 local-final 명령 | 0 | 1 |
| 집중 테스트 파일 | 0 | 3 |
| main 대비 변경 파일 | 0 | 18 |
| main 대비 변경량 | 0 | 1,239줄 추가, 3줄 삭제 |
| 최종 전체 테스트 | 기준 없음 | 264 passed, 0 failed |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| CLI 또는 branch task 번호로 앱 port와 Compose project 자동 계산 | OK — CLI → `local/taskN` → `publish/taskN` 우선순위와 `10000 + N`, 전용 project, 입력 범위를 테스트 |
| env·build·foreground Compose up 순서와 Ctrl-C cleanup | OK — Stage 1 테스트에서 `-d` 미사용·순서·실패·Ctrl-C cleanup 계약 검증 |
| Docker에 production build 결과와 필요한 runtime 입력만 포함 | OK — Stage 2 Dockerfile/context 테스트와 image runtime 파일 확인 |
| 앱이 Supabase와 내부 network로 연결되고 health/migration 후 기동 | OK — Stage 2 Compose config·image build·health/migration·HTTP 확인 |
| 일반형 수동 실행법과 개발용 flow의 구분 | OK — README에 자동 추론·명시 인자·`.env.local` 강제 재생성을 안내하고 필수 Hyper-Waterfall 검증에서 제외 |
| 전체 회귀 검증 | OK — `pnpm lint` 209 files, `pnpm test` 264/264, `pnpm build` 성공 |

### 단계별 검증 결과

- Stage 1: [Stage 1 보고서](../working/task_86_stage1.md) — 실행 계약과 자동 테스트 완료.
- Stage 2: [Stage 2 보고서](../working/task_86_stage2.md) — Docker production image·Compose·Supabase 통합 완료.
- Stage 3: [Stage 3 보고서](../working/task_86_stage3.md) — README 일반형 수동 사용법과 선택적 foreground 확인 완료.

선택적 수동 확인에서는 `env:local -- --force`를 통한 `.env.local` 재생성,
production build, 앱·Supabase health, `http://127.0.0.1:10086/` HTTP 200,
Ctrl-C cleanup 경로를 확인했다.
검증 후 Task #86 컨테이너·network·port listener는 남지 않았다. 이 확인은
Hyper-Waterfall 필수 검증이 아니라 기능의 직접 실행 가능성을 확인하기 위한
별도 시나리오다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Windows 도구 제약으로 실제 사용자의 콘솔 Ctrl-C 입력을 백그라운드 프로세스에
  자동 주입하지 못했다. signal forwarding과 cleanup 계약은 자동 테스트 및 실제
  컨테이너 정리 결과로 확인했다.
- Docker image cache는 검증용으로 남아 있으며 컨테이너·network·port와 달리
  자동 삭제하지 않는다.

### 후속 작업 후보

- 없음. `local:final`은 필요할 때 직접 실행하는 보조 확인 flow로 유지한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 `publish/task86` 게시 및 main 대상 PR 생성 절차로 진행한다.
