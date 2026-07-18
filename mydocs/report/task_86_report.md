# Task #86 최종 보고서 — 빌드 기반 로컬 최종 확인용 Supabase Compose flow

GitHub Issue: [#86](https://github.com/kdm1jkm/ttscore/issues/86)

## 작업 요약

- 대상 이슈: #86
- 단계 수: 3
- 작업 목적: 필요할 때 직접 실행할 수 있는 production build/start 기반 로컬 앱·Supabase 최종 확인 flow를 제공한다.

`local:final`은 개발자가 필요할 때 직접 실행하는 선택적 수동 확인용이다. 실행할
때마다 `env:local -- --force`로 `.env.local`을 재생성하므로 기존 local secret과
port가 교체된다. 하이퍼-워터폴 각 Stage의 필수 검증 명령이나 일반 `verify`
절차에는 포함하지 않는다.

최종 구조에서는 Docker에 앱을 넣지 않는다. `pnpm build` 결과는 host의
`pnpm start`가 사용하고, Docker Compose는 Supabase service만 detached로
실행한다. 앱 port에 맞춘 Auth site URL·allow-list만 local-final overlay에서
보정한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `scripts/local-final.mjs` | CLI 인자 우선 및 `local`·`publish` branch fallback으로 task 번호를 결정하고 build·env·detached Supabase up·host start·cleanup 순서를 실행 | 직접 실행용 CLI flow |
| `tests/local-final.test.ts` | CLI·branch 우선순위, port·project·host start·순서·cleanup·Ctrl-C 계약 검증 | 자동 회귀 테스트 |
| `docker-compose.local-final.yml` | 앱 service와 image build 없이 Supabase Auth의 host 앱 port만 overlay 보정 | 수동 Compose 확인 환경 |
| `tests/docker-local-final.test.ts` | Dockerfile·`.dockerignore`·앱 service가 제거되고 host port Auth override만 남는지 검증 | 자동 회귀 테스트 |
| `README.md` | 일반형 수동 실행법과 host 앱·Supabase 종료 경계 안내 | 사용자·기여자 안내 |
| `mydocs/plans/task_86_impl.md`, `mydocs/report/task_86_report.md` | 최종 구조와 범위 기록 | Hyper-Waterfall 추적 |

`Dockerfile.local-final`, `.dockerignore`, Docker 전용 `SUPABASE_SERVER_URL`
fallback은 host `pnpm start` 구조에 필요하지 않아 제거했다. 일반 서버 실행은 기존
`.env.local`의 public Supabase URL을 계속 사용한다.

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `README.md` | `README.md` | `README.md` | OK | 구현계획서의 사용자 수동 실행 안내 위치와 일치 |
| 수행계획·Stage 보고서 | `mydocs/plans/`, `mydocs/working/` | 동일 | OK | 저장소 문서 구조와 각 Stage 산출물 경로가 일치 |
| 최종 보고서 | `mydocs/report/task_86_report.md` | 동일 | OK | 최종 보고서 템플릿 및 구현계획서 위치 판단과 일치 |

## 수용 기준

| 수용 기준 | 결과 |
|---|---|
| CLI 또는 branch task 번호로 앱 port와 Compose project 자동 계산 | OK — CLI → `local/taskN` → `publish/taskN` 우선순위와 `10000 + N`, 전용 project, 입력 범위를 테스트 |
| build·env·detached Supabase up·host start 순서와 cleanup | OK — `up -d` 후 host start가 종료되면 동일 project에 `down --remove-orphans`를 실행하는 계약을 테스트 |
| Dockerfile 없이 Supabase만 Compose로 실행 | OK — Dockerfile·`.dockerignore`·app service·Docker image build가 없고 Auth host port override만 유지됨을 테스트 |
| production build 결과를 host `pnpm start`로 확인 | OK — 계산된 host port를 `pnpm start -p {port}`에 전달하고 `NODE_ENV=production`을 설정 |
| 일반형 수동 실행법과 개발용 flow의 구분 | OK — README에 자동 추론·명시 인자·`.env.local` 강제 재생성을 안내하고 필수 Hyper-Waterfall 검증에서 제외 |
| 전체 회귀 검증 | 실행 결과는 아래 검증 표에 기록 |

## 검증 결과

| 명령 | 결과 |
|---|---|
| `pnpm lint` | 통과 — 207개 파일 검사 |
| `pnpm test` | 통과 — 263 passed, 0 failed |
| `pnpm build` | 통과 — Next.js 16.2.10 production build |
| `docker compose ... config --quiet` | 통과 |
| `git diff --check` | 통과 |

선택적 수동 확인은 필요할 때 다음 명령으로 수행한다.

```bash
pnpm local:final
pnpm local:final -- {task번호}
```

실행 중에는 host `pnpm start`만 foreground로 유지되고 Supabase Compose는 detached로
실행된다. `start`가 정상 종료하거나 `Ctrl-C`·실패로 종료되면 계산된 Compose
project에만 `down --remove-orphans`를 실행한다. `.env.local`의 secret과 port는 보고서에
기록하지 않는다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Windows 셸·pnpm·Node·Compose 사이의 실제 콘솔 Ctrl-C 전달은 환경별 차이가 있을
  수 있다. Windows에서는 자식에 SIGTERM을 보내 batch prompt를 피하고, 자식
  종료 후 Compose cleanup으로 넘어가는 계약을 자동 테스트로 고정한다.
- Supabase image cache는 검증용으로 남을 수 있으며, 실행 컨테이너·network·port와
  달리 자동 삭제하지 않는다.
- `.env.local --force`는 기존 local secret·port를 교체하므로 보존이 필요하면
  실행 전에 별도로 복사해야 한다.

### 후속 작업 후보

- 없음. `local:final`은 필요할 때 직접 실행하는 보조 확인 flow로 유지한다.

## 작업지시자 승인 요청

- 최종 구조·검증 결과를 검토하고 승인하면 현재 `local/task86` 변경을
  `publish/task86` 및 기존 main 대상 PR에 반영한다. PR merge는 별도 승인을 받은
  뒤 수행한다.
