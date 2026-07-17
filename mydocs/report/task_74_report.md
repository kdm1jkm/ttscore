# Task #74 최종 결과보고서 — 로컬 Supabase DB 비영속화와 worktree 병렬 실행

GitHub Issue: [#74](https://github.com/kdm1jkm/ttscore/issues/74)

## 작업 요약

- 대상 이슈: #74
- 단계 수: 3
- 작업 목적: 로컬 Supabase DB를 tmpfs 기반 비영속 저장소로 전환하고 고유 Compose 프로젝트명을 통해 여러 worktree가 병렬 실행되게 한다.

PostgreSQL 데이터 경로를 named volume에서 tmpfs로 바꿔 `down` 시 로컬 DB가 폐기되고 다음 기동마다 역할·Realtime·애플리케이션 스키마가 새 환경값으로 초기화되게 했다. `pnpm supabase:up/down -- -p ttscore-supabase-{N}` 실행 계약을 추가해 각 worktree가 독립 container·network를 사용하도록 했다.

두 고유 프로젝트를 서로 다른 API·DB 포트로 동시에 기동해 양쪽 전체 Supabase 계약을 검증했고, 첫 프로젝트의 `down → up` 데이터 폐기와 `.env.local` 재생성 후 새 비밀번호 초기화도 확인했다. Stage 3 이후 작업지시자 승인에 따라 다른 worktree가 사용하던 기존 `ttscore-supabase_supabase-db`의 1회 삭제는 최종 범위에서 제외했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `docker-compose.yml` | 고정 프로젝트명·named volume 제거, DB 데이터 경로 tmpfs 전환 | 로컬 Supabase container·network·DB lifecycle |
| `scripts/local-supabase.mjs` | `-p ttscore-supabase-{N}` 검증과 Compose 명령 실행 래퍼 추가 | `pnpm supabase:up/down` 사용자 실행 계약 |
| `package.json` | Supabase up/down 명령을 실행 래퍼에 연결 | 로컬 개발 명령 |
| `tests/docker-compose.test.ts` | 고정 name·DB volume 부재와 tmpfs 계약 검증 | Compose 구조 회귀 방지 |
| `tests/local-supabase.test.ts` | 프로젝트명 검증, 명령 순서, 종료 코드 전달 테스트 4개 | 실행 래퍼 회귀 방지 |
| `README.md` | worktree별 프로젝트명·환경·포트와 비영속 DB 정책 안내 | 로컬 개발 사용자·기여자 |
| `mydocs/plans/task_74.md` | 목적·범위·설계·검증 및 승인된 제외 범위 기록 | Task 수행 기준 |
| `mydocs/plans/task_74_impl.md` | 3개 Stage 산출물·검증·커밋 경계와 범위 조정 기록 | Task 구현 기준 |
| `mydocs/working/task_74_stage1.md` | 비영속 mount와 실행 계약 구현 결과 | Stage 1 근거 |
| `mydocs/working/task_74_stage2.md` | 병렬 기동·데이터 폐기·새 환경값 검증 결과 | Stage 2 근거 |
| `mydocs/working/task_74_stage3.md` | README와 전체 회귀 검증 결과 | Stage 3 근거 |
| `mydocs/orders/20260718.md` | Task #74 완료 상태와 시각 기록 | 오늘할일 보드 |

Git 제외 로컬 산출물로 `.env.local`, 두 번째 프로젝트용 임시 환경파일, Task #74 Compose container·network를 사용했다. 임시 환경파일과 Task #74 Docker 자원은 검증 후 제거했다.

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 로컬 DB 비영속·worktree 병렬 실행 안내 | 저장소 루트 `README.md` | `README.md` | OK | 기존 로컬 실행 진입점의 보존·공유 volume 안내만 실제 실행 계약으로 교체 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_74.md`, `task_74_impl.md` | OK | 내부 task 계획 문서 규칙 준수 |
| 단계 완료보고서 | `mydocs/working/` | `mydocs/working/task_74_stage{1,2,3}.md` | OK | 각 Stage 산출물·검증과 같은 단계 커밋에 포함 |
| 최종 결과보고서 | `mydocs/report/` | `mydocs/report/task_74_report.md` | OK | 장기 보관용 수용 기준과 검증 결과 정리 |

별도 공식 문서 루트는 만들지 않았다. 변경 내용은 기존 README의 로컬 개발 절차에 해당하고 제품 API·아키텍처 계약을 변경하지 않는다.

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| DB 데이터 mount | `supabase-db` named volume | `/var/lib/postgresql/data` tmpfs |
| DB lifecycle | `down` 후 데이터 보존 | `down` 후 데이터 폐기, 다음 `up`에서 전체 초기화 |
| Compose 프로젝트명 | 고정 `ttscore-supabase` | 실행별 필수 `ttscore-supabase-{N}` |
| 병렬 검증 프로젝트 | 1개 공유 프로젝트 | 2개 고유 프로젝트 동시 healthy·계약 통과 |
| Task 추가 자동 테스트 | 없음 | 5개(tmpfs 구조 1개, 실행 래퍼 4개) |
| 전체 자동 테스트 | 216개 | 221개 전부 통과 |
| 새 외부 의존성 | 없음 | 없음 |
| Task 전체 diff | 해당 없음 | 12개 파일, 781줄 추가·21줄 삭제(최종 보고서 작성 전 기준) |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| Compose 설정에 named DB volume이 없다. | OK — 고정 `name`, `supabase-db`, 최상위 `volumes`를 제거했고 config 렌더링과 자동 테스트가 통과했다. |
| DB 데이터 경로가 tmpfs이고 anonymous volume을 만들지 않는다. | OK — 두 runtime DB container의 `/var/lib/postgresql/data` mount type이 `tmpfs`였고 기동 전후 Docker volume 목록이 같았다. |
| `down → up` 뒤 이전 데이터가 폐기된다. | OK — probe 테이블의 재기동 전 행 수는 `1`, 재기동 후 `to_regclass(...) is null`은 `true`였다. |
| 매 기동 시 역할·Realtime·애플리케이션 스키마가 초기화된다. | OK — 재기동 전후 `pnpm supabase:verify`의 JSONB, CAS, Auth, REST, private Realtime 계약이 통과했다. |
| 새 `.env.local`이 과거 DB 비밀번호와 충돌하지 않는다. | OK — 프로젝트 종료 후 비밀번호·포트를 재생성하고 동일 프로젝트명을 기동해 모든 서비스 healthy와 전체 계약 통과를 확인했다. |
| 여러 worktree가 고유 프로젝트명으로 병렬 실행된다. | OK — `ttscore-supabase-74`와 `ttscore-supabase-7402`를 별도 포트로 동시에 기동해 container·network label과 API를 독립 검증했다. |
| 잘못된 프로젝트명을 Docker 실행 전에 거부한다. | OK — 누락, 잘못된 접두사·번호·추가 인수 테스트와 실제 CLI 오류 경로가 통과했다. |
| README가 비영속·병렬 실행 정책을 안내한다. | OK — 같은 `up/down` 프로젝트명, worktree별 `.env.local`, 독립 포트, tmpfs 데이터 폐기와 환경 재생성 절차를 반영했다. |
| 자동 검증이 통과한다. | OK — `pnpm lint` 204개 파일, `pnpm test` 221개 테스트, Compose config, `git diff --check`가 통과했다. |
| 검증 후 Task #74 서비스를 실행 상태로 남기지 않는다. | OK — 최종 `down` 후 Task #74 container·network가 없고 `docker compose ls`에 Task #74 프로젝트가 없다. |
| 기존 `ttscore-supabase_supabase-db` 1회 삭제 | 제외 — Stage 3 이후 작업지시자가 다른 worktree 자원 보호를 위해 최종 범위에서 제외하고 진행하도록 승인했다. |

### 단계별 검증 결과

- Stage 1: [`task_74_stage1.md`](../working/task_74_stage1.md) — tmpfs 구조, `-p` 형식·명령 순서, 오류 차단 자동 테스트 8개와 lint 통과.
- Stage 2: [`task_74_stage2.md`](../working/task_74_stage2.md) — 두 프로젝트 병렬 healthy·전체 계약, runtime tmpfs, volume 부재, 데이터 폐기, 새 환경값 초기화 통과.
- Stage 3: [`task_74_stage3.md`](../working/task_74_stage3.md) — README 정책 교체, lint 204개 파일, 전체 테스트 221개, 최종 Supabase 기동·계약·종료 통과.

최종 보고 직전에도 `pnpm lint`, `pnpm test`, Compose config, `pnpm supabase:up -- -p ttscore-supabase-74`, `pnpm supabase:verify`, 동일 프로젝트명의 `down`, `git diff --check`를 다시 실행해 같은 결과를 확인했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 고유 프로젝트명을 사용해도 worktree별 `.env.local`의 호스트 API·DB 포트가 같으면 병렬 기동이 충돌한다. 각 worktree에서 환경을 별도로 생성하고 선택 포트를 확인해야 한다.
- `up`과 `down`에서 서로 다른 유효 `{N}`을 사용하면 기존 프로젝트가 남을 수 있다. README의 같은 프로젝트명 사용 규칙을 따라야 한다.
- 기존 `ttscore-supabase_supabase-db` volume은 작업지시자 승인으로 삭제 범위에서 제외돼 호스트에 남아 있다. 새 Compose 구성은 이를 참조하거나 새 DB volume을 생성하지 않는다.

### 후속 작업 후보

- 없음. 기존 레거시 Docker volume의 수동 정리가 필요해지면 해당 자원의 소유 작업과 별도로 조율한다.

## 작업지시자 승인 요청

- 승인된 제외 범위를 포함한 최종 보고서와 수용 기준 검증 결과를 기준으로 최신 `origin/main` rebase, 재검증, `publish/task74` push와 Open PR 게시를 진행한다.
- PR 생성 후 현재 head SHA와 검증 결과를 기준으로 별도의 merge 승인을 요청한다.
