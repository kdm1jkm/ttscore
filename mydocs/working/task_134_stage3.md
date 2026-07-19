# 단계 보고서

GitHub Issue: [#134](https://github.com/kdm1jkm/ttscore/issues/134)
구현계획서: [`task_134_impl.md`](../plans/task_134_impl.md)
Stage: 3

## 단계 목적

canonical 5개 migration을 로컬 Supabase 빈 DB에 적용하고, migration history·schema·RPC·Realtime·저장 데이터 보존 경계를 확인한다. 검증 후 로컬 stack과 임시 자원이 남지 않도록 정리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_134_stage3.md` | 로컬 Supabase 기동·migration list·verify·종료 결과 기록 |
| 소스 파일 | 변경 없음; 실행 검증과 환경 준비만 수행 |

## 본문 변경 정도 / 본문 무손실 여부

소스·schema·migration 파일은 변경하지 않았다. `.env.local`은 로컬 검증용으로 생성되었고 Git 추적 대상이 아니며, `node_modules`는 lockfile 기준 의존성 설치 결과로 생성된 무추적 환경이다.

## 검증 결과

실행 명령:

```powershell
pnpm env:local
pnpm install --frozen-lockfile
pnpm supabase:up -- -p ttscore-supabase-134
$vars = @{}; Get-Content .env.local | ForEach-Object { if ($_ -match '^([^#=]+)=(.*)$') { $vars[$matches[1]] = $matches[2] } }; $dbUrl = 'postgresql://postgres:' + [uri]::EscapeDataString($vars.POSTGRES_PASSWORD) + '@127.0.0.1:' + $vars.SUPABASE_DB_PORT + '/postgres'; pnpm exec supabase migration list --db-url $dbUrl
pnpm supabase:verify -- -p ttscore-supabase-134
pnpm supabase:down -- -p ttscore-supabase-134
docker ps -a --filter name=ttscore-supabase-134 --format "{{.Names}} {{.Status}}"
git status --short
git diff --check
```

결과:

- OK — `.env.local` 생성 후 `ttscore-supabase-134` stack이 정상 기동했다. API port는 `8000`, DB port는 `54322`였다.
- OK — 로컬 migration list에 `20260714102125`, `20260717120233`, `20260717144142`, `20260718094426`, `20260719153000` 5개가 모두 표시되었다. local stack은 `supabase/schema.sql` baseline으로 기동되어 `remote` history 필드는 비어 있었으므로 production 적용 history의 증거로 사용하지 않았다.
- OK — `pnpm supabase:verify` exit code 0. JSONB v1→v3 보존, stable UUID·unknown preservation·CAS retry, direct Broadcast, partition-independent room save, anonymous auth, receive-only Realtime 검증이 통과했다.
- OK — 검증 후 `pnpm supabase:down`이 모든 container와 `ttscore-supabase-134_default` network를 제거했다. 종료 후 잔여 container 출력은 없었다.
- OK — 작업 트리에는 Stage 3 보고서 외 소스 변경이 없고 `git diff --check` 경고가 없다.
- 복구 기록 — 최초 `supabase:up`은 `.env.local` 부재로 중단되었고, 최초 `migration list --local`은 CLI 기본 비밀번호로 접속해 실패했다. `.env.local` 생성 및 stack 실제 DB URL 주입으로 재검증했다.

## 잔여 위험

- 로컬 stack은 schema snapshot baseline을 사용하므로 production과 동일한 `supabase_migrations.schema_migrations` 적용 history를 제공하지 않는다. 실제 production migration list·dry-run·apply·final JSON list는 아직 GitHub Actions에서 확인하지 않았다.
- `supabase:verify` 출력에 의도된 Broadcast publisher `CHANNEL_ERROR` 시나리오 로그가 포함되었으나 전체 검증은 exit code 0으로 종료되었고, 해당 실패 경로의 저장·복구 검증은 통과했다.

## 다음 단계 영향

- Stage 4에서 전체 테스트·Biome·TypeScript·production build와 `git diff --check`를 실행하고, 원격 workflow 확인 결과를 최종 보고서에 반영한다.

## 승인 요청

- Stage 3 산출물과 로컬 검증 결과를 승인하면 Stage 4로 진행한다.
