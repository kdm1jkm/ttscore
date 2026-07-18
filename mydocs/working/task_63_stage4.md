# Task #63 Stage 4 완료보고서 — 운영 Supabase migration 정합화와 검증

GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)
구현계획서: [`task_63_impl.md`](../plans/task_63_impl.md)
Stage: 4

## 단계 목적

Stage 1~3.1에서 구축한 migration 진실 원천과 GitHub Actions 배포 경로를 실제 운영 Supabase에 적용한다. 운영 객체·이력·데이터를 비민감 집계로 대조하고, 승인된 migration만 적용한 뒤 데이터 보존, 최신 RPC, 권한, RLS, Realtime 정책과 배포 앱의 핵심 사용자 흐름을 확인한다.

Task #73 병합 뒤 최신 앱이 typed metadata를 전달하는 9인자 생성 RPC와 10인자 교체 RPC를 요구했으나, 운영 DB에는 Task #63의 기존 4인자·5인자 RPC만 존재해 `PGRST202`가 발생했다. Task #63을 최신 `main`에 재베이스하고 typed metadata backfill과 최신 RPC 전환을 수행하는 네 번째 순방향 migration을 추가해 이 drift를 해소했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/migrations/20260718094426_add_room_typed_metadata.sql` | 230줄. 기존 v1/v2 JSONB에서 5개 typed metadata를 backfill하고 제약을 적용한 뒤 최신 생성·교체 RPC와 service role 실행 경계를 구성한다. |
| `tests/supabase-migrations.test.ts` | 169줄. migration 경계를 4개로 확장하고 최신 snapshot 함수 동등성, 데이터 보존, backfill, RPC 권한을 검증한다. |
| `tests/supabase-schema.test.ts` | 155줄. snapshot과 누적 migration 결과에서 typed metadata·제약·최신 RPC·RLS·Realtime 정책이 동일한지 검증한다. |
| `mydocs/working/task_63_stage4.md` | 운영 대조, 승인 경계, 적용 결과, 앱 smoke test, CI gate 활성화와 잔여 위험을 기록한다. |

외부 운영 상태는 다음과 같이 정합화했다.

- 기존 세 migration의 로컬·운영 이력 일치 확인
- 네 번째 migration dry-run과 별도 적용 승인 후 운영 적용
- 적용 후 네 migration의 로컬·운영 이력 일치 및 pending 0건 확인
- repository variable `SUPABASE_MIGRATIONS_ENABLED=true` 활성화
- 운영 project ref, 연결 문자열, token, 비밀번호, Secret Key와 접근 코드 값은 문서·Git·채팅에 기록하지 않음

## 본문 변경 정도 / 본문 무손실 여부

기존 세 migration은 수정하지 않았다. 네 번째 migration만 순방향으로 추가했으며 기존 `rooms.data`, `revision`, 방 식별자와 기존 접근 코드 데이터를 재작성하거나 추정 생성하지 않는다.

typed metadata backfill은 v1/v2 JSONB의 기존 값만 사용한다. 필수 값이 없거나 허용 범위를 벗어나면 기본값으로 덮지 않고 migration을 실패시킨다. 운영 사전 집계에서 방 7개 모두 schema version, 이름, phase, score mode, handicap enabled 변환 조건을 충족했다.

적용 직전과 적용 직후 다음 비민감 데이터 기준이 동일했다.

- `rooms` 7행
- revision 합계 268
- 방 ID·revision·JSONB 해시를 정렬 결합한 데이터 지문 동일
- `room_access_codes` 0행

운영 smoke test에서 만든 방 1개와 연결 접근 코드 2개는 정확히 식별한 뒤 삭제했다. 정리 후 방 7행, revision 합계 268, 접근 코드 0행과 기존 데이터 지문으로 복원됐다.

## 검증 결과

### migration과 로컬 업그레이드 검증

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/supabase-schema.test.ts \
  tests/supabase-migrations.test.ts \
  tests/realtime-publish.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

격리 로컬 Supabase에서는 다음 두 경로를 검증했다.

```text
1. 빈 DB -> 네 migration 전체 적용 -> 최신 typed metadata·RPC·권한 확인
2. 기존 세 migration + v1 legacy 방 -> 네 번째 migration만 적용 -> 데이터 해시·revision 보존 확인
```

결과:

- OK — 대상 schema·migration·Realtime 테스트 23개가 통과했다.
- OK — 전체 테스트 252개가 통과했다.
- OK — `pnpm lint`가 수정 없이 통과했다.
- OK — Next.js 16.2.10 production build가 성공했다.
- OK — 빈 DB에는 네 migration이 순서대로 적용됐고 생성 RPC가 방 1행과 접근 코드 2행을 원자적으로 만들었다.
- OK — 기존 세 migration 상태에서는 네 번째 파일만 pending으로 탐지됐다.
- OK — v1 legacy 방의 JSONB 해시와 revision이 backfill 전후 동일했고 5개 typed metadata가 예상값으로 채워졌다.
- OK — 9인자 생성 RPC와 10인자 교체 RPC가 트랜잭션에서 동작했으며 rollback 뒤 합성 데이터가 남지 않았다.
- OK — 로컬 Supabase JSONB v1 호환, v3 단일 쓰기, CAS, atomic Broadcast, anonymous Auth와 receive-only Realtime 통합 검증이 통과했다.
- OK — 이번 작업이 시작한 Docker Compose 프로젝트는 모두 종료했다. 다른 worktree가 소유한 프로젝트는 변경하지 않았다.

### 운영 사전 대조와 적용

실행 명령:

```bash
supabase migration list --linked
supabase db query --linked "<비민감 집계 SQL>"
supabase db push --linked --dry-run
supabase db push --linked --yes
supabase migration list --linked
supabase db push --linked --dry-run
```

결과:

- OK — 운영 backup과 복구 가능 상태를 확인한 뒤 쓰기 단계별 승인을 받았다.
- OK — 사전 대조에서 기존 세 migration은 일치했고 네 번째 migration 하나만 미적용이었다.
- OK — 운영 방 7개에서 5개 backfill 비호환 집계가 모두 0이었다.
- OK — dry-run은 `20260718094426_add_room_typed_metadata.sql` 하나만 적용 대상으로 출력했다.
- OK — 별도 승인 후 네 번째 migration이 오류 없이 적용됐다.
- OK — 적용 후 네 migration의 local/remote version이 모두 일치하고 최종 dry-run은 remote database가 최신 상태임을 확인했다.
- OK — 기존 방 행 수, revision 합계와 JSONB 데이터 지문이 적용 전후 동일했다.
- OK — typed metadata null 행은 0이고 신규 생성·교체 RPC는 존재하며 구 시그니처는 제거됐다.
- OK — 세 애플리케이션 테이블 모두 RLS가 활성화됐다.
- OK — 최신 생성·교체 RPC는 service role만 실행 가능하고 anon/authenticated 실행 권한은 없다.
- OK — authenticated private Realtime SELECT 정책은 1개이며 클라이언트 write 정책은 0개다.

### 배포 앱 smoke test와 정리

실제 배포 앱 UI에서 다음 흐름을 수행했다.

```text
메인 -> 합성 경기방 생성 -> 참가자 추가 -> 새로고침 재조회 -> 합성 데이터 정리
```

결과:

- OK — 경기방 생성이 성공해 기존 `PGRST202`가 재발하지 않았다.
- OK — 참가자 추가가 최신 교체 RPC로 저장됐고 revision이 1에서 2로 증가했다.
- OK — 새로고침 뒤 방 이름과 참가자 데이터가 다시 조회됐다.
- OK — 교체 RPC의 atomic Broadcast insert가 함께 성공했고 로컬 통합 검증에서 private Realtime 수신을 확인했다.
- OK — 합성 방이 정확히 1개이고 연결 접근 코드가 2개임을 확인한 뒤 해당 방만 삭제했다.
- OK — 정리 후 합성 방 0개, 운영 방 7개, 접근 코드 0개와 원래 데이터 지문을 확인했다.

### GitHub Actions 활성화

실행 명령:

```bash
gh variable set SUPABASE_MIGRATIONS_ENABLED --body true
gh variable get SUPABASE_MIGRATIONS_ENABLED
```

결과:

- OK — repository migration gate가 `true`로 활성화됐다.
- OK — production environment secret 값은 조회하거나 출력하지 않았다.
- 대기 — workflow 파일이 아직 `main`에 병합되지 않았으므로 실제 GitHub Actions 실행은 최종 PR merge의 `main` push에서 검증한다.

## 잔여 위험

- production migration workflow의 실제 GitHub-hosted runner 연결은 최종 PR merge 전에는 실행할 수 없다. merge 직후 workflow 성공과 최종 migration 4개 일치를 확인해야 한다.
- 현재 저장소 요금제에서는 production environment reviewer와 deployment branch policy를 사용할 수 없다. workflow의 `main` ref guard와 활성화 variable이 운영 안전 경계다.
- Vercel 앱 배포와 DB migration workflow는 독립적으로 시작될 수 있으므로 후속 migration도 이전·신규 앱이 함께 동작하는 expand-contract 방식이어야 한다.
- 운영 브라우저 smoke test는 한 편집 세션의 생성·수정·재조회와 atomic Broadcast 성공을 확인했다. 별도 두 클라이언트 간 화면 갱신은 로컬 통합 검증으로 보완했다.

## 다음 단계 영향

- 최종 보고서와 PR을 작성하고 승인 후 `main`에 병합한다.
- merge가 만든 `main` push에서 production migration workflow가 자동 실행돼야 한다.
- workflow는 pending migration 0건이어도 list → dry-run → push → list 순서를 수행하며 GitHub runner의 project DB 연결과 이력 일치를 검증한다.
- workflow 성공과 앱 운영 상태를 확인한 뒤에만 Task #63을 완료하고 PR merge 정리 절차를 수행한다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 최종 보고서 작성과 PR 게시 단계로 진행한다.
