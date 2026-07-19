# Task #96 Stage 1 — 공통 실행 계약·포트·단일 Compose

GitHub Issue: [#96](https://github.com/kdm1jkm/ttscore/issues/96)
구현계획서: [`task_96_impl.md`](../plans/task_96_impl.md)
Stage: 1

## 단계 목적

사용자용 `devup`·`produp` 실행이 공유할 랜덤 식별자, 실행별 app/API/DB 포트,
임시 환경 파일, Compose project와 명령 계획을 구현했다. 동시에 Auth의 host app
port 설정을 기존 overlay에서 단일 `docker-compose.yml`이 수용할 수 있는 형태로
옮길 기반을 마련했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-up.mjs` | 입력 없는 사용자 mode 계약, 랜덤 ID, 실행 config·Compose plan, env parser, temp run과 공통 process/cleanup runner 추가 |
| `scripts/local-port-selection.mjs` | app/API/DB 세 포트를 서로 겹치지 않게 선택하는 `selectLocalRunPorts` 추가 |
| `package.json` | `pnpm devup`, `pnpm produp` 진입점 추가 |
| `docker-compose.yml` | `APP_PORT`로 Auth site URL과 allow-list를 보정하고 standalone 기본값 유지 |
| `tests/local-up.test.ts` | mode·ID·plan·env parser·prod lifecycle/cleanup 계약 테스트 추가 |
| `tests/local-port-selection.test.ts` | 세 포트 독립 선택 회귀 테스트 추가 |
| `mydocs/working/task_96_stage1.md` | Stage 1 결과와 검증 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 Stage이므로 문서 본문 무손실 검토 대상은 없다. 기존
`selectLocalSupabasePorts`, `supabase:up/down` 계약은 유지하고 새 사용자용 포트 선택
함수를 별도로 추가했다. 기존 Compose의 standalone 기본 Auth port도 유지했다.

## 검증 결과

실행 명령:

```bash
node --test tests/local-port-selection.test.ts tests/local-up.test.ts tests/docker-compose.test.ts
docker compose --env-file .env.local config --quiet
git diff --check
```

결과:

- OK — Node 테스트 17개가 모두 통과했다.
- OK — 검증용으로 생성한 `.env.local`을 사용한 `docker compose config --quiet`가
  통과했다. 검증 후 `.env.local`은 제거했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — Stage 1에서는 Docker Compose 서비스를 실제 기동하지 않았으며 실행 중인
  자원을 남기지 않았다.

## 잔여 위험

- Stage 2에서 실제 `pnpm devup` foreground 실행과 Ctrl-C/실패 cleanup을 확인해야
  한다.
- port probe 직후의 경쟁과 Windows child signal 전달은 실제 실행 시나리오에서
  추가 확인이 필요하다.
- `docker-compose.local-final.yml` 제거와 기존 `local:final` 호환 정리는 Stage 3~4에
  남아 있다.

## 다음 단계 영향

- Stage 2는 `runLocalUp`의 dev 경로를 실제 `pnpm devup`으로 실행하고, 임시 env·Compose
  project cleanup을 Docker 환경에서 확인한다.
- Stage 3은 현재 공통 runner의 prod 경로를 `local:final` 및 기존 Supabase wrapper와
  연결하면서 Issue #96의 `10096` 에이전트 정책을 검증한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
