# Task #58 수행계획서 — 로컬 Supabase 포트 자동 선택 및 초기화 안정화

GitHub Issue: [#58](https://github.com/kdm1jkm/ttscore/issues/58)

## 목적

`pnpm env:local`이 로컬 Supabase API·DB 포트를 실행 환경에 맞게 자동 선택하고, 선택 결과를 `.env.local`의 포트 및 URL 설정에 일관되게 기록하도록 개선한다. Windows TCP 예약 범위와 이미 사용 중인 포트를 피하여 생성 직후 `pnpm supabase:up`을 별도 수동 편집 없이 실행할 수 있게 한다.

현재 로컬 환경에서 비밀번호가 새 `.env.local`과 불일치하는 기존 Supabase DB 볼륨은 명시적으로 한 번 초기화하고, 이후 환경 생성 명령의 재실행이 예상치 못한 데이터 삭제를 일으키지 않도록 책임 경계를 고정한다.

## 배경

기본 DB 포트 `54322`가 Windows 예약 포트 범위에 포함된 환경에서는 Docker의 호스트 포트 바인딩이 실패한다. 또한 Task #50 검증 과정에서 기존 `ttscore-supabase` DB 볼륨의 비밀번호와 새 `.env.local`의 비밀번호가 달라 Auth·REST 컨테이너가 반복 재시작하는 문제가 확인됐다.

현재 `scripts/create-local-env.mjs`는 `.env.example`의 비밀값만 새로 생성하고 `SUPABASE_API_PORT`, `SUPABASE_DB_PORT`, `NEXT_PUBLIC_SUPABASE_URL`은 고정 기본값을 그대로 사용한다. Task #42 기술 조사(`mydocs/tech/task_42_realtime.md`)에서는 예약 포트를 피해 별도 포트를 수동 지정해 검증했으므로, 이번 task에서 이 우회 절차를 재현 가능한 자동 로직으로 전환한다.

## 범위

### 포함

- 로컬 API·DB 포트 후보 탐색 및 사용 가능 여부 판정 로직
- Windows TCP 예약 포트 범위와 실제 사용 중인 포트 회피
- 선택한 API·DB 포트 및 API URL의 `.env.local` 기록
- 포트 선택과 환경파일 생성 연동에 대한 자동 테스트
- README의 로컬 실행 및 선택 포트 확인 안내 갱신
- 비밀번호가 불일치하는 현재 `ttscore-supabase` 컨테이너와 로컬 DB 볼륨의 명시적 1회 초기화 및 새 환경 검증

### 제외

- 운영 Supabase 및 배포 환경 설정 변경
- 애플리케이션 데이터 모델이나 Supabase 스키마 변경
- 사용자 경기 데이터 마이그레이션
- `pnpm env:local` 실행 중 Docker 볼륨을 자동 삭제하는 동작
- 일반 목적의 포트 관리 패키지 도입 또는 로컬 Supabase 외 서비스의 포트 자동화

## 설계 방향

- Node.js 표준 라이브러리만 사용해 API와 DB의 기본 포트부터 순차적으로 사용 가능한 후보를 선택한다. 외부 의존성은 추가하지 않는다.
- Windows에서는 운영체제가 보고하는 TCP 예약 범위를 해석하고, 모든 운영체제에서 실제 바인딩 가능 여부를 확인해 이미 사용 중이거나 사용할 수 없는 포트를 제외한다. 운영체제별 예약 범위 조회가 불가능한 경우에도 바인딩 검사를 안전한 공통 판정으로 사용한다.
- 포트 판정과 환경파일 입출력을 분리해 예약 범위, 점유 포트, 후보 소진, API·DB 독립 선택을 실제 머신 상태에 의존하지 않고 테스트할 수 있게 한다.
- 선택된 API 포트는 `SUPABASE_API_PORT`와 `NEXT_PUBLIC_SUPABASE_URL`에 동일하게 반영하고, DB 포트는 `SUPABASE_DB_PORT`에 반영한다. 비밀값 생성과 기존의 기본 비덮어쓰기 정책은 유지한다.
- 포트 확인과 Docker 기동 사이의 경쟁 가능성은 완전히 제거할 수 없으므로, 실패 시 재생성·재시도 방법과 실제 선택 포트를 사용자 안내에 명시한다.
- 데이터 삭제는 환경 생성 명령과 분리한다. 현재 비밀번호 불일치 볼륨만 구현 단계의 명시적 초기화 절차로 삭제하며, 재실행 가능한 일반 명령에는 자동 볼륨 삭제를 넣지 않는다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` | 공식 사용자·기여자 문서 | 로컬 개발 환경을 준비하는 사용자와 기여자 | 저장소 루트 `README.md` | `docs/architecture.md` | 기존 로컬 실행 명령과 고정 포트 안내가 README에 있어 자동 선택 동작과 확인·재시도 방법도 같은 진입점에서 제공하는 것이 적절하다. 아키텍처 문서는 구현 구조 설명이 중심이므로 이번 사용자 실행 안내의 주 위치로 선택하지 않는다. |

## 예상 변경 파일

신규:

- `scripts/local-port-selection.mjs`
- `tests/local-port-selection.test.ts`
- `tests/create-local-env.test.ts`

수정:

- `scripts/create-local-env.mjs`
- `README.md`

이번 task 산출물:

- `mydocs/orders/20260717.md`
- `mydocs/plans/task_58.md`
- `mydocs/plans/task_58_impl.md`
- `mydocs/working/task_58_stage1.md`
- `mydocs/working/task_58_stage2.md`
- `mydocs/working/task_58_stage3.md`
- `mydocs/report/task_58_report.md`

## 잠정 단계

- **Stage 1 — 포트 선택 규칙과 자동 테스트**
  - 운영체제 예약 범위와 실제 점유 상태를 반영하는 독립 포트 선택 로직 및 단위 테스트
  - 기본 포트 사용, 예약·점유 회피, 후보 탐색 실패, API·DB 독립 선택 검증
- **Stage 2 — 환경파일 생성 연동**
  - `pnpm env:local`에서 선택 포트와 API URL을 `.env.local`에 기록
  - 비밀값 생성, 기본 비덮어쓰기, 강제 덮어쓰기 동작의 회귀 검증
- **Stage 3 — 로컬 초기화·통합 검증과 사용자 안내**
  - 현재 비밀번호 불일치 Supabase 컨테이너·DB 볼륨의 명시적 1회 초기화
  - 새 환경에서 Supabase 기동·검증 및 명령 재실행 안전성 확인
  - README 로컬 실행 안내와 전체 자동 검증 갱신

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --test tests/local-port-selection.test.ts`
  - 예약 범위와 점유 포트를 주입한 결정적 단위 테스트
- Stage 2
  - `node --test tests/create-local-env.test.ts tests/env-example.test.ts`
  - 임시 작업 디렉터리에서 생성 결과의 포트·URL 일치 및 기존 파일 보호 확인
- Stage 3
  - `pnpm env:local`
  - 선택 포트가 Windows 예약 범위 및 현재 점유 포트와 겹치지 않는지 확인
  - `pnpm supabase:up`
  - `pnpm supabase:verify`
  - 재실행 시 기존 `.env.local` 보호와 Docker 볼륨 비자동삭제 확인
  - 검증 후 `pnpm supabase:down`으로 로컬 개발 서버·컨테이너 종료

### 통합 검증

- `pnpm lint`
- `pnpm test`
- `pnpm supabase:up`과 `pnpm supabase:verify`가 새 환경에서 통과한다.
- 자동 선택된 API·DB 포트가 예약 범위 및 사용 중인 포트와 겹치지 않고 `.env.local`의 URL·포트 설정이 일치한다.
- 재실행 시 예상치 못한 로컬 데이터 삭제가 발생하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **포트 확인과 실제 기동 사이 경쟁**: 확인 직후 다른 프로세스가 포트를 선점할 수 있다. 선택 결과와 재생성 절차를 명확히 안내하고, 자동 테스트는 판정 규칙 자체를 결정적으로 검증한다.
- **Windows 예약 범위 출력 형식 차이**: 운영체제 명령의 공백·헤더 차이를 허용하는 파서를 두고 실제 바인딩 검사도 함께 사용한다.
- **로컬 데이터 손실**: 현재 비밀번호 불일치가 확인된 task 범위의 볼륨만 명시적 명령으로 1회 삭제한다. 환경 생성 로직과 일반 재실행 경로에서는 볼륨을 삭제하지 않는다.
- **환경 의존 통합 검증**: Docker Desktop 상태와 이미지 가용성에 영향을 받는다. 자동 단위 테스트와 실제 Supabase 기동 검증 결과를 분리해 기록한다.

## 승인 요청 사항

- 표준 라이브러리 기반의 독립 포트 선택 로직을 추가하고 API URL·API 포트·DB 포트를 함께 생성하는 설계
- `pnpm env:local`에는 자동 볼륨 삭제를 넣지 않고, 현재 비밀번호 불일치 볼륨만 Stage 3에서 명시적으로 1회 초기화하는 안전 경계
- 3개 Stage 분할, 예상 변경 파일, README 문서 위치 판단, 범위·제외 항목 및 검증 계획

승인되면 `task_58_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
