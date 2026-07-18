# Task #63 Stage 1 완료보고서 — Supabase migration 이력과 운영 대조 기준 확정

GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)
구현계획서: [`task_63_impl.md`](../plans/task_63_impl.md)
Stage: 1

## 단계 목적

현재 `supabase/schema.sql`의 Git 이력과 Supabase 공식 migration 계약을 대조하여 신규 DB와 이미 수동 설정된 운영 DB가 함께 사용할 순방향 migration 경계를 확정한다. 운영 DB에는 연결하거나 쓰지 않고, Stage 2에서 구현할 파일명·CLI 버전·후조건 검증과 Stage 4의 baseline/repair 중단 기준을 고정하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/tech/task_63_supabase_migration.md` | 173줄. 공식 migration 계약, CLI 2.109.1, 세 migration 경계, 객체별 후조건, 운영 상태별 repair/push 판단, Compose snapshot 책임과 보안·중단 기준을 확정했다. |
| `mydocs/working/task_63_stage1.md` | Stage 1 조사·검증 결과와 다음 단계 구현 입력을 기록했다. |

확정한 migration은 다음 세 개다.

| version | 이름 | 근거 |
|---|---|---|
| `20260714102125` | `create_room_storage` | 최초 room·rate limit 저장과 3인자 CAS RPC |
| `20260717120233` | `add_room_access_codes` | Task #36 접근 코드와 원자적 방 생성 RPC |
| `20260717144142` | `add_atomic_room_broadcast` | Task #42 최종 5인자 CAS+Broadcast RPC와 strict 수신 정책 |

Task #32의 `if not exists`·policy 재생성 변경은 로컬 snapshot의 재실행 보강이며 DB 의미 계약이 바뀌지 않아 별도 migration에서 제외했다. Task #42의 중간 base64url topic 계산은 같은 통합 시점에 최종 `p_room_id::text` 계약으로 교정됐으므로 배포 가능한 migration 하나로 합쳤다.

## 본문 변경 정도 / 본문 무손실 여부

기존 소스, SQL, README와 공식 문서는 수정하지 않았다. 신규 기술 조사 문서만 추가했으며 기존 Task #32·#36·#42 보고서와 Git 이력의 내용을 재작성하지 않고 필요한 schema 변경 근거만 참조했다. 운영 자격 증명, project ref, 연결 문자열, access code, room UUID와 사용자 JSONB는 조회하거나 기록하지 않았다.

## 검증 결과

실행 명령:

```bash
git log --follow --format="%H %cI %s" -- supabase/schema.sql
git diff 7be2c313^ 7be2c313 -- supabase/schema.sql
git diff 5b5fdad3^ 5b5fdad3 -- supabase/schema.sql
git diff 81ed3776^ 81ed3776 -- supabase/schema.sql
git diff 2af5a196^ 2af5a196 -- supabase/schema.sql
node --env-file-if-exists=.env --test tests/supabase-schema.test.ts
git diff --check
```

추가 확인:

```bash
npm view supabase version engines dist-tags --json
npx --yes supabase@2.109.1 migration list --help
npx --yes supabase@2.109.1 migration repair --help
npx --yes supabase@2.109.1 db push --help
npx --yes supabase@2.109.1 db dump --help
```

결과:

- OK — Git 이력은 최초 생성 `7be2c313`, Task #32 재실행 보강 `5b5fdad3`, Task #36 schema 변경 `81ed3776`, Task #42 변경 `2af5a196`과 최종 보정 `fcaee215`의 역할을 구분한다.
- OK — npm `latest`와 실제 실행 도움말에서 Supabase CLI `2.109.1`을 확인했다.
- OK — `migration list`는 local/remote 이력을 비교하고, `migration repair`는 `applied|reverted` 이력만 변경하며, `db push --dry-run`은 실제 적용 없이 예정 migration을 출력하는 옵션임을 확인했다.
- OK — Supabase 공식 문서는 원격 SQL Editor·Table Editor 직접 변경이 migration 이력을 우회하여 sync 오류를 만든다고 명시한다.
- OK — `tests/supabase-schema.test.ts`의 RLS, service-role 전용 RPC, 접근 코드와 Realtime receive-only 정책 테스트 4개가 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 운영 DB의 실제 schema와 `supabase_migrations.schema_migrations`는 아직 확인하지 않았다. Stage 4에서 정확한 대상·백업·접근 승인을 받은 뒤 읽기 전용으로 대조해야 한다.
- 운영 DB가 migration 내부의 일부 객체만 가진 부분 drift 상태라면 세 migration만으로 자동 정합화하지 않는다. repair와 push를 중단하고 실제 diff에 맞춘 reconciliation migration 및 계획 변경 승인이 필요하다.
- `schema.sql`과 migration 누적 결과의 동등성은 아직 자동화되지 않았다. Stage 2가 두 빈 DB와 구버전 업그레이드 시나리오를 실제로 검증해야 한다.
- CLI `2.109.1`은 조사 시점 최신 버전이다. Task #63 안에서는 exact pin하고, 이후 갱신 시 동작을 다시 검증해야 한다.

## 다음 단계 영향

- Stage 2는 확정한 세 version과 이름을 그대로 사용한다.
- `supabase@2.109.1`을 exact devDependency로 추가하고 `supabase/.temp/`를 Git에서 제외한다.
- canonical 운영 입력은 `supabase/migrations/*.sql`, `schema.sql`은 로컬 Compose 최신 snapshot으로 제한한다.
- 초기·Task #36 상태에서 후속 migration을 적용하는 데이터 보존 검증과, migration 누적 결과·snapshot의 공통 schema 계약 검증을 추가한다.
- 운영 `db push` 단축 명령은 만들지 않으며 Stage 3 공식 문서와 Stage 4 승인 절차에서 대상·list·dry-run을 확인한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 Supabase 증분 migration과 로컬 검증 구현으로 진행한다.
