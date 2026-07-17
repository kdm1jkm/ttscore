# Task #73 Stage 1 완료 보고서 — typed metadata column과 원자 저장 RPC 구축

GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)
구현계획서: [`task_73_impl.md`](../plans/task_73_impl.md)
Stage: 1

## 단계 목적

경기방 저장 row의 모든 field를 column, JSONB aggregate, 파생값, legacy 호환값으로 분류하고 작업지시자가 승인한 `schema_version`, `name`, `phase`, `score_mode`, `handicap_enabled`만 실제 `public.rooms` column으로 승격한다. 기존 v1/v2 JSONB에서 이 값을 backfill하고, 생성·교체 RPC가 metadata, JSONB, revision과 access code 또는 Realtime Broadcast를 한 transaction에서 처리하도록 SQL 계약을 구축한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/schema.sql` | 승인된 5개 column, legacy backfill, not-null/check constraint, 새 create/replace RPC signature와 원자 갱신을 추가했다. |
| `tests/supabase-schema.test.ts` | 승인 column만 존재하는지, backfill 순서와 무기본값 실패, create RPC와 권한 경계를 검증한다. |
| `tests/realtime-publish.test.ts` | metadata·JSONB·revision·Broadcast의 동일 함수 갱신, change 객체 검증, 즉시 revoke와 동적 SQL 부재를 검증한다. |
| `mydocs/orders/20260718.md` | Stage 1 완료 보고 후 Stage 2 승인 대기로 비고를 갱신했다. |
| `mydocs/working/task_73_stage1.md` | field 감사, 구현·보안 결정, 검증 결과와 잔여 위험을 기록했다. |

## field 전수 감사 결과

| 기존 field | 분류 | Stage 1 결정 |
|---|---|---|
| `schemaVersion` | typed metadata | `rooms.schema_version smallint`로 backfill하며 v3 row의 저장 계약 판별자로 사용한다. |
| `room.name` | typed metadata | `rooms.name text`로 backfill하고 길이 1~120 check를 적용한다. |
| `room.phase` | typed metadata | `rooms.phase text`로 backfill하고 `setup/league/completed` check를 적용한다. |
| `room.detailedScoreEnabled` | typed metadata의 legacy 표현 | `rooms.score_mode`의 `detailed/winner_only`로 backfill한다. v3에서는 boolean 표현을 쓰지 않는다. |
| `room.handicap.enabled` | typed metadata | `rooms.handicap_enabled boolean`로 backfill한다. |
| `room.matchFormat` | JSONB 원자 설정 | 작업지시자 결정에 따라 column으로 만들지 않고 v3 `data.settings`에 유지한다. |
| `room.scoringRule.targetPoints`, `winBy` | JSONB 원자 설정 | point rule로 `data.settings`에 유지한다. |
| `room.handicap.formula`, `maxHandicap` | JSONB 조건부 설정 | disabled에는 field가 없고 enabled에서만 두 값을 함께 요구하는 union으로 Stage 2에서 구현한다. |
| `members`, `matches`, `draft`, `sets` | JSONB aggregate | room 단위 CAS aggregate로 유지한다. |
| `bestOfSets` | 파생값 | `matchFormat`에서 계산하며 v3 원본에는 저장하지 않는다. |
| snapshot `status`, `isCompleted` | 파생값 | `phase`에서 계산하며 저장 column으로 만들지 않는다. |
| 참가자·대진 UUID, round/sequence, match `status`, `updatedAt` | 식별/도메인 의미 | 가변 aggregate의 의미 field로 JSONB에 유지한다. |
| v1 평면 참가자 참조와 JSON metadata wrapper | legacy 호환 | decoder 입력으로만 유지하고 최초 실제 mutation의 v3 writer에서 canonical 형태로 제거한다. |
| `room_id`, `revision`, `created_at`, `updated_at` | 기존 typed metadata | 현재 column과 역할을 그대로 유지한다. |

## 구현·보안 결정

- backfill은 기존 JSONB의 실제 값만 사용하며 누락·오염 row를 임의 기본값으로 통과시키지 않는다. 5개 값 중 하나라도 채우지 못하면 SQLSTATE `23502`로 schema 적용을 중단한다.
- backfill 성공 확인 뒤에만 not-null과 enum/range check를 적용한다.
- `replace_room_document`는 승인된 metadata 5개, JSONB와 change를 parameter로 받고 CAS update와 Broadcast insert를 한 PL/pgSQL transaction에서 수행한다.
- `create_room_with_access_codes`는 metadata·JSONB room row와 edit/view access code를 같은 함수 transaction에서 생성한다.
- `security definer`인 replace 함수는 `search_path = pg_catalog, pg_temp`를 고정하고 topic이 room UUID와 일치하는지 확인한다.
- Realtime `p_change`는 JSON object만 허용하고 dynamic SQL을 사용하지 않는다.
- compound-write 함수는 정의 직후 `public`, `anon`, `authenticated`의 실행 권한을 revoke하고 마지막에 `service_role`에만 grant한다. schema 적용이 뒤에서 실패해도 기본 `PUBLIC EXECUTE`가 남지 않는다.
- Next.js 16.2.10의 `data-security.md`와 `project-structure.md`를 확인해 DB 접근을 server-only data adapter에 집중하고 raw 저장 row를 client 경계에 노출하지 않는 기존 구조를 유지했다.

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 RLS, access code 고유성, receive-only Realtime policy, revision CAS와 event payload 형식은 유지했다. RPC signature는 typed metadata를 받도록 의도적으로 변경됐으며 기존 Supabase adapter 연결은 구현계획에 따라 Stage 3에서 수행한다.

## 검증 결과

실행 명령:

```powershell
rg -n 'schemaVersion|name|matchFormat|phase|targetPoints|winBy|detailedScoreEnabled|handicap|revision|createdAt|updatedAt' src tests scripts docs supabase
node --env-file-if-exists=.env --test tests/supabase-schema.test.ts tests/realtime-publish.test.ts
pnpm lint
git diff --check
```

결과:

- OK — field 검색이 현재 저장·domain·snapshot·Realtime 소비자를 확인했으며 Stage 2~4 전환 대상이 감사표와 일치했다.
- OK — SQL·Realtime 계약 테스트 10개가 모두 통과했다.
- OK — Biome가 202개 파일을 검사했고 오류나 자동 수정이 없었다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — dependency는 `pnpm install --frozen-lockfile`로 준비했으며 lockfile 변경 없이 기존 454개 package를 재사용했다.

## 잔여 위험

- 실제 PostgreSQL에 schema를 적용하는 backfill·constraint·RPC 실행 검증은 구현계획상 Stage 5의 로컬 Supabase 통합 검증에 남아 있다. Stage 1은 SQL 문자열 계약과 정적 보안 경계를 검증했다.
- Stage 1의 새 RPC signature와 현재 `src/server/data/supabase.ts` adapter는 아직 일치하지 않는다. Stage 3 전까지 새 schema만 단독 적용하면 application write가 실패하므로 중간 Stage 산출물을 배포하지 않는다.
- v3 JSONB `settings`와 conditional handicap union은 Stage 2 codec 구현 전이므로 현재 writer는 여전히 v2 JSONB를 사용한다.

## 다음 단계 영향

- Stage 2는 이 보고서의 field 감사와 승인된 5개 column을 변경하지 않고 typed row codec을 구현한다.
- v1/v2 decoder는 backfilled 5개 column과 legacy JSON 값을 대조하고, v3 writer는 이 5개 값만 column으로 분리한다.
- `matchFormat`, point rule과 enabled handicap 세부값은 v3 `data.settings`에 두며 disabled handicap에는 세부 field가 없어야 한다.
- 추가 column 후보가 발견되어도 자동 추가하지 않고 작업지시자 승인을 다시 받는다.

## 승인 요청

- Stage 1의 field 분류, 5개 metadata column, backfill·constraint, create/replace RPC와 보안·검증 결과를 승인하면 Stage 2 저장 row codec과 도메인 union 구현으로 진행한다.
