# Task #93 수행계획서 — README를 사용자 중심 안내와 간단한 실행 가이드로 재구성

GitHub Issue: [#93](https://github.com/kdm1jkm/ttscore/issues/93)

## 목적

README를 처음 방문한 사용자가 TTScore의 목적과 사용 흐름을 먼저 이해하고, 필요한 실행 경로를 빠르게 선택할 수 있는 진입점으로 재구성한다. 문서의 초반은 제품과 사용자 관점의 설명으로 구성하고, 실행 안내는 `dev`, 로컬 최종 확인, 실제 Supabase 운영 환경의 세 가지 경로로 단순화한다.

README에서 빠지는 아키텍처·데이터·Realtime·Supabase 운영 세부사항은 기존 공식 문서의 책임에 맞춰 연결하거나 보완한다. README와 공식 문서 사이의 중복을 줄이되 기존 실행 명령, 환경변수 계약, schema와 migration 계약은 변경하지 않는다.

## 배경

현재 `README.md`는 사용자용 제품 소개와 사용 흐름뿐 아니라 로컬 Supabase 초기화, worktree별 포트, 환경변수 보호, 운영 Supabase 설정, migration 정책, 데이터 저장·Realtime 구조, 검증 명령을 함께 설명한다. 이 구성은 세부 정보는 풍부하지만 처음 읽는 사용자에게는 기술 운영 문서처럼 보이고, 실제 실행 방법을 찾기 어렵게 만든다.

저장소에는 이미 아키텍처의 진실 원천인 `docs/architecture.md`와 배포·Supabase migration의 진실 원천인 `docs/deployment.md`가 있다. 또한 Task #82와 Task #86에서 타스크별 서버 포트와 로컬 최종 확인 명령이 정리되었으므로, 이번 task는 그 실행 계약을 바꾸지 않고 README의 정보 구조와 문서 연결만 개선한다.

## 범위

### 포함

- `README.md`를 다음 흐름으로 재구성한다.
  - TTScore가 무엇인지와 사용자가 어떤 흐름으로 이용하는지
  - 간단한 실행 방법
    1. 개발 실행
    2. 로컬 최종 확인
    3. 실제 Supabase를 사용하는 운영 실행
  - 기술 스택
  - 상세 문서 링크와 필요한 최소 참고사항
- 현재 `README.md`의 세 실행 경로를 실제 `package.json` 스크립트와 기존 문서에 맞춰 간결하게 표현한다.
- 데이터 저장, Realtime, 디렉터리 책임과 의존 경계 등 아키텍처 세부사항을 `docs/architecture.md`로 연결하고, 누락된 공식 설명이 있을 때만 최소 보완한다.
- 로컬 Supabase, 운영 환경변수, migration, 배포 순서 등 운영 세부사항을 `docs/deployment.md`로 연결하고, README에서 제거되는 내용 중 필요한 부분만 최소 보완한다.
- README와 공식 문서의 중복을 정리하고 문서 링크와 명령 예시를 상호 대조한다.

### 제외

- 애플리케이션 기능, UI, 데이터 모델, API, schema 또는 migration 변경
- `pnpm dev`, `pnpm local:final`, `pnpm build`, `pnpm start`, Supabase 실행 명령의 동작 변경
- 환경변수 생성·보호 정책, 포트 자동 선택, Docker Compose, Realtime 권한 정책 변경
- 새로운 공식 문서 루트 생성
- 기존 `docs/architecture.md`와 `docs/deployment.md`의 목적을 벗어난 전면 개편
- Hyper-Waterfall 운영 매뉴얼, Skill, 이전 타스크 보고서의 일괄 수정

## 설계 방향

- README는 제품을 처음 접하는 사용자와 저장소 실행을 시작하는 기여자를 위한 짧은 진입점으로 유지한다.
- 사용자 설명과 사용 흐름을 문서 초반에 두고, 실행 방법은 `dev`·`local final`·실제 Supabase 운영의 세 경로로 구분한다.
- `dev` 경로는 실제 `package.json` 스크립트와 로컬 Supabase 전제조건을 확인해 최소 명령만 남긴다. 로컬 인프라의 상세 초기화·포트·데이터 폐기 정책은 `docs/deployment.md`로 안내한다.
- `local final` 경로는 Task #86에서 정의한 `pnpm local:final -- {task번호}` 계약을 유지하고, 자동 추론·포트·종료 정리의 상세 설명은 필요한 만큼만 남긴다.
- 실제 Supabase 운영 경로는 운영 환경변수 설정과 `pnpm build`·`pnpm start` 또는 배포 플랫폼 실행의 최소 진입점만 README에 두고, migration·권한·백업·배포 순서는 `docs/deployment.md`를 참조하게 한다.
- 데이터 저장, JSONB 문서, Realtime 일관성, 디렉터리 책임과 의존 방향은 `docs/architecture.md`를 공식 기준으로 삼는다. README에 남길 때는 개념 요약과 링크만 유지한다.
- 기존 문서에 이미 있는 내용을 README에서 단순히 복제하지 않는다. 먼저 내용별 진실 원천을 매핑하고, 공식 문서에 없는 필수 설명만 해당 문서에 추가한다.
- 문서 수정만 수행하며 코드와 실행 계약은 보존한다. 문서의 실행 예시는 현재 `package.json`, 스크립트, 공식 문서와 대조한다.

## 문서 위치 판단

이번 task는 사용자·기여자용 공식 문서와 아키텍처·배포 문서를 함께 정리한다. 저장소가 이미 선택한 공식 문서 루트가 `README.md`와 `docs/`이므로 새 문서 루트를 만들지 않는다. Hyper-Waterfall 작업의 승인·단계·검증 기록은 제품 문서가 아니므로 `mydocs/`에 남긴다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` | 공식 사용자·기여자 진입 문서 | 신규 사용자/개발자/기여자 | `README.md` | `docs/` | 저장소 첫 진입점이며 제품 소개와 최소 실행 방법을 가장 빨리 찾아야 한다. |
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자/유지보수자 | `docs/architecture.md` | `mydocs/tech/` | 디렉터리 책임, 의존 방향, JSONB와 Realtime 구조가 구현 기준으로 이미 관리되고 있다. |
| `docs/deployment.md` | 공식 배포·Supabase 운영 문서 | 배포 담당자/유지보수자 | `docs/deployment.md` | `mydocs/manual/` | 로컬·운영 Supabase, migration, 배포 순서와 복구 기준을 외부 작업자가 참조할 공식 위치다. |
| `mydocs/plans/task_93.md` 및 후속 보고서 | Hyper-Waterfall 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/` | `docs/` | 승인, 단계 결과와 검증 근거를 남기는 내부 작업 문서이므로 제품 공식 문서와 분리한다. |

## 예상 변경 파일

신규:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_93.md`

수정:

- `README.md`
- `docs/architecture.md` (README에서 이동되는 아키텍처·데이터·Realtime 설명 중 공식 문서에 없는 내용이 확인될 때)
- `docs/deployment.md` (README에서 이동되는 로컬·운영 실행 설명 중 공식 문서에 없는 내용이 확인될 때)

이번 task 산출물:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_93.md`
- `mydocs/plans/task_93_impl.md`
- `mydocs/working/task_93_stage{N}.md`
- `mydocs/report/task_93_report.md`

## 잠정 단계

- **Stage 1 — README와 공식 문서의 책임 매핑**
  - 현재 README의 섹션·명령·세부사항을 `docs/architecture.md`, `docs/deployment.md`의 진실 원천과 대조한다.
  - 사용자 설명, 세 실행 경로, 기술 스택, 상세 문서 링크의 목표 정보 구조와 이동 대상 목록을 확정한다.
  - 기존 실행 계약과 누락된 공식 설명을 구분해 이후 문서 수정 범위를 고정한다.
- **Stage 2 — 사용자 중심 README 재구성**
  - 제품 소개와 사용 흐름을 문서 앞부분으로 옮긴다.
  - `dev`, `local final`, 실제 Supabase 운영의 간단한 실행 방법을 실제 스크립트와 환경 전제에 맞춰 배치한다.
  - 실행 안내 뒤에 기술 스택을 배치하고, 상세 내용은 공식 문서 링크로 연결한다.
- **Stage 3 — 공식 문서 정리와 통합 검증**
  - Stage 1에서 확인한 누락 사항만 `docs/architecture.md`와 `docs/deployment.md`에 반영한다.
  - README와 공식 문서의 중복·오래된 설명·깨진 링크·명령 불일치를 정리한다.
  - 문서 검증과 저장소 회귀 검증을 수행하고, README의 세 실행 경로와 기술 스택 배치가 수용 기준을 충족하는지 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n '^#{1,3} |pnpm |SUPABASE|Realtime|JSONB|포트|migration' README.md docs/architecture.md docs/deployment.md package.json`
  - README의 각 세부사항에 대해 유지·이동·링크 대상 문서를 수동으로 매핑한다.
  - `package.json`의 `dev`, `build`, `start`, `local:final`, `env:local`, `supabase:*` 스크립트와 계획한 실행 안내를 대조한다.
- Stage 2
  - README의 최종 섹션 순서와 사용자 관점 표현을 수동 확인한다.
  - 세 실행 경로의 명령, 전제조건, 상세 문서 링크를 수동 확인한다.
  - `git diff --check`
- Stage 3
  - `rg -n 'pnpm (dev|build|start|local:final|env:local|supabase:)|SUPABASE_|Realtime|JSONB|migration|포트' README.md docs/architecture.md docs/deployment.md`
  - README 및 공식 문서의 상대 링크 대상 존재 여부 확인
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `git diff --check`
  - `git status --short`

타스크의 Next.js 서버를 실제로 기동해 확인할 필요가 생기면 Issue #93 기준 포트 `10000 + 93 = 10093`을 사용하고, `pnpm dev -p 10093` 또는 `pnpm start -p 10093`을 실행한다. 실행 기록에는 사용한 포트와 서버 종료 결과를 남기며, 포트 충돌 시 다른 포트로 임의 전환하지 않는다.

### 통합 검증

- README 초반만 읽어도 TTScore의 목적과 사용자 흐름을 이해할 수 있다.
- 실행 방법이 `dev`, `local final`, 실제 Supabase 운영의 세 경로로 구분된다.
- 기술 스택이 실행 안내 뒤에 배치된다.
- 아키텍처·데이터·Realtime 세부사항은 `docs/architecture.md`에서, 로컬·운영 Supabase와 migration 세부사항은 `docs/deployment.md`에서 찾을 수 있다.
- README와 공식 문서의 실행 명령·환경변수 설명이 현재 저장소 계약과 일치한다.
- 문서 링크가 유효하고 README에 불필요한 기술 세부사항이 중복되지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이고 `git diff --check`가 경고 없이 통과한다.

## 리스크

- **세부사항 유실**: README에서 내용을 먼저 삭제하면 공식 문서에도 없는 설명이 사라질 수 있다. Stage 1에서 README의 문단·명령별 유지·이동·링크 매핑을 먼저 확정하고, Stage 3에서 다시 대조한다.
- **실행 방법의 과도한 단순화**: 로컬 Supabase나 운영 환경변수의 필수 전제조건이 빠질 수 있다. 세 실행 경로별 최소 전제조건은 README에 남기고 나머지는 `docs/deployment.md`로 명시적으로 연결한다.
- **문서 간 불일치**: README와 공식 문서의 명령·환경변수·포트 설명이 달라질 수 있다. `package.json`, 관련 스크립트와 두 공식 문서를 함께 검색하고 수동 확인한다.
- **공식 문서 범위 확대**: 이동 과정에서 `docs/architecture.md`나 `docs/deployment.md`를 전면 개편할 위험이 있다. 기존 문서에 없는 필수 내용만 최소 보완하고, 구조 변경은 이번 task 범위에서 제외한다.

## 승인 요청 사항

- README의 최종 정보 구조를 사용자 설명 → 세 가지 간단한 실행 방법 → 기술 스택 → 상세 문서 링크 순서로 두는 방향
- 아키텍처·데이터·Realtime 세부사항은 `docs/architecture.md`, 로컬·운영 Supabase·migration 세부사항은 `docs/deployment.md`를 공식 문서 위치로 사용하는 판단
- 기존 실행 명령, 환경변수, 포트, schema, migration 계약을 변경하지 않고 문서만 재구성하는 범위
- Stage 1에서 내용별 책임 매핑을 먼저 확정하고, 이후 README 및 필요한 공식 문서만 수정하는 단계 진행

승인되면 `task_93_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
