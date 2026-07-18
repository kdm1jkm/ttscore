# Task #82 구현계획서 — 타스크별 개발·운영 서버 테스트 포트 컨벤션 도입

수행계획서: [`task_82.md`](task_82.md)
GitHub Issue: [#82](https://github.com/kdm1jkm/ttscore/issues/82)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 타스크별 포트 규칙 문서화 | `README.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/skills/task-start/SKILL.md`, Stage 1 보고서 | 공식·명령 형식·기록 기준 검색 및 Supabase 포트 범위 대조 |
| 2 | 개발·운영 서버 명령 검증 | Stage 2 보고서, 로컬 검증 로그 | `pnpm dev -p 10082`, `pnpm start -p 10082`의 실제 수신 및 종료 확인 |
| 3 | 문서 일관성·통합 검증 | Stage 3 보고서, 필요 시 승인 범위 내 최소 문서 보정 | 저장소 전체 검색, 링크·diff·최종 상태 검증 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 개발자·기여자에게 필요한 짧은 실행 안내는 `README.md`, Hyper-Waterfall 작업 절차의 진실 원천은 `mydocs/manual/`, 이슈 번호를 사용하는 정형 시작 절차는 `mydocs/skills/`에 둔다. `task-register`는 이슈 등록 절차이므로 테스트 포트 규칙의 대상에서 제외한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 타스크별 로컬 실행 안내 | `README.md` | `README.md` | OK | Stage 1에서 기존 `pnpm dev`, `pnpm start` 안내와 함께 갱신 |
| 타스크 진행·검증 규칙 | `mydocs/manual/` | `mydocs/manual/task_workflow_guide.md` | OK | Stage 1에서 공식, 충돌, 기록 기준을 명시 |
| 타스크 시작 Skill | `mydocs/skills/` | `mydocs/skills/task-start/SKILL.md` | OK | Stage 1에서 Issue 번호 확보 후 포트 적용 시점을 명시 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_82_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_82_report.md` | OK | Stage 3 승인 후 최종 절차에서 작성 |

## Stage 1 — 타스크별 포트 규칙 문서화

### 산출물

신규:

- `mydocs/working/task_82_stage1.md`

수정:

- `README.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/skills/task-start/SKILL.md`

### 변경 내용

- 세 문서에 Issue 번호 `N`을 기준으로 Next.js 테스트 포트를 `10000 + N`으로 계산한다는 동일한 규칙을 추가한다.
- `pnpm dev -p {포트}`와 `pnpm start -p {포트}`가 같은 타스크별 포트를 사용하도록 실행 형식을 통일한다.
- 검증 보고서에 타스크 번호, 계산된 포트, 서버 종류(`dev` 또는 `start`), 종료 여부를 기록하도록 안내한다.
- 계산된 포트가 점유 중일 때 임의의 대체 포트를 사용하지 않고 점유 상태를 해결하거나 충돌을 보고하도록 명시한다.
- 기존 Supabase API·DB 포트 자동 선택 설명은 변경하지 않고, Next.js HTTP 포트와 적용 대상이 다름을 분명히 한다.
- `task-start` 절차에서 이슈 번호가 확보된 뒤 서버 검증을 시작할 때 규칙을 적용하도록 연결한다. 이슈 등록 전 단계의 `task-register` 절차는 수정하지 않는다.

### 검증

```powershell
rg -n -- "10000 \+|pnpm dev -p|pnpm start -p|포트 점유|포트.*기록|SUPABASE_API_PORT|SUPABASE_DB_PORT" README.md mydocs/manual/task_workflow_guide.md mydocs/skills/task-start/SKILL.md
git diff --check
```

- 세 문서에 공식과 두 실행 형식이 모두 존재해야 한다.
- README의 Supabase `-p` 예시가 Next.js 타스크 포트 규칙으로 잘못 해석되지 않아야 한다.
- 점유·기록·종료 기준이 적어도 운영 매뉴얼과 Skill에 동일하게 나타나야 한다.

### 커밋

```text
Task #82 Stage 1: 타스크별 테스트 포트 규칙 문서화
```

## Stage 2 — 개발·운영 서버 명령 검증

### 산출물

신규:

- `mydocs/working/task_82_stage2.md`

수정:

- 없음. Stage 1 문서 승인 범위 안에서 실행 검증만 수행한다.

로컬 전용 산출물:

- Next.js 개발 서버 프로세스와 빌드 산출물

### 변경 내용

- Task #82의 계산 포트 `10082`를 사용해 `pnpm dev -p 10082`가 지정 포트에서 HTTP 요청을 수신하는지 확인한다.
- `pnpm build` 후 `pnpm start -p 10082`가 동일한 지정 포트에서 HTTP 요청을 수신하는지 확인한다.
- 각 서버 검증 후 프로세스를 종료하고 `10082` 포트의 잔여 수신 프로세스가 없는지 확인한다.
- 검증 로그와 Stage 2 보고서에 실행 명령, 포트, 응답 확인, 종료 결과를 기록한다.
- 각 서버 명령은 별도 터미널에서 실행하며, 응답과 포트 상태를 확인한 뒤 해당 서버를 종료하고 다음 명령으로 넘어간다.

### 검증

```powershell
# 별도 터미널에서 실행한 뒤 아래 확인 명령을 수행한다.
pnpm dev -p 10082
Invoke-WebRequest http://127.0.0.1:10082
Get-NetTCPConnection -LocalPort 10082 -ErrorAction SilentlyContinue
# 개발 서버를 종료한 뒤 빌드하고, 다시 별도 터미널에서 운영 서버를 실행한다.
pnpm build
pnpm start -p 10082
Invoke-WebRequest http://127.0.0.1:10082
Get-NetTCPConnection -LocalPort 10082 -ErrorAction SilentlyContinue
```

- 개발 서버와 운영 서버 모두 HTTP 응답이 성공하고 로그에 지정 포트가 표시되어야 한다.
- 서버 종료 후 `Get-NetTCPConnection`에 `10082` 수신 상태가 남지 않아야 한다.
- 서버가 포트 점유로 다른 포트로 자동 이동하면 검증을 실패로 처리하고 원인을 기록한다.
- 환경 문제로 서버 검증을 수행할 수 없으면 성공으로 기록하지 않고 작업지시자에게 보고한다.

### 커밋

```text
Task #82 Stage 2: 개발·운영 서버 포트 검증
```

## Stage 3 — 문서 일관성·통합 검증

### 산출물

신규:

- `mydocs/working/task_82_stage3.md`

검토 후 명백한 불일치가 있을 때만 수정:

- `README.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/skills/task-start/SKILL.md`

### 변경 내용

- 저장소의 로컬 실행·검증 안내를 검색해 타스크별 Next.js 포트 공식, 명령 형식, Supabase 포트 구분이 서로 일치하는지 대조한다.
- 변경 문서의 상대 링크와 Markdown 형식을 확인하고, 수행계획서·구현계획서의 문서 위치 판단과 실제 경로가 일치하는지 확인한다.
- Stage 1 문서 변경과 Stage 2 실제 실행 결과를 수용 기준별로 묶어 Stage 3 보고서에 기록한다.
- 승인된 범위 밖의 자동화·런타임 변경이 필요하면 Stage 3을 완료하지 않고 구현계획서 수정 승인을 요청한다.

### 검증

```powershell
rg -n -- "pnpm dev|pnpm start|10000 \+|10082|포트|port" README.md mydocs .github package.json
rg -n -- "task-register|task-start|task_workflow_guide|README.md" mydocs/plans/task_82.md mydocs/plans/task_82_impl.md README.md mydocs/manual/task_workflow_guide.md mydocs/skills/task-start/SKILL.md
git diff --check
git status --short
```

- 타스크별 Next.js 포트 공식은 `10000 + N`으로 일관되어야 한다.
- `pnpm dev`와 `pnpm start`는 `-p {포트}`를 통해 동일한 계산 포트를 사용해야 한다.
- `10082`는 Stage 2 실행 근거로만 나타나고, 다른 타스크의 고정 포트 규칙으로 오해될 수 있는 문구가 없어야 한다.
- Supabase 포트 자동 선택 안내는 기존 의미를 유지해야 한다.
- `git status --short`에는 Stage 3의 의도한 산출물만 남아야 한다.

### 커밋

```text
Task #82 Stage 3: 포트 컨벤션 문서 통합 검증
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하거나 커밋하지 않는다.
- 개발 서버와 운영 서버는 검증 후 반드시 종료하고, 로컬 전용 산출물을 커밋하지 않는다.
- 계획된 세 문서 밖의 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 단계 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.
- 최종 보고서와 PR 게시 절차는 Stage 3 보고서 승인 뒤 `task-final-report` 절차로 진행한다.

## 커밋

- Stage 1: 세 문서의 포트 규칙·명령·기록 기준과 `mydocs/working/task_82_stage1.md`
- Stage 2: 개발·운영 서버 실행 검증 결과와 `mydocs/working/task_82_stage2.md`
- Stage 3: 문서 교차 검증 결과와 `mydocs/working/task_82_stage3.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #82 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1 문서 변경과 Stage 1 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 개발·운영 서버 검증과 Stage 2 보고서가 승인된 뒤 진행한다.
- 각 단계 승인 없이 다음 Stage의 문서 수정·서버 검증을 시작하지 않는다.
- 최종 결과보고서와 PR 게시 절차는 Stage 3 승인 뒤 `task-final-report` 절차로 진행한다.

## 위험과 대응

- **계산 포트 점유**: `10082` 또는 다른 타스크의 계산 포트가 이미 사용 중이면 소유 프로세스를 확인하고 임의의 포트로 바꾸지 않는다. 해결할 수 없으면 검증을 중단하고 충돌을 보고한다.
- **서버 자동 포트 이동**: Next.js가 지정 포트를 사용하지 않고 다른 포트로 이동하면 명령·문서·검증 결과를 성공으로 처리하지 않고 원인을 확인한다.
- **문서 간 규칙 불일치**: Stage 3에서 세 문서와 저장소 실행 안내를 함께 검색하고, 승인된 범위 안에서만 최소 보정한다.
- **로컬 서버 잔류**: 각 서버 검증 직후 프로세스와 포트 점유를 확인하고 Stage 보고서에 종료 결과를 남긴다.
- **포트 범위 초과**: `10000 + N`이 유효한 TCP 포트 범위를 벗어나는 이슈 번호가 생기면 예외 규칙을 임의로 정하지 않고 작업지시자 승인을 요청한다.

## 승인 요청 사항

- Stage 1에서 `README.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/skills/task-start/SKILL.md`만 수정하는 범위
- `pnpm dev -p 10082`와 `pnpm start -p 10082`를 사용한 실제 서버 수신·종료 검증
- 포트 점유 시 자동 대체 포트를 성공으로 인정하지 않는 기준
- Stage별 보고서 승인 후 다음 Stage로 진행하고, 각 Stage 산출물과 보고서를 함께 커밋하는 방식
