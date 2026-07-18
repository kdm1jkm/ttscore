# Task #63 최종 보고서 — 운영 Supabase migration 체계 도입 및 배포 정합화

GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)

## 작업 요약

- 대상 이슈: #63
- 단계 수: 5개(Stage 1, 2, 3, 3.1, 4)
- 작업 목적: 로컬에만 있던 Supabase 전체 스키마 적용 방식을 검토 가능한 증분 migration과 GitHub Actions 운영 배포 체계로 전환하고, 운영 DB와 최신 앱의 RPC 불일치를 데이터 손실 없이 해소한다.

Git 이력에서 초기 room 저장, 접근 코드, atomic Broadcast의 세 경계를 복원하고 typed metadata 및 최신 RPC 전환을 네 번째 migration으로 추가했다. 신규 DB와 기존 단계별 DB의 업그레이드를 검증하고 공식 배포 절차, production workflow, GitHub environment와 project 전용 DB secret을 연결했다. 운영 DB에는 단계별 승인 후 migration을 적용했으며 기존 7개 경기방의 행 수, revision 합계와 JSONB 데이터 지문이 보존됨을 확인했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `supabase/config.toml` | Supabase CLI migration 프로젝트 설정을 추가했다. | 로컬·운영 migration 탐지 |
| `supabase/migrations/*.sql` | 초기 저장, 접근 코드, Broadcast, typed metadata/RPC의 네 순방향 migration을 추가했다. | 신규 DB 재현과 기존 DB 업그레이드 |
| `supabase/schema.sql` | 최신 migration 결과와 비교되는 Compose snapshot 계약을 유지했다. | 로컬 Supabase 초기화 |
| `docker-compose.yml` | 로컬 snapshot 적용과 검증 경계를 정리했다. | 로컬 개발 환경 |
| `.github/workflows/deploy-supabase.yml` | 활성화된 main migration을 production environment에서 직렬 배포하는 workflow를 추가했다. | 운영 DB CI 배포 |
| `package.json`, `pnpm-lock.yaml` | Supabase CLI를 고정 개발 의존성으로 추가했다. | 재현 가능한 검증·CI |
| `tests/supabase-*.test.ts` | migration 경계, snapshot 동등성, workflow 안전장치와 최신 RPC를 검증한다. | DB·CI 회귀 방지 |
| `tests/deployment-docs.test.ts`, `tests/docker-compose.test.ts` | 공식 운영 절차와 로컬 적용 경계를 검증한다. | 문서·로컬 환경 회귀 방지 |
| `docs/deployment.md` | 대상 확인, backup, baseline, dry-run, 적용, 검증과 롤백 한계를 공식화했다. | 운영자·기여자 배포 절차 |
| `README.md` | SQL Editor 수동 적용 안내를 migration 진입점으로 교체했다. | 신규·기존 호스팅 설정 |
| `.gitignore` | Supabase link 임시 상태를 Git에서 제외했다. | 자격 증명·project ref 보호 |
| `mydocs/tech/task_63_supabase_migration.md` | 과거 경계 복원과 운영 대조 기준을 기록했다. | task 기술 판단 근거 |
| `mydocs/plans/task_63*.md` | 단계, 승인 경계, CI 보정과 운영 수용 기준을 기록했다. | 하이퍼-워터폴 추적 |
| `mydocs/working/task_63_stage*.md` | 각 단계 산출물과 검증 결과를 기록했다. | 단계별 감사 이력 |
| `mydocs/report/task_63_report.md` | 전체 결과, 정량 비교, 수용 기준과 잔여 위험을 정리했다. | 최종 감사 이력 |
| `mydocs/orders/20260718.md` | Task #63을 완료로 갱신했다. | 오늘할일 보드 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 운영·배포 문서 | `docs/` | `docs/deployment.md` | OK | 유지보수자가 장기 사용하는 제품 운영 절차로 수행계획서 판단과 일치한다. |
| 호스팅 진입 안내 | 저장소 루트 | `README.md` | OK | 상세 절차를 중복하지 않고 공식 배포 문서로 연결한다. |
| migration 조사 | `mydocs/tech/` | `mydocs/tech/task_63_supabase_migration.md` | OK | task별 이력 복원과 판단 근거만 기록하고 민감값은 제외했다. |
| 계획·단계·최종 보고 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | 계획된 각 경로 | OK | 하이퍼-워터폴 문서 구조와 파일명 규칙을 따른다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 검토 가능한 migration 파일 | 0개 | 4개 |
| 운영 migration 이력 | 저장소에서 추적 불가 | local/remote 4개 일치, pending 0건 |
| 운영 스키마 적용 방식 | SQL Editor 수동 전체 적용 | GitHub Actions list → dry-run → push → list |
| 운영 DB CI gate | 없음 | `SUPABASE_MIGRATIONS_ENABLED=true` |
| 운영 RPC 계약 | 최신 앱과 불일치해 `PGRST202` 발생 | 9인자 생성·10인자 교체 RPC 일치 |
| 운영 기존 방 | 7행 | 7행 유지 |
| 운영 기존 접근 코드 | 0행 | 0행 유지 |
| 운영 기존 데이터 지문 | 적용 직전 기준 | 적용·smoke 정리 후 동일 |
| 전체 자동 테스트 | Task 시작 전 기준 | 252개 통과 |
| 변경량 | 해당 없음 | 26개 파일, 2,649줄 추가, 124줄 삭제(Stage 4 커밋 기준 main 대비) |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| migration 이력만으로 빈 DB를 최신 계약까지 재현한다. | OK — 격리 DB에서 네 migration 전체 적용과 최신 테이블·RPC·권한을 확인했다. |
| 기존 세 migration 상태에서 최신 상태로 순차 업그레이드한다. | OK — 네 번째 migration 하나만 pending으로 탐지·적용됐고 v1 legacy JSONB 해시와 revision이 보존됐다. |
| snapshot과 누적 migration 결과가 동일한 최신 SQL 계약을 가진다. | OK — schema/migration 회귀 테스트가 typed metadata, RPC, RLS와 Realtime 정책을 비교한다. |
| 반복 배포가 적용 완료 migration을 다시 실행하지 않는다. | OK — 운영 적용 후 dry-run이 remote database 최신 상태와 pending 0건을 확인했다. |
| 기존 운영 경기방 데이터가 보존된다. | OK — 방 7행, revision 합계 268과 정렬 결합 JSONB 데이터 지문이 적용 전후 동일했다. |
| 최신 앱의 생성·조회·수정 경로가 동작한다. | OK — 운영 UI에서 합성 방 생성, 참가자 추가, 새로고침 재조회가 성공하고 `PGRST202`가 재발하지 않았다. |
| RPC와 클라이언트 권한이 최소 권한을 유지한다. | OK — service role만 최신 복합 쓰기 RPC를 실행하며 anon/authenticated 권한은 없다. |
| 애플리케이션 테이블 RLS와 private Realtime 정책을 유지한다. | OK — 세 테이블 RLS, authenticated SELECT 정책 1개와 클라이언트 write 정책 0개를 운영에서 확인했다. |
| 운영 합성 데이터가 정리된다. | OK — 합성 방 1개와 cascade 접근 코드 2개를 삭제하고 기존 7행·0행·데이터 지문으로 복원했다. |
| 자격 증명과 사용자 데이터가 저장소·로그에 노출되지 않는다. | OK — project ref, token, DB URL, 비밀번호, Secret Key, 접근 코드와 JSONB 원문을 기록하지 않았다. |
| 전체 통합 검증이 통과한다. | OK — `pnpm verify`: lint, 전체 테스트 252개, Next.js production build가 통과했다. |
| PR 준비 전 작업 트리가 clean이고 diff 형식 오류가 없다. | OK — Stage 4 커밋 후 clean 상태와 `git diff --check` 통과를 확인했다. 최종 보고 커밋과 rebase 뒤 재확인한다. |

### 단계별 검증 결과

- Stage 1: [`task_63_stage1.md`](../working/task_63_stage1.md) — 과거 스키마 경계, 실제 후조건과 baseline 판단 기준을 확정했다.
- Stage 2: [`task_63_stage2.md`](../working/task_63_stage2.md) — migration 진실 원천과 대표 구버전 업그레이드 검증을 구현했다.
- Stage 3: [`task_63_stage3.md`](../working/task_63_stage3.md) — 공식 배포 절차, 전체 자동 검증과 로컬 Supabase 통합 검증을 완료했다.
- Stage 3.1: [`task_63_stage3_1.md`](../working/task_63_stage3_1.md) — production environment, project DB secret과 main 전용 migration workflow를 구성했다.
- Stage 4: [`task_63_stage4.md`](../working/task_63_stage4.md) — 운영 대조, 승인된 적용, 데이터 보존, 앱 smoke test와 CI gate 활성화를 완료했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- production migration workflow는 아직 `main`에 없으므로 GitHub-hosted runner의 실제 DB 연결은 최종 PR merge의 main push에서 처음 검증된다. merge 후 workflow 성공과 migration 4개 일치를 확인해야 한다.
- 현재 저장소 요금제에서는 production environment reviewer와 deployment branch policy를 사용할 수 없다. workflow의 main ref guard와 repository gate가 현재 승인 경계다.
- Vercel 앱 배포와 DB migration workflow가 독립적으로 시작되므로 후속 migration도 이전·신규 앱이 함께 동작하는 expand-contract 방식이어야 한다.
- 운영 smoke test의 별도 두 클라이언트 간 화면 갱신은 직접 관찰하지 않았고, atomic Broadcast 성공과 로컬 private Realtime 통합 검증으로 보완했다.

### 후속 작업 후보

- 요금제 변경 시 production environment reviewer와 main deployment branch policy 추가를 검토한다.
- 파괴적 contract migration이 필요해지면 expand 단계와 별도 cleanup task로 나눈다.
- Vercel 배포와 DB migration의 실행 순서를 강제해야 할 요구가 생기면 앱 배포 파이프라인 통합을 별도 이슈로 등록한다.

## 작업지시자 승인 요청

- 최종 보고서와 PR 검증 결과를 확인한 뒤 게시된 PR의 현재 head SHA에 대한 merge 승인을 요청한다.
