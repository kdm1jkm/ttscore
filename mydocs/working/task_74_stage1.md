# Task #74 Stage 1 완료보고서 — 비영속 DB와 고유 프로젝트 실행 계약

GitHub Issue: [#74](https://github.com/kdm1jkm/ttscore/issues/74)
구현계획서: [`task_74_impl.md`](../plans/task_74_impl.md)
Stage: 1

## 단계 목적

PostgreSQL 데이터 경로를 Docker volume이 아닌 tmpfs로 전환하고, 모든 로컬 Supabase 기동·종료가 `-p ttscore-supabase-{N}` 형식의 고유 프로젝트명을 사용하도록 실행 계약을 구현한다. Docker를 실행하지 않는 결정적 테스트로 프로젝트명 검증과 Compose 명령 순서를 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docker-compose.yml` | 고정 프로젝트명과 named volume 제거, DB 데이터 경로에 tmpfs mount 적용 |
| `scripts/local-supabase.mjs` | `-p ttscore-supabase-{N}` 검증, Compose 전역 옵션 조립, Docker 종료 코드 전달을 담당하는 62줄 실행 래퍼 추가 |
| `package.json` | `supabase:up/down`을 실행 래퍼 진입점으로 변경 |
| `tests/docker-compose.test.ts` | 고정 name·DB volume 부재와 tmpfs 계약 테스트 추가 |
| `tests/local-supabase.test.ts` | 정상·오류 인수, 명령 순서, 프로세스 결과 전달을 검증하는 104줄 테스트 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 문서 본문 변경은 없다. SQL 초기화 bind mount, DB healthcheck, Auth·REST·Realtime·migration·Kong 서비스 구성은 유지했고 DB 저장 mount와 Compose 프로젝트 선택 경로만 변경했다. `supabase:verify` 계약도 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
node --test tests/docker-compose.test.ts tests/local-supabase.test.ts
pnpm supabase:up
pnpm supabase:up -- -p invalid-project-74
docker compose -p ttscore-supabase-74 --env-file .env.local config --quiet
pnpm lint
git diff --check
```

결과:

- OK — 자동 테스트 8개가 모두 통과했다.
- OK — 인수 없는 `pnpm supabase:up`은 사용법 오류로, 잘못된 프로젝트명은 형식 오류로 Docker 실행 전에 종료됐다.
- OK — pnpm이 전달한 선행 `--`를 허용하면서 실제 `-p`와 프로젝트명 한 쌍만 인정했다.
- OK — Compose config가 오류 없이 렌더링됐고 DB 데이터 경로는 tmpfs이며 named DB volume 선언이 없다.
- OK — `pnpm lint`가 204개 파일을 검사해 오류 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 외부 의존성과 lockfile 변경이 없다.

## 잔여 위험

- 실제 두 프로젝트의 동시 기동, tmpfs runtime mount, 데이터 폐기와 초기화 재실행은 Stage 2에서 Docker 환경으로 확인해야 한다.
- `up`과 `down`에 서로 다른 유효 프로젝트명을 입력하면 다른 프로젝트가 남을 수 있으므로 README 안내와 Stage 2 종료 상태 검증이 필요하다.

## 다음 단계 영향

- Stage 2는 `ttscore-supabase-74`와 별도 포트 환경의 `ttscore-supabase-7402`를 동시에 기동해 프로젝트·네트워크·포트 격리를 확인한다.
- Stage 2에서 기존 레거시 volume의 정확한 대상과 미점유를 확인한 뒤 승인된 1회 정리를 수행한다.

## 승인 요청

- Stage 1 산출물과 검증 결과는 작업지시자가 Stage 3까지 연속 진행을 승인했으므로, 이 보고서 커밋 후 Stage 2로 진행한다.
