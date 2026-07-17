# Task #63 Stage 3 완료보고서 — Supabase migration 배포 절차와 통합 검증 확정

GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)
구현계획서: [`task_63_impl.md`](../plans/task_63_impl.md)
Stage: 3

## 단계 목적

Stage 2에서 도입한 migration을 신규·기존 호스팅 Supabase에 안전하게 적용하는 공식 운영 절차를 만들고, SQL Editor 수동 schema 적용 경로를 제거한다. 대상·백업·migration 이력·실제 후조건·dry-run·별도 승인을 순서대로 강제하고, 전체 자동 검증과 격리 로컬 Supabase에서 애플리케이션 계약을 다시 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/deployment.md` | 235줄. 자격 증명, 백업, 신규 프로젝트, 기존 baseline, migration repair, dry-run·push, 앱 배포 순서, 롤백, 배포 후 검증과 실패 중단 절차를 공식 문서화했다. |
| `README.md` | 호스팅 Supabase의 `schema.sql` SQL Editor 수동 실행을 제거하고 공식 migration 문서, Anonymous Sign-ins와 Realtime public channel 비활성화로 연결했다. |
| `tests/deployment-docs.test.ts` | 58줄. README migration 진입점, 대상·백업·dry-run 순서, 세 baseline version, repair 한계, 비밀값·파괴적 명령 금지를 검증하는 테스트 4개를 추가했다. |
| `mydocs/working/task_63_stage3.md` | 공식 문서 변경, 보안 검토, 전체 자동·Supabase 통합 검증과 전용 환경 정리를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

README의 로컬 실행, 애플리케이션 실행·검증, 데이터·사용 흐름은 유지했다. 기존 “SQL Editor에서 `supabase/schema.sql` 실행” 한 항목만 migration 공식 문서 진입점으로 교체하고, 같은 위치에 원격 직접 schema 변경 금지와 기존 프로젝트 승인 경계를 추가했다.

신규 `docs/deployment.md`는 TTScore 제품 운영 문서다. 내부 하이퍼-워터폴 절차를 복제하지 않고 실제 Supabase CLI·Dashboard 작업과 앱·DB 호환성만 설명한다. `SUPABASE_ACCESS_TOKEN`, DB 비밀번호, Secret Key, project ref와 schema dump 원문을 기록하지 않으며 실제 값 예시도 넣지 않았다.

보안 검토에 따라 다음을 명문화했다.

- 자격 증명은 로그인 저장소 또는 배포 플랫폼 secret으로만 주입
- `supabase/.temp/`와 schema dump 비추적
- `migration repair`가 SQL을 적용하지 않는 이력 전용 명령임을 명시
- 부분 drift, 백업 부재, 대상 불명확, 동시 작업과 예상 밖 dry-run에서 즉시 중단
- service-role 전용 RPC, RLS와 private Broadcast select-only 검증
- DB migration 자동 역실행 금지와 최신 DB 호환 앱으로만 롤백

## 검증 결과

### 문서·관련 테스트

```bash
biome check docs/deployment.md README.md tests/deployment-docs.test.ts
node --env-file-if-exists=.env --test \
  tests/deployment-docs.test.ts \
  tests/supabase-schema.test.ts \
  tests/supabase-migrations.test.ts \
  tests/docker-compose.test.ts
git diff --check
```

- OK — 문서 회귀 4개와 Supabase schema·migration·Compose 관련 테스트를 포함한 20개가 통과했다.
- OK — 테스트 파일을 Biome 형식으로 정리한 뒤 포맷 검사가 통과했다.
- OK — README에 SQL Editor `schema.sql` 수동 실행 안내가 남지 않았다.
- OK — 문서에 세 migration version, baseline 상태 표, repair와 push 분리 승인, 백업·중단·롤백 조건이 존재한다.
- OK — 추적 문서와 테스트에서 실제 token·비밀번호·Secret Key 할당 패턴이 발견되지 않았다.
- OK — `git diff --check`가 경고 없이 통과했다.

### 전체 자동 검증

```bash
pnpm verify
pnpm audit --prod
```

- OK — `pnpm lint`: 204개 파일, 수정 없이 통과했다.
- OK — `pnpm test`: 전체 229개 테스트가 통과했다.
- OK — `pnpm build`: Next.js 16.2.10 production build, TypeScript와 4개 static page 생성이 통과했다.
- OK — `pnpm audit --prod`: 알려진 production 의존성 취약점이 없다.

### 로컬 Supabase 통합 검증

기존 Compose 프로젝트·볼륨과 분리된 `ttscore-task63-stage3` 프로젝트에서 구현계획서의 명령을 실행했다.

```bash
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
```

- OK — DB, Auth, REST, Realtime, schema snapshot migrate와 Kong이 모두 정상 상태가 됐다.
- OK — JSONB v1 무쓰기 조회, v2 단일 쓰기, stable UUID와 실제 CAS conflict retry가 통과했다.
- OK — atomic Broadcast RPC, anonymous auth와 receive-only private Realtime이 통과했다.
- OK — 검증 데이터와 익명 사용자는 검증 스크립트가 정리했다.
- OK — `pnpm supabase:down` 후 Stage 3 전용 volume까지 명시적으로 제거했다.
- OK — 최종 `docker compose ls --format json`은 `[]`이고 Stage 3 project label의 컨테이너·볼륨이 남지 않았다.
- OK — 다른 Docker 프로젝트와 기존 보존 볼륨은 변경하지 않았다.

## 잔여 위험

- 실제 운영 Supabase의 migration 이력, table·function·policy·권한과 기존 데이터 집계는 아직 확인하지 않았다.
- 운영 프로젝트의 플랜, 자동 backup 또는 PITR 상태를 저장소에서 알 수 없다. Stage 4에서 Dashboard의 실제 복구 지점과 담당 권한을 확인해야 한다.
- 운영 schema가 세 누적 상태 중 하나와 정확히 일치하지 않으면 문서의 baseline repair를 실행할 수 없다. 실제 diff를 근거로 reconciliation migration과 계획 변경 승인이 필요하다.
- hosted Realtime의 public channel 비활성화와 실제 private 정책 동작은 Stage 4 배포 환경에서 확인해야 한다.
- 공식 문서는 CLI `2.109.1` 기준이다. CLI를 갱신하면 명령 옵션과 문서 테스트를 함께 검토해야 한다.

## 다음 단계 영향

- Stage 4는 정확한 운영 Supabase 프로젝트와 백업·복구 가능 상태를 먼저 확인한다.
- 첫 작업은 `migration list`와 schema-only 대조이며 운영 DB 쓰기를 하지 않는다.
- 대조 결과를 세 baseline 상태 및 객체별 후조건과 비교해 repair 가능한 version 또는 부분 drift를 보고한다.
- `migration repair`가 필요하면 실제 schema 일치 근거와 정확한 version을 제시하고 별도 승인을 받는다.
- `db push`가 필요하면 repair 후 migration list, 기존 데이터 비민감 집계, backup 상태와 dry-run을 제시하고 다시 별도 승인을 받는다.
- 운영 접근 권한이나 복구 가능 상태가 없으면 Stage 4를 완료로 처리하지 않는다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4의 운영 DB 읽기 전용 대조로 진행한다.
- Stage 4 진입 승인은 읽기 전용 진단만 허용하며 `migration repair`와 `db push`는 각각 별도 승인을 요청한다.
