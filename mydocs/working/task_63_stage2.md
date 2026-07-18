# Task #63 Stage 2 완료보고서 — Supabase 증분 migration과 로컬 검증 도입

GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)
구현계획서: [`task_63_impl.md`](../plans/task_63_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 복원한 세 schema 경계를 실제 Supabase CLI migration 이력으로 만들고, 신규 DB·초기 운영 상태·Task #36 운영 상태·기존 Compose snapshot이 모두 데이터 손실 없이 최신 RPC·RLS·Realtime 계약에 도달하는지 검증한다. 운영 프로젝트에는 연결하지 않고 Task #63 전용 Docker 프로젝트와 합성 데이터만 사용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/config.toml` | Supabase CLI migration을 활성화하고 DB major version 17, seed 비활성화를 기록했다. 운영 project ref와 자격 증명은 포함하지 않는다. |
| `supabase/migrations/20260714102125_create_room_storage.sql` | `rooms`, `rate_limit_buckets`, 구형 revision CAS·rate limit RPC와 초기 Realtime select 정책을 생성하는 빈 DB용 최초 migration이다. |
| `supabase/migrations/20260717120233_add_room_access_codes.sql` | 기존 room 데이터를 변경하지 않고 `room_access_codes`와 원자적 방·코드 생성 RPC를 추가한다. |
| `supabase/migrations/20260717144142_add_atomic_room_broadcast.sql` | 구형 3인자 RPC를 제거하고 5인자 CAS+Broadcast RPC, strict Broadcast select 정책과 service-role 권한을 적용한다. |
| `package.json`, `pnpm-lock.yaml` | Supabase CLI `2.109.1`을 exact devDependency와 lockfile에 고정했다. |
| `.gitignore` | CLI link·runtime 상태인 `supabase/.temp/`를 Git에서 제외했다. |
| `docker-compose.yml`, `tests/docker-compose.test.ts` | 기본 `schema.sql` 경로를 유지하면서 격리 검증 시 `SUPABASE_SCHEMA_PATH`로 개별 historical migration을 읽기 전용 mount할 수 있게 했다. |
| `tests/supabase-migrations.test.ts` | 정확한 version 순서, CLI 설정 비밀값 부재, 순방향·데이터 보존, snapshot과 migration의 최신 객체 동등성, 최신 함수 보안을 검증한다. |
| `tests/supabase-schema.test.ts` | 기존 최신 snapshot 보안 계약을 migration 누적 SQL에도 동일하게 적용해 두 경로의 drift를 탐지한다. |
| `mydocs/working/task_63_stage2.md` | 구현, DB 시나리오, 보안 검토와 격리 환경 정리 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

애플리케이션 TypeScript와 사용자 기능은 수정하지 않았다. 기존 `supabase/schema.sql` 본문도 변경하지 않고 로컬 Compose의 최신 멱등 snapshot으로 유지했다. 신규 migration은 Git의 실제 과거 SQL을 세 순방향 경계로 분리했으며, 기존 `rooms` JSONB를 갱신·삭제하거나 레거시 접근 코드를 추정 생성하는 SQL은 포함하지 않는다.

보안 검토에 따라 운영 자격 증명과 project ref를 config·Git에 넣지 않았고, CLI 임시 link 경로를 제외했다. 최신 `security definer` RPC는 `search_path = pg_catalog, pg_temp`, public/anon/authenticated 실행 권한 회수와 service_role 전용 grant를 유지한다. 로컬 검증용 `.env.local`은 무작위 로컬 전용 값이며 Git 변경에 포함되지 않았다.

## 검증 결과

### 계획 검증 명령

```bash
pnpm install --frozen-lockfile
pnpm exec supabase --version
node --env-file-if-exists=.env --test tests/supabase-schema.test.ts tests/supabase-migrations.test.ts
pnpm lint
git diff --check
```

결과:

- OK — frozen lockfile 설치는 변경 없이 완료됐고 CLI는 `2.109.1`을 출력했다.
- OK — migration·snapshot schema 테스트 13개가 통과했다.
- OK — Docker Compose 테스트 3개를 포함한 관련 테스트 16개가 통과했다.
- OK — `pnpm lint`가 203개 파일을 검사해 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

### Fresh migration과 재실행

Task #63 전용 `ttscore-task63-migrations` Compose 프로젝트와 전용 볼륨에서 DB·Realtime만 시작하고 고정 CLI로 실행했다.

```text
migration up
  applied: 20260714102125, 20260717120233, 20260717144142
migration list
  local/remote 세 version 일치
동일 DB migration up 재실행
  applied: []
```

- OK — 세 애플리케이션 테이블의 RLS가 모두 활성화됐다.
- OK — 최신 RPC만 `security definer`이며 `search_path=pg_catalog, pg_temp`다.
- OK — anon/authenticated 최신 RPC 실행은 false, service_role 실행은 true다.
- OK — 구형 3인자 RPC는 제거되고 최신 5인자 RPC만 존재한다.
- OK — Realtime 정책은 authenticated `SELECT`, `room:%`, `extension='broadcast'`로 제한된다.
- OK — 합성 방 생성 뒤 원자적 replace 결과 revision 2, JSONB 상태 `updated`, Broadcast 1건을 확인했다.
- OK — migration 재실행은 SQL을 다시 실행하지 않았고 합성 데이터 `2:updated`를 유지했다.

### 초기 schema baseline 업그레이드

격리 볼륨을 초기화하고 첫 migration SQL만 수동 적용된 상태를 재현했다. 첫 version만 `migration repair --status applied`로 기록한 뒤 `migration up`을 실행했다.

```text
baseline: 20260714102125
applied: 20260717120233, 20260717144142
```

- OK — 기존 합성 room은 revision 1, `schemaVersion: 1`, 상태 `legacy-initial`을 그대로 유지했다.
- OK — 기존 room에 접근 코드를 추정 생성하지 않아 access code 수는 0건이다.
- OK — 최신 5인자 RPC가 존재하고 구형 3인자 RPC가 제거됐다.

### Task #36 baseline 업그레이드

격리 볼륨을 다시 초기화하고 앞의 두 migration SQL과 방·edit/view 코드 두 개가 있는 상태를 재현했다. 두 version만 applied repair한 뒤 마지막 migration을 적용했다.

```text
baseline: 20260714102125, 20260717120233
applied: 20260717144142
```

- OK — 기존 합성 room의 revision 1, 상태 `legacy-access`와 접근 코드 2개가 보존됐다.
- OK — 최신 RPC replace 뒤 revision 2, 상태 `after-broadcast`, Broadcast 1건을 확인했다.
- OK — local/remote migration 목록이 세 version으로 일치했다.

### Compose snapshot 통합 검증

migration 전용 프로젝트와 볼륨을 제거한 뒤 별도 `ttscore-task63-snapshot` 프로젝트에서 기본 `supabase/schema.sql` 경로로 전체 스택을 시작했다.

```bash
node --env-file=.env.local scripts/verify-local-supabase.mjs
```

- OK — JSONB v1 무쓰기 조회, v2 단일 쓰기, stable UUID와 CAS 재시도가 통과했다.
- OK — atomic Broadcast RPC, anonymous auth와 receive-only private Realtime이 통과했다.
- OK — 검증 합성 데이터와 익명 사용자가 스크립트의 `finally`에서 정리됐다.

### 격리 환경 정리

- OK — `ttscore-task63-migrations` 컨테이너·네트워크·전용 볼륨을 제거했다.
- OK — `ttscore-task63-snapshot` 컨테이너·네트워크·전용 볼륨을 제거했다.
- OK — 최종 `docker compose ls --format json`은 `[]`이며 두 project label의 컨테이너·볼륨이 남지 않았다.
- OK — 다른 Docker 프로젝트와 기존 보존 볼륨은 변경하지 않았다.

## 잔여 위험

- 운영 DB의 실제 객체와 migration 이력은 아직 확인하지 않았다. 로컬 시나리오의 baseline repair 성공이 운영 DB repair 승인을 의미하지 않는다.
- 부분 drift 상태는 의도적으로 자동 처리하지 않는다. Stage 4에서 객체별 후조건이 하나라도 다르면 repair·push를 중단하고 reconciliation migration 계획을 다시 승인받아야 한다.
- `schema.sql`은 계속 로컬 Compose snapshot으로 남는다. 신규 테스트가 migration의 테이블·함수·정책과 보안 계약을 비교하지만, 향후 새로운 객체 유형을 추가하면 동등성 extractor와 테스트 범위도 함께 갱신해야 한다.
- Stage 2는 실제 호스팅 Supabase의 Realtime 관리 schema 버전과 public channel 설정을 확인하지 않았다.

## 다음 단계 영향

- Stage 3은 `docs/deployment.md`에 신규 프로젝트 push와 기존 프로젝트 baseline 절차를 분리해 작성한다.
- README의 SQL Editor 수동 실행 안내를 제거하고 migration 문서로 연결한다.
- 운영 배포는 `migration list`와 객체별 후조건, 백업, `db push --dry-run`을 확인하며 SQL Editor 직접 변경을 금지한다.
- 전체 `pnpm test`, `pnpm build`, `pnpm verify`, 생산 의존성 audit와 로컬 Supabase 통합 검증을 다시 실행한다.
- Stage 4에서는 실제 운영 DB 결과를 이번 세 로컬 기준과 비교하되 repair와 push를 각각 별도 승인받는다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 안전한 배포 절차 문서화와 전체 통합 검증으로 진행한다.
