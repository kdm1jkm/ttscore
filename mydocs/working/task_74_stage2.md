# Task #74 Stage 2 완료보고서 — 병렬 기동과 DB 재초기화 검증

GitHub Issue: [#74](https://github.com/kdm1jkm/ttscore/issues/74)
구현계획서: [`task_74_impl.md`](../plans/task_74_impl.md)
Stage: 2

## 단계 목적

고유 프로젝트명과 독립 포트를 사용하는 두 로컬 Supabase 스택을 동시에 기동해 worktree 병렬 실행 격리를 확인한다. DB 데이터 경로의 실제 tmpfs mount, Docker volume 부재, `down → up` 데이터 폐기, 새 `.env.local` 비밀번호로 역할·스키마·Auth·REST·Realtime이 재초기화되는지를 Docker 환경에서 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_74_stage2.md` | 병렬 기동, runtime mount, 데이터 폐기, 새 환경값 초기화와 레거시 볼륨 점유 조사 결과 기록 |
| `.env.local` | Git 제외 로컬 검증 환경. 최종 검증 시 API `8003`, DB `54369` 사용 |
| 임시 환경파일 | 두 번째 프로젝트 검증에 API `8002`, DB `54368`을 사용하고 검증 종료 후 삭제 |

## 본문 변경 정도 / 본문 무손실 여부

Stage 2는 실환경 검증 단계로 제품 코드와 공식 문서를 변경하지 않았다. 로컬 `.env.local`, 임시 환경파일, Task #74 전용 Compose 컨테이너·네트워크만 생성·변경·정리했다. 기존 `f824` worktree의 `ttscore-supabase` 프로젝트와 연결된 DB volume은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
docker compose ls --format json
docker volume inspect ttscore-supabase_supabase-db
pnpm supabase:up -- -p ttscore-supabase-74
docker compose -p ttscore-supabase-7402 --env-file <임시환경파일> up -d --wait
pnpm supabase:verify
node --env-file=<임시환경파일> scripts/verify-local-supabase.mjs
docker inspect ttscore-supabase-74-db-1
docker inspect ttscore-supabase-7402-db-1
docker volume ls
docker compose -p ttscore-supabase-74 --env-file .env.local exec -T db psql <probe SQL>
pnpm supabase:down -- -p ttscore-supabase-74
pnpm supabase:up -- -p ttscore-supabase-74
pnpm supabase:verify
docker compose -p ttscore-supabase-7402 --env-file <임시환경파일> down
git diff --check
git status --short
```

결과:

- OK — `ttscore-supabase-74`는 API `8001`, DB `54367`, `ttscore-supabase-7402`는 API `8002`, DB `54368`에서 동시에 모든 서비스가 healthy 상태가 됐다.
- OK — 두 환경에서 JSONB 호환, CAS, anonymous Auth, REST, private Realtime 계약 검증이 각각 통과했다.
- OK — DB container label의 Compose project는 각각 `ttscore-supabase-74`, `ttscore-supabase-7402`였고 독립 network를 사용했다.
- OK — 두 DB의 `/var/lib/postgresql/data` mount type은 모두 `tmpfs`였으며 나머지는 읽기 전용 SQL bind mount뿐이었다.
- OK — 기동 전후 Docker volume 목록은 동일했다. Task #74 프로젝트의 named·anonymous DB volume은 생성되지 않았다.
- OK — 첫 프로젝트에 만든 `task_74_ephemeral_probe`의 행 수가 재기동 전 `1`이었고, `down → up` 뒤 `to_regclass(...) is null`이 `true`여서 테이블 전체가 폐기됐다.
- OK — 재기동 뒤 역할·애플리케이션 스키마·Auth·REST·Realtime 전체 계약이 다시 통과했다.
- OK — 첫 프로젝트를 내리고 `.env.local`을 새 비밀번호와 API `8003`, DB `54369`로 재생성한 뒤 동일 프로젝트명을 기동했으며 모든 서비스와 계약 검증이 통과했다.
- OK — 검증 종료 후 Task #74의 두 프로젝트 container·network와 임시 환경파일을 제거했다. Docker에는 기존 `f824` worktree의 레거시 프로젝트만 남았다.
- 보류 — `ttscore-supabase_supabase-db`는 `C:/Users/kdm1j/.codex/worktrees/f824/ttscore/docker-compose.yml`에서 실행 중인 `ttscore-supabase-db-1`이 mount하고 있었다. 다른 작업 자원 보호 규칙에 따라 프로젝트 종료나 volume 삭제를 수행하지 않았다.
- 참고 — 최초 계약 검증은 이 worktree의 런타임 의존성이 없어 시작되지 않았고, `pnpm install --frozen-lockfile`로 lockfile의 454개 패키지를 설치한 뒤 양쪽 검증이 통과했다. lockfile과 Git 추적 파일은 변경되지 않았다.

## 잔여 위험

- 레거시 `ttscore-supabase_supabase-db` 1회 정리는 `f824` worktree가 사용을 종료할 때까지 보류돼 Task #74의 최종 수용 기준 중 해당 항목은 아직 완료되지 않았다.
- 고유 프로젝트명을 사용하더라도 worktree별 `.env.local`의 API·DB 포트가 같으면 병렬 기동할 수 없다. README에서 각 worktree의 환경 생성과 선택 포트 확인을 안내해야 한다.

## 다음 단계 영향

- Stage 3 README에는 DB 비영속 정책, worktree별 `.env.local`, `up/down`의 동일한 `-p ttscore-supabase-{N}` 사용법을 반영한다.
- Stage 3 최종 검증 후에도 레거시 프로젝트가 실행 중이면 volume을 삭제하지 않고 최종 보고 전 잔여 조건으로 유지한다.

## 승인 요청

- Stage 2 산출물과 검증 결과는 작업지시자가 Stage 3까지 연속 진행을 승인했으므로, 이 보고서 커밋 후 Stage 3으로 진행한다.
