# Task #58 구현계획서 — 로컬 Supabase 포트 자동 선택 및 초기화 안정화

수행계획서: [`task_58.md`](task_58.md)
GitHub Issue: [#58](https://github.com/kdm1jkm/ttscore/issues/58)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 예약·점유 포트 선택 규칙 구현 | `scripts/local-port-selection.mjs`, 선택 로직 테스트 | Windows 예약 범위 파싱, 점유·예약 회피, 탐색 실패 단위 테스트 |
| 2 | 환경파일 생성 연동 | `scripts/create-local-env.mjs`, 생성 통합 테스트 | 선택 포트·URL 기록, 기존 파일 보호, 강제 덮어쓰기 회귀 테스트 |
| 3 | 안전한 로컬 초기화와 사용자 안내 | `README.md`, 로컬 Supabase 검증 결과 | 소유권 확인, 명시적 1회 볼륨 초기화, 전체 테스트와 실제 기동 검증 |

## 문서 위치 확인

수행계획서에서 승인된 대로 사용자와 기여자의 로컬 실행 안내는 저장소 루트 `README.md`에 둔다. 포트 선택의 내부 구현 세부나 일회성 초기화 결과를 `docs/architecture.md`에 추가하지 않으며, 단계별 실행 결과는 표준 작업 보고서에 기록한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 로컬 실행·선택 포트·재시도 안내 | 저장소 루트 `README.md` | `README.md` | OK | Stage 3에서 실제 동작과 일치하게 갱신 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_58_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_58_report.md` | OK | Stage 3 승인 후 별도 최종 절차에서 작성 |

## Stage 1 — 예약·점유 포트 선택 규칙 구현

### 산출물

신규:

- `scripts/local-port-selection.mjs`
- `tests/local-port-selection.test.ts`
- `mydocs/working/task_58_stage1.md`

수정:

- 없음

### 변경 내용

- Node.js 표준 라이브러리만 사용해 `127.0.0.1` TCP 포트의 바인딩 가능 여부를 확인하는 함수를 만든다.
- Windows에서는 `netsh interface ipv4 show excludedportrange protocol=tcp` 결과의 숫자 행만 해석해 locale별 헤더 문구에 의존하지 않는 예약 범위 파서를 만든다.
- 예약 범위 조회가 실패하거나 Windows가 아닌 경우 빈 예약 범위로 안전하게 대체하고, 실제 바인딩 검사를 최종 사용 가능성 판정으로 유지한다.
- 기본 시작 포트부터 `65535`까지 순차 탐색하되 예약 범위는 범위 끝 다음 포트로 건너뛰어 불필요한 바인딩 시도를 피한다.
- API와 DB 선택은 각각 기본값 `8000`, `54322`에서 시작하고, 먼저 선택한 포트 및 호출자가 지정한 제외 포트도 후보에서 제외한다.
- 포트 번호 범위, 역전된 예약 구간, 후보 소진을 명시적인 오류로 처리한다.
- 예약 범위 조회와 바인딩 판정 의존성을 주입할 수 있게 해 실제 운영체제 상태에 의존하지 않는 결정적 테스트를 작성한다.
- 테스트는 영문·한글 등 헤더와 무관한 숫자 행 파싱, `*` 표시 행, 여러 범위, 예약 범위 건너뛰기, 점유 포트 회피, 기본 포트 선택, 후보 소진과 API·DB 중복 방지를 검증한다.

### 검증

```powershell
node --test tests/local-port-selection.test.ts
pnpm lint
git diff --check
```

- 예약 범위 파서는 헤더 문구를 검사하지 않고 유효한 시작·끝 포트 행만 반환해야 한다.
- 예약 또는 점유로 판정된 포트에 대해 사용 가능 결과를 반환하면 안 된다.
- 포트 탐색은 상한을 넘거나 무한 반복하지 않고 설명 가능한 오류를 반환해야 한다.
- `package.json`과 lockfile에는 새 외부 의존성 변경이 없어야 한다.

### 커밋

```text
Task #58 Stage 1: 예약·점유 포트 선택 규칙 구현
```

## Stage 2 — 환경파일 생성 연동

### 산출물

신규:

- `tests/create-local-env.test.ts`
- `mydocs/working/task_58_stage2.md`

수정:

- `scripts/create-local-env.mjs`

### 변경 내용

- 환경파일 생성 진입점이 Stage 1의 로직으로 API·DB 포트를 선택한 뒤 비밀값과 함께 전체 출력을 계산하도록 연결한다.
- 선택한 API 포트는 `SUPABASE_API_PORT`와 `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:{port}`에 동일하게 기록하고 DB 포트는 `SUPABASE_DB_PORT`에 기록한다.
- `.env.example`은 비밀 없는 고정 기본값 템플릿으로 유지하고, 자동 선택 결과는 Git에서 제외된 `.env.local`에만 쓴다.
- 기존 `.env.local`이 있고 `--force`가 없으면 포트 탐색이나 파일 변경 전에 현재 오류로 종료하는 보호 동작을 유지한다.
- `--force`는 환경파일 교체만 허용하고 Docker 명령이나 컨테이너·볼륨 삭제를 호출하지 않는다.
- 포트 선택 또는 템플릿 검증이 실패하면 부분 `.env.local`을 남기지 않고 오류로 종료한다.
- 생성 함수와 CLI 실행 경계를 분리해 테스트에서 임시 디렉터리, 결정적인 포트 선택 함수와 임시 템플릿을 주입할 수 있게 한다.
- 통합 테스트는 포트·URL 일치, 비밀 placeholder 교체, 기존 파일 비덮어쓰기, `--force` 교체, 누락 변수·포트 탐색 실패 시 파일 미생성을 검증한다.
- CLI 성공 메시지에 선택된 API URL과 DB 포트를 표시해 사용자가 결과를 즉시 확인할 수 있게 한다.

### 검증

```powershell
node --test tests/local-port-selection.test.ts tests/create-local-env.test.ts tests/env-example.test.ts
pnpm lint
git diff --check
```

- 테스트는 저장소의 실제 `.env.local`을 생성하거나 수정하지 않고 임시 디렉터리만 사용해야 한다.
- 생성된 `NEXT_PUBLIC_SUPABASE_URL`의 포트와 `SUPABASE_API_PORT`가 항상 같아야 한다.
- 기존 파일 보호 실패, 포트 선택 실패와 템플릿 누락에서는 대상 파일 내용과 Docker 상태가 바뀌지 않아야 한다.
- `.env.example`의 기본값과 비밀 placeholder 계약은 기존 테스트를 계속 통과해야 한다.

### 커밋

```text
Task #58 Stage 2: 자동 선택 포트를 로컬 환경파일에 연동
```

## Stage 3 — 안전한 로컬 초기화와 사용자 안내

### 산출물

신규:

- `mydocs/working/task_58_stage3.md`

수정:

- `README.md`

로컬 전용·Git 제외 산출물:

- `.env.local`
- `ttscore-supabase_supabase-db` Docker volume

### 변경 내용

- README의 고정 API·DB 포트 설명을 자동 선택 설명으로 바꾸고, 생성 로그와 `.env.local`에서 선택 포트를 확인하는 방법을 안내한다.
- 기존 파일 보호, 새 포트가 필요할 때의 명시적 `pnpm env:local -- --force`, `pnpm supabase:down`의 데이터 보존 경계를 설명한다.
- `--force`는 환경 비밀번호도 바꾸므로 기존 DB 볼륨과 함께 사용할 수 없다는 주의와, 일반 재실행이 볼륨을 자동 삭제하지 않는다는 안전 경계를 명시한다.
- 초기화 전에 `docker compose ls`와 Compose label/config 경로를 확인해 `ttscore-supabase` 프로젝트를 사용하는 다른 worktree 또는 작업이 없는지 확인한다.
- 계획 작성 시점의 `ttscore-supabase`는 `local/task50` worktree(`C:\Users\kdm1j\.codex\worktrees\80df\ttscore\docker-compose.yml`)에서 실행 중이다. Stage 3 시점에도 해당 작업이 사용 중이면 컨테이너나 볼륨을 삭제하지 않고 작업지시자에게 조율을 요청한다.
- 다른 작업이 사용하지 않는 것이 확인된 경우에만 기존 프로젝트를 내리고 `ttscore-supabase_supabase-db` 볼륨을 명시적으로 1회 삭제한다. 삭제 전후 대상 프로젝트명과 볼륨명을 기록하고 다른 Compose 프로젝트·볼륨은 건드리지 않는다.
- 새 코드의 `pnpm env:local`로 `.env.local`을 생성하고 자동 선택된 포트가 Windows 예약 범위 및 현재 listen 상태와 겹치지 않는지 확인한다.
- 새 볼륨으로 `pnpm supabase:up`, `pnpm supabase:verify`를 실행하고 Auth·REST를 포함한 서비스가 반복 재시작하지 않는지 확인한다.
- 환경 생성 명령을 다시 실행했을 때 기존 파일 보호 오류가 발생하고, 새 DB 볼륨의 식별 정보와 생성 시점이 바뀌지 않는지 확인한다.
- 검증을 마치면 `pnpm supabase:down`으로 컨테이너를 종료하되 새로 초기화된 볼륨은 보존한다.

### 검증

```powershell
docker compose ls --format json
pnpm env:local
Get-Content .env.local | Select-String 'NEXT_PUBLIC_SUPABASE_URL|SUPABASE_API_PORT|SUPABASE_DB_PORT'
netsh interface ipv4 show excludedportrange protocol=tcp
pnpm supabase:up
pnpm supabase:verify
pnpm env:local
docker volume inspect ttscore-supabase_supabase-db
pnpm lint
pnpm test
pnpm supabase:down
git diff --check
git status --short
```

- 실제 볼륨 초기화 명령은 다른 작업의 사용 여부와 정확한 프로젝트·볼륨명을 확인한 뒤에만 실행하고 단계 보고서에 별도로 기록한다.
- 첫 `pnpm env:local`은 성공하고 두 번째 실행은 기존 파일 보호 때문에 실패해야 하며, 두 번째 실행 전후 볼륨 생성 시점이 같아야 한다.
- 선택된 포트는 Windows 예약 범위에 포함되지 않고 검증 전 다른 프로세스가 listen 중이지 않아야 한다.
- `pnpm supabase:verify`가 통과하고 서비스에 비밀번호 불일치 반복 재시작이 없어야 한다.
- `pnpm test`와 `pnpm lint`가 모두 통과해야 한다.
- 검증 후 컨테이너는 실행 상태로 남지 않고 새 DB 볼륨은 보존돼야 한다.
- `git status --short`에는 README와 Stage 3 보고서 등 의도한 Stage 산출물만 있어야 한다.

### 커밋

```text
Task #58 Stage 3: 로컬 Supabase 초기화 검증과 안내 갱신
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하거나 커밋하지 않는다.
- 단계 보고서는 해당 Stage의 소스·문서 변경과 같은 커밋에 포함한다.
- 실제 포트와 Docker 상태에 의존하는 검증은 Stage 1·2의 결정적 자동 테스트와 분리해 Stage 3 보고서에 환경과 결과를 기록한다.
- Stage 3의 파괴적 초기화는 승인된 `ttscore-supabase` 프로젝트의 기존 DB 볼륨 하나로 한정하고, 다른 작업이 점유 중이면 실행하지 않는다.
- 승인된 파일 밖 변경, 외부 패키지 추가, 자동 볼륨 삭제 또는 다른 Compose 프로젝트 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.

## 커밋

- Stage 1: 포트 선택 모듈·단위 테스트와 `mydocs/working/task_58_stage1.md`
- Stage 2: 환경파일 생성 연동·통합 테스트와 `mydocs/working/task_58_stage2.md`
- Stage 3: README·로컬 초기화 및 통합 검증 결과와 `mydocs/working/task_58_stage3.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #58 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 예약 범위 파싱·바인딩 판정·포트 탐색 계약과 단계 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 환경파일 생성 연동과 기존 파일 보호 검증 및 단계 보고서가 승인된 뒤 진행한다.
- Stage 3의 Docker 초기화는 `ttscore-supabase`를 사용하는 다른 작업이 없다는 확인 뒤에만 진행한다.
- 최종 결과보고서와 PR 게시 절차는 Stage 3 보고서 승인 뒤 `task-final-report` 절차로 진행한다.

## 위험과 대응

- **다른 worktree의 Compose 프로젝트 점유**: 계획 작성 시 Task #50 worktree가 같은 고정 프로젝트명을 사용 중이다. Stage 3 직전에 소유 상태를 재확인하고 사용 중이면 삭제하지 않은 채 조율을 요청한다.
- **포트 확인과 Docker 바인딩 사이 경쟁**: 생성 로그에 포트를 표시하고 기동 실패 시 원인을 확인한 뒤 명시적으로 환경파일을 재생성한다. 자동 재시도나 데이터 삭제는 수행하지 않는다.
- **Windows `netsh` 출력·권한 차이**: 숫자 행 중심 파서와 실제 바인딩 검사를 함께 사용하고 조회 실패는 바인딩 판정으로 안전하게 대체한다.
- **기존 파일 또는 볼륨 손상**: 비덮어쓰기 검사를 포트 탐색보다 먼저 수행하고, `--force`도 파일만 교체한다. 볼륨 삭제는 Stage 3의 확인된 1회 명령으로 분리한다.
- **후보 탐색 지연**: 예약 범위는 구간 전체를 건너뛰고 포트 상한을 두어 무한 탐색을 방지한다.
- **Docker 환경 의존 실패**: 자동 테스트와 실제 Compose 검증을 구분해 기록하고 Docker Desktop 또는 이미지 문제를 제품 로직 실패로 오인하지 않는다.

## 승인 요청 사항

- Stage 1에서 Windows 예약 범위 파싱과 공통 바인딩 검사를 독립 모듈·결정적 테스트로 구현하는 범위
- Stage 2에서 API URL·API 포트·DB 포트를 함께 기록하되 기존 비덮어쓰기와 Docker 비자동삭제 정책을 유지하는 범위
- Stage 3에서 현재 Compose 프로젝트의 다른 작업 점유를 먼저 확인하고, 미점유가 확인된 기존 DB 볼륨만 명시적으로 1회 초기화하는 절차
- README 문서 위치, Stage별 산출물·검증 명령·커밋 메시지와 단계별 승인 게이트

승인 후 Stage 1만 구현하고 완료보고서와 함께 커밋한 뒤 다음 Stage 승인을 요청한다.
