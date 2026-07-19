# Task #96 Stage 4 — 사용자 실행 문서와 단일 Compose 통합 검증

GitHub Issue: [#96](https://github.com/kdm1jkm/ttscore/issues/96)
구현계획서: [`task_96_impl.md`](../plans/task_96_impl.md)
Stage: 4

## 단계 목적

사용자용 `pnpm devup`·`pnpm produp` 실행 계약을 README에 확정하고, 실행별 랜덤
식별자·동적 port·임시 환경값·cleanup 동작을 설명했다. 기존 에이전트의
`10000 + N` app port와 타스크 번호 기반 Compose `-p` 정책은 별도로 유지했다.
또한 production 전용 Compose overlay를 제거하고 모든 실행 경로를
`docker-compose.yml` 하나로 통합한 뒤 전체 검증을 완료했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `README.md` | `pnpm devup`·`pnpm produp` 중심의 사용자 실행법, 랜덤 식별자·동적 port·임시 env·cleanup·tmpfs 데이터 정책과 에이전트 타스크 port 정책을 문서화 |
| `docker-compose.yml` | 기본 `APP_PORT`를 사용하는 Supabase Auth 설정을 포함한 단일 Compose 구성 유지 |
| `docker-compose.local-final.yml` | 단일 Compose 구성으로 통합되어 삭제 |
| `scripts/local-up.mjs` | lint formatter에 맞춰 import와 서식을 정리 |
| `tests/local-up.test.ts` | 새 사용자 실행 runner 테스트 서식을 정리 |
| `mydocs/working/task_96_stage4.md` | Stage 4 결과·검증·잔여 위험 기록 |

## 본문 변경 정도 / 본문 무손실 여부

제품 사용 문서인 `README.md`의 기존 로컬 실행 안내를 사용자 실행과 에이전트 실행
계약으로 재구성했다. 기존 `local:final`의 수동 확인법과 타스크 번호 기반
`10000 + N`·Compose `-p` 정책은 보존했으며, 사용자에게는 식별자를 직접 입력하지
않는 `devup`·`produp` 경로를 우선 안내한다. 임의의 제품 문서나 `mydocs/manual`은
수정하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
pnpm verify
pnpm env:local -- --force
docker compose --env-file .env.local config --quiet
rg -n --glob '!node_modules/**' 'docker-compose.local-final|10000 \+|pnpm dev -p|pnpm start -p|devup|produp' README.md mydocs package.json scripts tests docker-compose.yml
git diff --check
git status --short
docker compose ls
```

결과:

- OK — `pnpm lint`가 213개 파일을 오류 없이 검사했다.
- OK — `pnpm test`가 284개 테스트를 모두 통과했다.
- OK — `pnpm build`가 Next.js 16.2.10 production build와 TypeScript 검사를 통과했다.
- OK — `pnpm verify`의 lint·test·build 전체 흐름이 통과했다.
- OK — 검증 중 생성한 `.env.local`로 `docker compose --env-file .env.local config
  --quiet`가 통과했고, 검증 직후 `.env.local`을 삭제했다.
- OK — 현재 실행 소스(`README.md`, `package.json`, `scripts`, `tests`,
  `docker-compose.yml`)에는 `docker-compose.local-final.yml` 참조가 없다.
- OK — `git diff --check`가 통과했다.
- OK — 현재 worktree에는 Task #96 변경만 남아 있다.
- OK — `docker compose ls`에는 다른 worktree가 소유한 `ttscore-supabase-1`만 남아
  있으며, Task #96의 dev/prod Compose project는 남아 있지 않다.
- 참고 — 전체 `mydocs` 검색 결과의 overlay 문자열은 과거 Task #86 보고서와 현재
  Task #96 계획·Stage 보고서의 역사적 기록에만 남아 있으며, 실행 소스의 잔여 참조는
  없다. 과거 보고서는 변경하지 않았다.

### Stage 4 후속 런타임 결함 수정

Stage 4 커밋 직후 사용자 실행에서 `join is not defined` 오류가 보고됐다. formatter
정리 과정에서 `scripts/local-up.mjs`의 `join` import가 제거됐지만 임시 실행
디렉터리 생성 코드가 계속 `join`을 사용한 것이 원인이었다. 다음을 즉시 보완했다.

- `scripts/local-up.mjs`에 `join` import를 복구했다.
- `createTemporaryRun`을 실제 호출하는 임시 환경 디렉터리 생성·cleanup 회귀 테스트를
  추가했다.
- 수정 후 `pnpm devup`이 랜덤 project `ttscore-dev-dc06af270f000f2b`에서 HTTP 200을,
  `pnpm produp`이 랜덤 project `ttscore-prod-3e9d0bf8f18db63a`에서 production
  HTTP 200을 반환하는 것을 확인했다.
- 두 실제 실행의 Compose project와 임시 env를 정리했고, 다른 worktree의
  `ttscore-supabase-1`만 유지했다.
- 수정 후 전체 테스트는 285개 통과했으며 `pnpm verify`도 통과했다.

## 잔여 위험

- Windows interactive terminal에서 pnpm wrapper가 Ctrl-C를 child process에 전달하는
  방식은 환경별 차이가 있을 수 있다. runner의 Ctrl-C·실패 cleanup은 자동 테스트로
  검증했고, 실제 devup·produp 실행 후에는 동일 project를 확인해 정리했다.
- 동적 port 선택 직후 다른 프로세스가 port를 선점하는 경쟁 가능성은 남아 있다.
  Compose 또는 host 실행 실패 시 runner가 해당 실행의 project와 임시 env를 정리한다.
- `docker compose ls`의 `ttscore-supabase-1`은 다른 worktree의 실행이므로 이번 Stage에서
  중지하지 않았다.

## 다음 단계 영향

- Stage 4까지의 구현·문서·통합 검증이 완료되었으므로 최종 보고서 작성과 PR 게시
  절차로 인계할 수 있다.
- 최종 단계에서는 이 Stage 보고서 승인 후 `task-final-report` 절차에 따라 최종
  보고서, 오늘할일 완료 처리, 최종 검증, publish branch와 PR을 진행한다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하고 최종 보고서·PR 단계로 진행할지 확인을
  요청한다.
