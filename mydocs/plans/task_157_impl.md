# 구현계획서 — Task #157

수행계획서: [`task_157.md`](task_157.md)
GitHub Issue: [#157](https://github.com/kdm1jkm/ttscore/issues/157)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | pnpm 표준 명령 재현과 원인 확정 | `mydocs/working/task_157_stage1.md`, 필요 시 `pnpm-workspace.yaml`, `package.json`, pnpm 설정 파일 | `pnpm --version`, `pnpm lint`, `pnpm build`, `git diff --check` |
| 2 | lint/build release gate 복구 정착 | 필요 시 `pnpm-workspace.yaml`, `package.json`, `pnpm-lock.yaml`, 관련 테스트·문서 | `pnpm lint`, `pnpm build`, 변경 대응 targeted test, `git diff --check` |
| 3 | Realtime smoke·계측 절차 보강 | `mydocs/working/task_157_stage3.md`, 필요 시 `scripts/**`, `docs/deployment.md` | 관련 Realtime/browser smoke, hosted OK/MISS/계측 한계 기록, `git diff --check` |
| 4 | 통합 검증과 최종 정리 | `mydocs/working/task_157_stage4.md`, 필요 시 `README.md`, `docs/deployment.md`, `mydocs/report/task_157_report.md` 준비 근거 | `pnpm lint`, `pnpm build`, Realtime smoke 결과 재확인, `git diff --check`, `git status --short` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 task 고유 재현·계측 결과는 `mydocs/working/`과 최종 `mydocs/report/`에 둔다. 운영자가 반복 사용할 hosted Realtime smoke 절차가 새로 확정될 때만 기존 공식 운영 문서인 `docs/deployment.md`를 최소 수정한다. 표준 pnpm command 또는 equivalent command가 사용자·기여자 실행 안내에 필요할 때만 `README.md`를 수정한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_157_impl.md` | `mydocs/plans/` | `mydocs/plans/task_157_impl.md` | OK | 승인된 수행계획의 단계별 구현·검증 계획이다. |
| `mydocs/working/task_157_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_157_stage{N}.md` | OK | 단계별 재현·검증 결과를 남긴다. |
| `mydocs/report/task_157_report.md` | `mydocs/report/` | `mydocs/report/task_157_report.md` | OK | 최종 OK/MISS/계측 한계와 PR 근거를 남긴다. |
| `docs/deployment.md` | 조건부 `docs/deployment.md` | 조건부 `docs/deployment.md` | OK | 반복 가능한 hosted Realtime smoke 절차가 확정될 때만 수정한다. |
| `README.md` | 조건부 `README.md` | 조건부 `README.md` | OK | 표준 pnpm 검증 명령 또는 equivalent 안내가 공개 실행 문서에 필요할 때만 수정한다. |

## Stage 1 — pnpm 표준 명령 재현과 원인 확정

### 산출물

신규:

- `mydocs/working/task_157_stage1.md`

수정 가능:

- `pnpm-workspace.yaml`
- `package.json`
- `.npmrc` 또는 기존 pnpm 관련 설정 파일

### 변경 내용

- 현재 브랜치 기준 `pnpm --version`, `pnpm lint`, `pnpm build`를 실행해 실행 전 실패가 재현되는지 확인한다.
- 실패가 재현되면 pnpm workspace 인식, script resolution, shell quoting, dependency/build approval 중 어느 경계인지 분리한다.
- `pnpm-workspace.yaml`의 `packages`, pnpm v11 configuration, package script만으로 고칠 수 있으면 가장 좁은 수정으로 처리한다.
- 실패가 재현되지 않으면 현상이 origin/main에서 이미 해소된 것으로 기록하고 불필요한 source/config 변경을 하지 않는다.
- `mydocs/working/task_157_stage1.md`에 재현 명령, 결과, 원인 또는 비재현 판단, direct equivalent 필요 여부를 기록한다.

### 검증

```bash
pnpm --version
pnpm lint
pnpm build
git diff --check
```

### 커밋

```text
Task #157 Stage 1: pnpm 표준 명령 재현과 원인 확정
```

## Stage 2 — lint/build release gate 복구 정착

### 산출물

신규:

- `mydocs/working/task_157_stage2.md`

수정 가능:

- `pnpm-workspace.yaml`
- `package.json`
- `pnpm-lock.yaml`
- `.npmrc` 또는 기존 pnpm 관련 설정 파일
- 관련 기존 테스트 파일
- `README.md` 또는 `docs/deployment.md` 중 표준 검증 명령 안내가 필요한 기존 섹션

### 변경 내용

- Stage 1에서 수정이 필요했던 경우 표준 `pnpm lint`와 `pnpm build`가 release gate 명령으로 남도록 정착한다.
- package script 변경이 있으면 기존 `verify` script와 충돌하지 않는지 확인한다.
- dependency 또는 lockfile 변경은 lint/build 실행 전 실패를 제거하는 데 필요한 경우로 제한한다.
- Next.js build 설정이나 Next.js 파일을 수정해야 하면 먼저 `node_modules/next/dist/docs/`의 관련 문서를 읽고, 확인한 문서 경로를 단계 보고서에 기록한다.
- direct binary equivalent가 필요하다는 결론이면 표준 명령을 무리하게 숨기지 않고 사유, equivalent command, 남은 리스크를 단계 보고서와 필요한 공식 문서에 기록한다.

### 검증

```bash
pnpm lint
pnpm build
# 변경 파일에 대응하는 targeted test가 생긴 경우 해당 명령 실행
git diff --check
```

### 커밋

```text
Task #157 Stage 2: lint와 build release gate 복구
```

## Stage 3 — Realtime smoke·계측 절차 보강

### 산출물

신규:

- `mydocs/working/task_157_stage3.md`

수정 가능:

- Realtime smoke 또는 계측에 사용하는 기존 `scripts/**` 파일
- `scripts/verify-local-supabase.mjs`
- 관련 기존 테스트 파일
- `docs/deployment.md`

### 변경 내용

- hosted Realtime latency와 Broadcast 결과를 기록할 수 있는 기존 smoke 경로를 확인하고, 없으면 기존 패턴 안에서 최소 절차 또는 스크립트 보강을 수행한다.
- 결과 기록은 origin 입력 후 화면 반영, remote 열린 화면 no-refresh 반영, authoritative/rejected 또는 실패 한계를 분리한다.
- 운영 URL, Supabase Dashboard 설정, secret 접근 권한이 도구로 확인되지 않는 항목은 OK로 추정하지 않고 계측 한계로 기록한다.
- access code, room UUID, JWT, service key, 전체 secret URL은 보고서와 로그에 원문으로 남기지 않는다.
- partitionless local Supabase 검증과 browser Realtime smoke를 같은 인스턴스에서 이어서 수행하지 않는다. 이어서 수행해야 하는 경우 partition 복구 또는 Supabase 재기동 절차와 결과를 기록한다.
- 반복 가능한 운영 smoke 절차가 확정되면 `docs/deployment.md`의 배포 후 검증 섹션만 최소 수정한다.

### 검증

```bash
# 관련 Realtime/browser smoke 명령 또는 수동 browser smoke 기록
# hosted 환경 결과를 OK/MISS/계측 한계로 stage 보고서에 기록
# partitionless 검증을 수행한 경우 partition 복구 또는 Supabase 재기동 결과 기록
git diff --check
```

### 커밋

```text
Task #157 Stage 3: hosted Realtime 계측 절차 보강
```

## Stage 4 — 통합 검증과 최종 정리

### 산출물

신규:

- `mydocs/working/task_157_stage4.md`

수정 가능:

- `README.md`
- `docs/deployment.md`
- Stage 1~3에서 변경된 파일의 후속 정리

최종 보고서 준비:

- `mydocs/report/task_157_report.md` 초안 근거 정리

### 변경 내용

- Stage 1~3의 산출물이 Issue #157 수용 기준을 모두 만족하는지 교차 확인한다.
- 표준 `pnpm lint`와 `pnpm build`가 최종 기준으로 통과하는지 확인한다. equivalent가 필요한 경우에는 해당 사유와 명령을 Stage 4와 최종 보고서 근거로 정리한다.
- hosted Realtime latency/Broadcast 결과를 OK/MISS/계측 한계 중 하나로 빠짐없이 정리한다.
- 문서 위치 판단과 실제 문서 수정 위치가 수행계획서와 일치하는지 확인한다.
- 에이전트용 Next.js 포트 `10157`을 사용하는 dev/start 검증이 필요한 경우 `pnpm dev -p 10157`와 `pnpm start -p 10157`를 같은 포트로 실행·종료하고 결과를 기록한다.

### 검증

```bash
pnpm lint
pnpm build
# 관련 Realtime/browser smoke 결과 재확인
# 필요한 경우 pnpm dev -p 10157
# 필요한 경우 pnpm start -p 10157
git diff --check
git status --short
```

### 커밋

```text
Task #157 Stage 4: 통합 검증과 결과 정리
```

## 검증

- 각 Stage의 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- `pnpm lint`와 `pnpm build`는 실행 전 실패가 없어야 한다. 실패가 남으면 원인과 복구 불가 사유가 단계 보고서에 있어야 하며, equivalent는 승인된 경우에만 최종 기준으로 둔다.
- hosted smoke는 실행한 사실과 관측값만 기록한다. 확인하지 못한 운영 설정은 `[INFERENCE]` 없이 계측 한계로 분리한다.
- 로컬 개발 서버를 시작하면 단계 종료 전에 중지한다.
- `10157`이 점유 중이면 다른 포트로 바꾸지 않고 충돌을 보고한다.

## 커밋

- 구현 산출물과 해당 Stage의 `mydocs/working/task_157_stage{N}.md`를 한 커밋으로 묶는다.
- 단계 커밋은 `Task #157 Stage {N}: ...` 형식을 사용한다.
- 구현계획서 자체는 Stage 진입 전 별도 계획 커밋으로 기록한다.

## 단계 의존성

- Stage 1 승인 후 Stage 2를 진행한다.
- Stage 2 검증·보고서 승인 후 Stage 3을 진행한다.
- Stage 3 검증·보고서 승인 후 Stage 4를 진행한다.
- Stage 4 완료 후 최종 보고서·PR 절차로 인계한다.

## 위험과 대응

- **실패 비재현**: 현재 `pnpm-workspace.yaml`에는 `packages: ['.']`가 있다. 비재현이면 불필요한 config 변경을 피하고 현재 통과 결과를 산출물로 남긴다.
- **pnpm/Next.js 원인 혼재**: build 실패가 Next.js 동작이면 Next.js 문서를 읽고 수정 전 근거를 남긴다. pnpm workspace 문제와 framework build 문제를 같은 수정으로 뭉치지 않는다.
- **hosted 접근 제한**: 운영 secret 또는 Dashboard가 없으면 계측 한계로 기록하고 OK 판정을 내리지 않는다.
- **민감정보 노출**: hosted smoke 기록에는 access code, JWT, service key, room UUID, secret URL 원문을 남기지 않는다.
- **partitionless false MISS**: partition 제거 후 Realtime smoke를 이어서 수행하지 않고, 필요 시 복구 또는 재기동 결과를 먼저 확인한다.

## 승인 요청 사항

- 4개 Stage의 파일 범위·순서·검증 명령
- Stage 1에서 `pnpm lint`·`pnpm build` 재현 결과에 따라 source/config 변경 없이 보고만 할 수 있는 분기
- Stage 2에서 표준 pnpm command 우선, equivalent는 근거가 있을 때만 문서화하는 기준
- Stage 3에서 hosted 결과를 OK/MISS/계측 한계로 분리하고 민감정보 원문을 남기지 않는 기준
- Stage 4에서 최종 dev/start 검증이 필요할 경우 포트 `10157`만 사용하는 기준
