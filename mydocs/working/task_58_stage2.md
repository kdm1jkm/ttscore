# Task #58 Stage 2 완료보고서 — 자동 선택 포트를 로컬 환경파일에 연동

GitHub Issue: [#58](https://github.com/kdm1jkm/ttscore/issues/58)
구현계획서: [`task_58_impl.md`](../plans/task_58_impl.md)
Stage: 2

## 단계 목적

Stage 1의 포트 선택 로직을 `pnpm env:local` 진입점에 연결해 선택된 API 포트·API URL·DB 포트를 `.env.local`에 일관되게 기록했다. 기존 비밀값 생성과 기본 비덮어쓰기 정책을 유지하면서 포트 선택 또는 템플릿 검증 실패가 파일이나 Docker 상태를 변경하지 않도록 생성 경계를 테스트 가능한 함수로 분리했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/create-local-env.mjs` | 테스트 가능한 환경 생성 함수, 자동 포트·URL 치환, CLI 경계, 기존 파일 보호와 `0600` 권한 적용(120행) |
| `tests/create-local-env.test.ts` | 임시 디렉터리 기반 생성·보호·강제 교체·실패 무손실·Git 제외·Docker 비호출 테스트 7개 추가(174행) |
| `mydocs/working/task_58_stage2.md` | Stage 2 구현·보안 점검·검증·잔여 위험 기록 |

## 본문 변경 정도 / 본문 무손실 여부

`scripts/create-local-env.mjs`는 실행 즉시 동작하던 기존 구조를 import-safe한 `createLocalEnv()` 함수와 CLI 경계로 재구성했다. 기존 JWT role·issuer·만료 기간, 비밀값 길이·인코딩, `.env.example` 기반 생성, 기본 비덮어쓰기와 `--force` 파일 교체 의미는 보존했다.

추가된 동작은 선택된 API 포트를 `NEXT_PUBLIC_SUPABASE_URL`과 `SUPABASE_API_PORT`에 함께 기록하고 DB 포트를 `SUPABASE_DB_PORT`에 기록하는 것이다. `.env.example`, Docker Compose, 제품 코드, `package.json`과 lockfile은 수정하지 않았다. `--force`도 환경파일만 교체하며 Docker 명령이나 볼륨 삭제를 수행하지 않는다.

`security-review` 점검에 따라 비밀값은 난수로만 생성하고 로그에 포함하지 않으며, 생성 파일은 `0600` 권한으로 제한했다. 포트·템플릿 검증이 끝난 뒤에만 파일을 쓰고, 강제 교체 중 검증 실패 시에도 기존 파일을 보존한다.

## 검증 결과

실행 명령:

```powershell
node --test tests/local-port-selection.test.ts tests/create-local-env.test.ts tests/env-example.test.ts
pnpm lint
git diff --check
git check-ignore .env.local
rg -n "console\.(log|error)|docker|child_process|POSTGRES_PASSWORD=|JWT_SECRET=" scripts/create-local-env.mjs tests/create-local-env.test.ts .gitignore
```

결과:

- OK — 대상 테스트 15개 통과, 실패·취소·건너뜀 0개. Stage 1 포트 선택 7개, 환경 생성 7개, 비밀 없는 템플릿 1개가 모두 통과했다.
- OK — `pnpm lint`: Biome가 202개 파일을 검사했고 오류나 자동 수정이 없었다.
- OK — `git diff --check`: 공백 오류 없이 통과했다.
- OK — 테스트는 모두 운영체제 임시 디렉터리에서 실행됐고 저장소 루트 `.env.local`은 생성되지 않았다.
- OK — `git check-ignore .env.local`이 `.env.local`을 반환해 로컬 비밀파일의 Git 제외를 확인했다.
- OK — 생성 코드의 성공 로그는 대상 경로, API URL과 DB 포트만 출력하고 비밀값을 출력하지 않는다. 오류 로그도 오류 메시지만 출력하며 stack이나 생성된 비밀값을 포함하지 않는다.
- OK — `scripts/create-local-env.mjs`에 Docker 또는 `node:child_process` 호출이 없고 테스트가 이를 고정한다. Stage 1의 `netsh` 조회 외 Docker 상태 변경 경로가 없다.
- OK — 기존 파일은 포트 선택 전에 보호되며, 포트 선택·템플릿 검증 실패와 강제 교체 검증 실패에서 대상 파일 생성 또는 기존 내용 변경이 발생하지 않았다.
- OK — 새 파일과 강제 교체 파일에 `0600` 권한 설정을 적용했다. Windows에서는 ACL 의미가 다르므로 Stage 3에서 Git 제외와 실제 파일 위치를 함께 재확인한다.

## 잔여 위험

- 포트 확인과 Docker 기동 사이 경쟁은 남아 있다. Stage 3에서 생성 직후 실제 `pnpm supabase:up`으로 최종 바인딩을 검증한다.
- `--force`는 의도대로 환경 비밀값까지 교체하므로 기존 DB 볼륨 비밀번호와 불일치할 수 있다. 자동 삭제는 하지 않으며 Stage 3의 명시적 1회 초기화와 README 경고로 다룬다.
- Windows의 POSIX mode 적용은 Unix와 동일한 ACL 보장을 제공하지 않는다. 파일은 저장소의 Git 제외 경로에만 생성하고 비밀값을 로그·문서에 남기지 않는 경계를 유지한다.
- CLI 자체의 실제 파일 생성과 Docker 연동은 Stage 3에서 로컬 환경 상태와 다른 worktree 점유를 확인한 뒤 검증한다.

## 다음 단계 영향

- Stage 3은 현재 `ttscore-supabase` Compose 프로젝트가 Task #50 worktree에서 여전히 사용 중인지 먼저 확인해야 한다.
- 다른 작업이 사용 중이면 컨테이너와 `ttscore-supabase_supabase-db` 볼륨을 삭제하지 않고 작업지시자에게 조율을 요청해야 한다.
- 미점유가 확인된 경우에만 기존 프로젝트·DB 볼륨을 명시적으로 1회 초기화하고 새 `pnpm env:local` 결과로 Supabase를 기동·검증한다.
- README에는 자동 선택 포트 확인, 기존 파일 보호, `--force`의 비밀번호 변경 위험, `supabase:down`의 볼륨 보존 경계를 실제 검증 결과와 맞춰 기록한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 안전한 로컬 초기화·통합 검증과 README 안내 갱신으로 진행한다.
