# Task #74 수행계획서 — 로컬 Supabase DB 비영속화

GitHub Issue: [#74](https://github.com/kdm1jkm/ttscore/issues/74)

## 목적

로컬 Supabase PostgreSQL 데이터 경로를 Docker named volume 대신 컨테이너 실행 중에만 유지되는 `tmpfs`로 전환한다. `pnpm supabase:down` 후 다음 기동은 항상 새 DB에서 시작하게 하여, 새로 생성한 `.env.local`과 기존 DB 역할 비밀번호가 불일치해 Auth·REST가 재시작되는 문제를 구조적으로 제거한다.

Compose 실행 시 `-p ttscore-supabase-{N}` 형식의 고유 프로젝트명을 필수로 적용해 여러 Git worktree가 각자의 컨테이너·네트워크와 포트 환경으로 동시에 로컬 Supabase를 실행할 수 있게 한다. 로컬 Supabase는 worktree별 개발·검증용 임시 환경이라는 정책을 Compose 구성, 실행 명령, 자동 테스트, 실제 병렬·재기동 검증, 사용자 안내에 일관되게 반영한다.

## 배경

현재 `docker-compose.yml`의 `db` 서비스는 `/var/lib/postgresql/data`에 `supabase-db` named volume을 연결하고 최상위 `volumes`에서 이를 선언한다. 또한 최상위 `name: ttscore-supabase`와 프로젝트 구분 없는 `pnpm supabase:up/down` 명령 때문에 여러 worktree가 동일한 Compose 프로젝트를 공유한다. Task #58은 환경값 자동 생성과 기존 파일 보호를 도입하면서 로컬 데이터를 보존하는 정책을 유지했으나, `.env.local`을 강제로 다시 생성하면 보존된 DB 역할 비밀번호가 새 환경값과 달라질 수 있다. 이 상태에서는 DB 자체가 기동하더라도 Auth와 REST가 기존 역할 비밀번호로 인증하지 못해 정상화되지 않는다.

단순히 named volume 선언만 제거하면 PostgreSQL 이미지가 데이터 경로에 anonymous volume을 만들 수 있으므로, Issue #74의 요구대로 해당 경로를 명시적 `tmpfs` mount로 바꿔 Docker volume을 생성하지 않는 구성을 사용한다. Task #58의 수행계획서와 최종 결과보고서를 선행 결정 및 현재 문제의 근거로 참고한다.

## 범위

### 포함

- DB의 `/var/lib/postgresql/data`를 명시적 `tmpfs` mount로 전환
- `supabase-db` named volume mount와 최상위 `volumes` 선언 제거
- 고정된 최상위 Compose 프로젝트명 제거와 실행별 `-p ttscore-supabase-{N}` 적용
- Compose 구조 자동 테스트에 tmpfs와 DB volume 부재 계약 추가
- `pnpm supabase:up/down` 실행 시 `-p ttscore-supabase-{N}` 형식의 프로젝트명을 필수로 받아 Compose 전역 옵션 위치에 전달하는 실행 경로
- 프로젝트 번호·이름 형식 검증과 Compose 명령 조립 자동 테스트
- worktree별 `.env.local`의 독립 포트와 고유 Compose 프로젝트명을 사용한 두 로컬 Supabase 스택의 병렬 기동·검증·종료 확인
- `down → up` 후 DB 역할, Realtime, 애플리케이션 스키마가 새로 초기화되는지 확인
- 기동 전후 Docker volume 목록과 DB mount를 확인해 named·anonymous DB volume이 생성되지 않는지 검증
- README의 데이터 보존·볼륨 초기화 안내를 로컬 DB 비영속 정책으로 수정
- 현재 남아 있는 `ttscore-supabase_supabase-db` 볼륨을 대상·점유 상태 확인 후 승인된 범위에서 1회 정리

### 제외

- 운영·staging Supabase 변경
- 애플리케이션 데이터 모델과 스키마 재설계
- 로컬 경기 데이터 백업·복구 기능
- Docker 외 별도 영속 로컬 DB 도입
- Supabase 이미지와 서비스 구성 전면 교체

### 승인된 범위 조정

- 2026-07-18 Stage 3 완료 후 작업지시자 승인에 따라 기존 `ttscore-supabase_supabase-db` 볼륨의 1회 정리를 최종 완료 범위에서 제외한다.
- 해당 볼륨은 `f824` worktree의 기존 `ttscore-supabase` 프로젝트가 실제 사용 중이어서 다른 작업 자원 보호 규칙에 따라 변경하지 않는다.
- Task #74의 완료 기준은 새 Compose 구성이 named·anonymous DB volume을 생성하지 않고, Task #74가 만든 프로젝트 자원을 모두 정리하는 것으로 확정한다.

## 설계 방향

- Compose의 장문 `tmpfs` mount 문법으로 `/var/lib/postgresql/data`를 명시해 이미지의 anonymous volume 생성을 차단하고, 실행 중 DB 쓰기는 허용하되 컨테이너 제거 시 데이터를 폐기한다.
- SQL 초기화 파일, DB healthcheck, Realtime 기동, 애플리케이션 스키마 migration의 기존 순서는 유지한다. 저장 방식만 바꾸고 Supabase 서비스 계약은 변경하지 않는다.
- `pnpm supabase:up -- -p ttscore-supabase-{N}`과 `pnpm supabase:down -- -p ttscore-supabase-{N}`을 사용자 실행 계약으로 삼는다. 얇은 Node.js 실행 래퍼가 `-p`와 프로젝트명을 검증한 뒤 `docker compose -p ... --env-file .env.local` 순서로 실행해 Compose 전역 옵션 위치를 보장한다.
- `docker-compose.yml`의 고정 `name`은 제거해 파일 자체가 공유 프로젝트명을 강제하지 않게 하고, 실행 래퍼가 검증한 `-p` 값을 프로젝트명의 유일한 진실 원천으로 사용한다.
- 프로젝트명은 저장소 기본 이름과 양의 정수 식별자를 결합한 `ttscore-supabase-{N}`만 허용한다. 같은 worktree의 `up`과 `down`은 반드시 같은 값을 사용하고, 잘못된 형식이나 누락은 Docker 실행 전에 명확히 거부한다.
- worktree마다 별도 `.env.local`을 두고 Task #58의 포트 자동 선택을 사용한다. 병렬 검증에서는 각 환경의 API·DB 포트가 서로 다른지 확인한 뒤 서로 다른 프로젝트명으로 동시에 기동한다.
- `tests/docker-compose.test.ts`에서 데이터 경로의 `tmpfs` mount, `supabase-db` 문자열과 최상위 named volume 선언의 부재를 검사해 영속 저장소가 다시 도입되는 회귀를 막는다.
- 실제 Docker 검증에서는 고유 프로젝트명을 적용한 `docker compose config`, 컨테이너 mount 정보, volume 목록을 함께 확인한다. 첫 기동에 테스트 데이터를 넣고 같은 프로젝트명으로 `pnpm supabase:down` 후 재기동하여 데이터 소멸과 역할·스키마 재초기화를 확인한다. 별도 프로젝트명과 포트를 가진 두 번째 스택도 동시에 기동해 컨테이너·네트워크·API가 서로 간섭하지 않는지 확인한다.
- 기존 `ttscore-supabase_supabase-db` 삭제는 Compose 변경과 분리된 1회 정리로 취급한다. 구현 단계 승인 후 정확한 대상 label과 다른 worktree의 스택 점유 여부를 다시 확인하고, 해당 볼륨 외 Docker 자원은 삭제하지 않는다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` | 공식 사용자·기여자 문서 | 로컬 개발 환경을 준비하는 사용자와 기여자 | 저장소 루트 `README.md` | 별도 공식 문서 루트 | 기존 로컬 Supabase 실행, 데이터 보존, 볼륨 초기화 안내가 README에 있으므로 비영속 정책과 `.env.local` 재생성 절차도 같은 진입점에서 교체하는 것이 적절하다. 별도 문서 루트를 만들 만큼 범위가 크지 않다. |

## 예상 변경 파일

신규:

- `scripts/local-supabase.mjs`
- `tests/local-supabase.test.ts`

수정:

- `docker-compose.yml`
- `package.json`
- `tests/docker-compose.test.ts`
- `README.md`

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_74.md`
- `mydocs/plans/task_74_impl.md`
- `mydocs/working/task_74_stage1.md`
- `mydocs/working/task_74_stage2.md`
- `mydocs/working/task_74_stage3.md`
- `mydocs/report/task_74_report.md`

## 잠정 단계

- **Stage 1 — Compose 비영속 저장소와 고유 프로젝트 실행 계약**
  - DB 데이터 경로를 `tmpfs`로 바꾸고 named volume 선언을 제거
  - `-p ttscore-supabase-{N}`을 필수 검증·전달하는 실행 래퍼와 package 명령 추가
  - 자동 테스트로 tmpfs, DB volume 부재, 프로젝트명 형식과 Compose 명령 조립 검증
- **Stage 2 — 실제 병렬 실행·초기화·재기동 검증**
  - 서로 다른 프로젝트명과 포트 환경으로 두 Supabase 스택의 동시 기동·계약 검증
  - 새 스택 기동 후 역할·Realtime·애플리케이션 스키마 초기화 확인
  - 테스트 데이터 생성 뒤 `down → up`으로 데이터 폐기 확인
  - 기동 전후 volume·mount 검사와 기존 named volume의 승인된 1회 정리
- **Stage 3 — 사용자 안내와 통합 검증**
  - README의 데이터 보존·수동 볼륨 초기화 안내를 비영속 로컬 DB 정책으로 교체
  - Supabase 계약 검증과 전체 lint·test를 실행하고 최종 정합성 확인

## 검증 계획

### 단계별 검증

- Stage 1
  - `docker compose -p ttscore-supabase-74 --env-file .env.local config`
  - `node --test tests/docker-compose.test.ts tests/local-supabase.test.ts`
  - 렌더링된 Compose에 named DB volume이 없고 `/var/lib/postgresql/data`가 `tmpfs`인지 확인
  - 누락·잘못된 프로젝트명 거부와 `-p` 전역 옵션 위치 확인
- Stage 2
  - 두 worktree용 독립 환경에서 서로 다른 API·DB 포트 선택 확인
  - `pnpm supabase:up -- -p ttscore-supabase-74`
  - 두 번째 고유 프로젝트명을 사용한 병렬 `pnpm supabase:up`과 두 API의 독립 응답 확인
  - 각 환경에서 `pnpm supabase:verify`
  - 두 프로젝트의 컨테이너·네트워크 분리와 DB 데이터 경로의 tmpfs mount·volume mount 부재 확인
  - Docker volume 목록의 기동 전후 비교
  - 테스트 데이터 생성 후 동일한 `-p` 값으로 `pnpm supabase:down`, 재기동, 이전 데이터 부재 확인
  - 재기동 후 역할·Realtime·애플리케이션 스키마가 정상 초기화되는지 확인
  - 검증 종료 시 각 프로젝트를 해당 `-p` 값으로 `pnpm supabase:down`
- Stage 3
  - README의 비영속 정책, `.env.local` 재생성, 종료·재기동 설명 검토
  - `pnpm lint`
  - `pnpm test`
  - `pnpm supabase:up -- -p ttscore-supabase-74`
  - `pnpm supabase:verify`
  - `pnpm supabase:down -- -p ttscore-supabase-74`

### 통합 검증

- `docker compose -p ttscore-supabase-{N} config`에 named DB volume이 없고 DB 데이터 경로가 `tmpfs`로 렌더링된다.
- `pnpm supabase:up/down`은 `-p ttscore-supabase-{N}`을 필수로 사용하며 누락되거나 잘못된 프로젝트명을 Docker 실행 전에 거부한다.
- 서로 다른 `{N}`과 포트를 사용하는 두 worktree의 Supabase 스택이 동시에 기동되고 각자 검증·종료되며 컨테이너와 네트워크가 충돌하지 않는다.
- `pnpm supabase:up` 전후로 `ttscore-supabase` named DB volume이나 anonymous DB volume이 생성되지 않는다.
- `down → up` 이후 이전 테스트 데이터는 없고 DB 역할, Realtime, 애플리케이션 스키마는 새 환경값으로 정상 초기화된다.
- `.env.local`을 다시 생성한 뒤에도 과거 DB 비밀번호 때문에 Auth·REST가 실패하지 않는다.
- `pnpm lint`, `pnpm test`, `pnpm supabase:verify`가 통과한다.
- 검증 후 로컬 Supabase 컨테이너를 실행 상태로 남기지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **tmpfs 메모리 사용량**: DB 데이터가 메모리 기반 저장소를 사용하므로 실행 중 데이터 크기가 호스트 자원에 영향을 줄 수 있다. 로컬 개발·검증용 최소 스택이라는 범위를 유지하고 실제 기동으로 정상 동작을 확인한다.
- **초기화 순서 회귀**: 매 기동마다 빈 DB가 되므로 역할, JWT, Realtime, 애플리케이션 스키마 초기화의 누락이 즉시 드러날 수 있다. `pnpm supabase:verify`와 재기동 시나리오로 전체 초기화 경로를 검증한다.
- **Docker 자원 오인 삭제**: 기존 named volume 정리 시 다른 작업의 데이터를 삭제할 수 있다. 정확한 이름·label과 컨테이너 점유 여부를 확인하고 `ttscore-supabase_supabase-db` 한 개만 승인된 1회 대상으로 제한한다.
- **기존 공유 프로젝트와의 충돌**: 변경 전 고정 프로젝트명으로 실행 중인 스택은 새 고유 프로젝트와 별개로 남을 수 있다. 기존 named volume 1회 정리 전에 레거시 `ttscore-supabase` 프로젝트의 점유 상태를 확인하되, 고유 `{N}`으로 실행 중인 다른 worktree 프로젝트는 중단하거나 삭제하지 않는다.
- **프로젝트명 불일치로 인한 잔류 자원**: `up`과 `down`에서 다른 `{N}`을 사용하면 기존 프로젝트가 종료되지 않는다. 명령 예시에서 같은 값을 한 쌍으로 고정하고, 통합 검증에서 각 프로젝트의 종료 상태를 확인한다.
- **병렬 포트 충돌**: 프로젝트명만 달라도 호스트 포트가 같으면 두 번째 스택은 기동할 수 없다. worktree별 `.env.local`을 별도로 생성하고 두 환경의 API·DB 포트가 모두 다른지 기동 전에 검증한다.
- **환경 의존 검증**: Docker Desktop 상태와 이미지 가용성에 영향을 받는다. 구조 자동 테스트와 실제 스택 검증 결과를 분리해 기록한다.

## 승인 요청 사항

- PostgreSQL 데이터 경로를 명시적 `tmpfs` mount로 전환하고 named volume 선언을 제거하는 설계
- `pnpm supabase:up/down -- -p ttscore-supabase-{N}` 형식의 필수 실행 계약과 Node.js 표준 라이브러리 기반 실행 래퍼
- Compose 구조·실행 계약 테스트, 실제 두 프로젝트 병렬 실행 및 `down → up` 데이터 소멸·초기화 검증, README 갱신으로 나눈 3개 Stage
- 기존 `ttscore-supabase_supabase-db`를 정확한 대상과 다른 작업 점유 여부 확인 후 1회 정리하는 안전 경계
- 예상 변경 파일, 문서 위치 판단, 포함·제외 범위와 통합 검증 계획

승인되면 `task_74_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
