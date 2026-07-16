# Task #41 Stage 4 보고서

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)
구현계획서: [`task_41_impl.md`](../plans/task_41_impl.md)
Stage: 4

## 단계 목적

승인된 JSONB v2 계약을 실제 로컬 Supabase `rooms.data`와 revision CAS RPC에서 검증하고, 장기 유지할 최종 구조·중복 조건·버전 호환·롤백 정책을 공식 아키텍처 문서에 반영한다. v1 문서 조회는 무쓰기이고 최초 실제 mutation만 v2 단일 쓰기를 수행하는지, 안정 UUID와 의미 필드가 실제 JSONB에서도 보존되는지를 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/verify-local-supabase.mjs` | 실제 v1 JSONB 삽입, 무쓰기 조회, 신규 v2 방 삽입, 실제 CAS 경쟁·재시도, v2 전체 저장, 상태별 키·의미·크기 비교와 검증 데이터 정리를 추가했다. |
| `docs/architecture.md` | 최신 JSONB aggregate 구조, 안정 ID와 의미 필드, player snapshot 비정규화 조건, 상태별 대진 구조, dual-read/single-write와 롤백 제약을 공식 계약으로 추가했다. |
| `mydocs/working/task_41_stage4.md` | Stage 4 통합 검증 결과, 환경 조정, 잔여 위험과 최종 보고 단계 인계 사항을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

`docs/architecture.md`의 기존 계층·Next.js·Supabase 경계 설명은 재작성하지 않고, 기존 `RoomDocumentStore` 조합 설명 뒤에 `경기방 JSONB 문서 계약` 절을 추가했다. 후보 비교나 이슈별 상세 판단은 공식 문서에 중복하지 않고 기존 [`task_41_jsonb_structure.md`](../tech/task_41_jsonb_structure.md)를 참조하도록 했다.

공식 계약은 참가자 이름을 키가 아닌 `displayName` 값으로 명시하고, 참가자·대진 UUID와 `matchFormat`, `phase`, `roundIndex`, `sequenceIndex`, `status`, 점수 객체, `draft.updatedAt`을 유지한다. `playerA`·`playerB`에는 안정 `memberId`, 이름, 부수를 함께 두되 대진 생성 뒤 참가자 편집 잠금과 strict 검증을 중복 허용 조건으로 기록했다. 상태와 맞지 않는 빈 `sets`와 null `draft`만 생략한다.

Supabase 테이블, RLS와 RPC 정의는 변경하지 않았다. 보안 검토 기준에 따라 검증 스크립트는 Git에서 제외된 `.env.local`에서 자격 증명을 읽고 값을 출력하지 않으며, 합성 데이터만 Supabase SDK와 매개변수화된 RPC로 처리한다. 합성 방·rate limit bucket·익명 사용자는 `finally`에서 정리하고 스택 종료까지 확인했다.

## 검증 결과

실행 명령:

```powershell
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm verify
rg -n 'playerAMemberId|playerBMemberId|playerA|playerB|roundIndex|sequenceIndex|status|updatedAt' src tests scripts docs
git diff --check
```

결과:

- OK: `.env.local`을 로컬 전용 자격 증명으로 생성했고 `.gitignore`의 `.env*` 규칙으로 Git 제외됨을 확인했다.
- OK: 최종 `pnpm supabase:up`에서 DB, Auth, REST, Realtime, schema migration과 Kong이 모두 정상 상태가 됐다.
- OK: 신규 방이 처음부터 v2로 저장됐다.
- OK: 실제 v1 문서 조회 뒤 revision과 `schemaVersion: 1`이 그대로여서 단순 조회가 쓰기를 발생시키지 않았다.
- OK: 경쟁 RPC가 revision 1을 2로 먼저 바꾼 뒤 애플리케이션의 첫 CAS가 실패했고, 재조회·재적용 후 같은 경기 UUID를 revision 3의 v2 문서로 저장했다.
- OK: 실제 v2 JSONB는 참가자·대진 UUID, 라운드·순서·상태·이름·부수·점수를 보존했고, 이름을 키로 사용하지 않았다. `in_progress`에는 `draft`만 남았으며 v1 평면 참가자 참조와 `sets` placeholder는 없었다.
- OK: 한 경기 진행 표본은 compact JSON UTF-8 기준 v1 659B에서 v2 834B로 175B, 26.6% 증가했다. 3경기 Stage 1 표본의 14.8%와 비율이 다른 것은 고정 루트 필드 대비 스냅샷 수가 다른 표본 크기 차이이며, 두 결과 모두 읽기 지역성을 위한 명시적 중복 비용이다.
- OK: 기존 database RPC, rate limit, anonymous auth와 private Realtime 검증도 통과했다.
- OK: `pnpm supabase:down` 뒤 `docker compose ps -a`에 TTScore 컨테이너가 남지 않았다.
- OK: `pnpm verify`에서 Biome 194개 파일, 전체 테스트 169건과 Next.js 16.2.10 프로덕션 빌드가 통과했다.
- OK: 최종 키 검색에서 `playerAMemberId`·`playerBMemberId`는 v1 호환 스키마·변환·검증 fixture에만 존재하고 최신 저장·문서 경로는 player snapshot을 사용함을 확인했다.
- OK: `git diff --check`가 공백 오류를 발견하지 않았다.

환경 조정 기록:

- 첫 시작은 Windows 예약 포트 범위 `54266–54365`에 기본 DB 포트 `54322`가 포함되어 실패했다. 커밋 대상 설정을 바꾸지 않고 Git 제외 `.env.local`의 `SUPABASE_DB_PORT`만 빈 포트 `55432`로 변경했다.
- 새 로컬 자격 증명과 기존 Docker 볼륨의 역할 비밀번호가 달라 Realtime과 migration이 각각 한 차례 실패했다. 볼륨을 삭제하지 않고 DB 내부 역할 비밀번호만 현재 로컬 환경값으로 동기화했으며, 이를 위한 임시 `roles.sql` 변경은 즉시 되돌려 최종 diff에 남기지 않았다.
- 각 실패 후 `pnpm supabase:down`을 실행했으며 최종 성공 검증 뒤에도 스택을 종료했다.

## 잔여 위험

- player snapshot 때문에 문서 크기가 증가한다. 이번 실제 한 경기 표본은 26.6%, Stage 1의 3경기 표본은 14.8% 증가했으며 참가자·대진 수에 따라 비율이 달라진다.
- v2가 저장된 방은 v1 전용 애플리케이션에서 읽을 수 없다. 롤백 대상도 v2 read를 지원해야 한다.
- 운영 데이터 일괄 migration은 수행하지 않는다. 기존 v1 문서가 앱에서 만들 수 없는 모순을 포함하면 추정 복구하지 않고 strict 검증 오류로 처리한다.
- 이번 검증은 로컬 Supabase 합성 데이터 기준이다. 실제 운영 데이터 변경이나 배포는 이 Stage 범위에 포함하지 않는다.

## 다음 단계 영향

- 구현계획서의 모든 Stage가 완료됐으므로 다음 승인은 `task-final-report` 절차 진입 승인이다.
- 최종 보고서에는 v1 dual-read/v2 single-write, 안정 UUID·semantic field 보존, 실제 CAS 재시도, 표본 크기 증가와 v1 전용 롤백 금지 조건을 요약한다.
- 최종 승인 뒤 오늘할일 완료 처리, 최종 보고서 커밋, `publish/task41` push와 `main` 대상 Open PR 게시를 수행한다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 최종 보고서 작성과 PR 게시 단계로 진행한다.
