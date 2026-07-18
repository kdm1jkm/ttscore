# Task #86 Stage 1 완료 보고서 — 로컬 최종 검증 실행 계약 구현

GitHub Issue: [#86](https://github.com/kdm1jkm/ttscore/issues/86)
구현계획서: [`task_86_impl.md`](../plans/task_86_impl.md)
Stage: 1

## 단계 목적

task 번호 하나로 로컬 최종 검증 flow를 호출할 수 있도록 `env:local → pnpm build → foreground
Compose` 실행 계약과 task별 port/project 계산을 구현한다. Docker image·Compose service 자체는
Stage 2에서 추가하되, Stage 1에서는 subprocess 순서와 Ctrl-C/실패 cleanup 경계를 Docker 없이
결정적으로 검증한다.

## 사전 확인

- `node_modules/next/dist/docs/01-app/01-getting-started/17-deploying.md`에서 Node.js `build`/`start`와 Docker production 배포 경계를 확인했다.
- `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`에서 `NEXT_PUBLIC_` 값이 build 시 bundle에 고정되고 비공개 환경값은 server runtime에서 사용된다는 규칙을 확인했다.
- `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md`에서 Docker standalone output은 선택 사항이며, 이번 Stage에서는 기존 `pnpm start` Node server 계약을 유지하는 방향을 확정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-final.mjs` | task 번호 검증, `10000 + N` 앱 port·전용 Compose project 계산, `env:local`·`build`·foreground Compose 실행, project-scoped cleanup과 SIGINT 전달을 추가했다. |
| `package.json` | `pnpm local:final -- {task번호}` 진입 명령을 추가했다. |
| `tests/local-final.test.ts` | 입력 경계, `10086` 계산, `-d` 부재, 실행 순서, Compose 실패 cleanup, 사전 실패 경계, Ctrl-C 종료를 검증한다. |
| `mydocs/working/task_86_stage1.md` | Stage 1 구현·검증 결과와 다음 단계 경계를 기록한다. |

## 실행 계약

- Task #86은 앱 port `10086`과 Compose project `ttscore-local-final-86`을 사용한다.
- Compose는 `docker compose -f docker-compose.yml -f docker-compose.local-final.yml --env-file .env.local -p ttscore-local-final-86 up --build` 형태로 foreground 실행한다.
- `-d`는 사용하지 않는다.
- Compose가 실패하거나 Ctrl-C로 중단되면 같은 project에 `down --remove-orphans`를 실행한다.
- `env:local`이 기존 `.env.local` 때문에 실패하면 Compose cleanup을 실행하지 않고 즉시 실패한다.
- `.env.local`을 읽어 로그에 출력하거나 삭제하지 않으며, cleanup 대상도 계산된 Compose project로 제한한다.

## 검증 결과

실행 명령:

```powershell
node --test tests/local-final.test.ts
pnpm test -- tests/local-final.test.ts
pnpm lint
git diff --check
```

결과:

- OK — `node --test tests/local-final.test.ts`: 6건 통과.
- OK — `pnpm test -- tests/local-final.test.ts`: 저장소 전체 테스트 238건 통과. 현재 `package.json`의 test script가 `tests/*.test.ts` 전체를 실행하므로 전체 회귀 결과로 기록한다.
- OK — `pnpm lint`: Biome이 203개 파일을 검사하고 오류 없이 통과했다.
- OK — `git diff --check`: 경고 없이 통과했다.
- OK — `node scripts/local-final.mjs 55536`: 허용 port 상한을 벗어난 task 번호를 Docker 실행 전에 거부했다.

## 보안 검토 결과

- task 번호는 양의 정수 정규식과 안전한 port 상한(`55535`)으로 제한한다.
- 사용자 입력은 shell command 문자열로 합치지 않고 인자 배열과 제한된 project명으로 전달한다.
- password·JWT·Supabase key를 소스·명령 출력에 넣지 않는다. `.env.local`은 Compose의 `--env-file` 경계에서만 사용한다.
- Ctrl-C cleanup은 task별 project 하나에만 적용하고 다른 Compose project·volume·환경파일은 건드리지 않는다.
- 저장소의 기존 `.gitignore`가 `.env*`를 계속 제외하는 것을 확인했다.

## 잔여 위험

- 실제 Docker Desktop에서 `docker-compose.local-final.yml`과 앱 image가 아직 구현되지 않았다. Stage 2에서 Dockerfile·Compose overlay·최소 `.dockerignore`를 추가한다.
- Windows에서 실제 Ctrl-C가 Node parent, Compose child, cleanup까지 전달되는지는 Stage 3 foreground 통합 검증에서 확인한다.
- Docker container 내부 server-side Supabase URL이 public loopback URL과 달라질 수 있다. Stage 2에서 실제 요청을 확인한 뒤 필요한 경우에만 `SUPABASE_SERVER_URL`을 추가한다.

## 다음 단계 영향

- Stage 2는 승인 후 명시적 `COPY` Dockerfile과 최소 `.dockerignore`를 추가하고, 호스트의 `.next` build 결과와 production dependencies만 image에 넣는다.
- 기존 `docker-compose.yml`은 유지하고 전용 overlay에 app service를 추가한다.
- Stage 2에서는 Compose config, image build, Supabase healthcheck·migration 의존 조건과 app `pnpm start`를 검증한다.

## 승인 요청

- Stage 1 산출물과 자동 테스트·lint·diff 검증 결과를 승인하면 Stage 2 Dockerfile·Compose 통합으로 진행한다.
