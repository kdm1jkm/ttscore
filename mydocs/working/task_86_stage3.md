# Task #86 Stage 3 — 로컬 최종 검증 flow 문서화와 통합 검증

GitHub Issue: [#86](https://github.com/kdm1jkm/ttscore/issues/86)
구현계획서: [`task_86_impl.md`](../plans/task_86_impl.md)
Stage: 3

## 최종 범위 정정

최종 승인 후 Docker 앱 image를 제거하는 방향으로 구조를 정정했다. 따라서 아래
Stage 3의 기존 Docker app foreground 확인은 당시 구현의 역사적 기록이며, 현재
`local:final`은 detached Supabase Compose 뒤에 host `pnpm start`를 foreground로
관리하고 `start` 종료 시 Compose를 정리한다. 현재 계약과 검증 결과는
[`task_86_report.md`](../report/task_86_report.md)에 반영했다.

## 단계 목적

개발 서버가 아닌 production build/start 환경에서 앱과 로컬 Supabase를 함께
직접 확인하는 수동 사용법을 README에 추가하고, foreground Compose 실행과 종료
cleanup을 통합 확인한다. 이 flow는 하이퍼-워터폴 각 단계의 필수 검증 명령이
아니며, 필요할 때 직접 실행하는 선택적 확인이다. 작업지시자의 지시에 따라
README에는 특정 타스크 번호 예시를 넣지 않고 일반형 사용법만 기록한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `README.md` | `pnpm local:final -- {task번호}` 일반형 사용법, build/start·자동 port·Compose project·foreground·Ctrl-C cleanup·`.env.local` 보호 정책을 추가 |
| `mydocs/plans/task_86_impl.md` | Stage 3 README 범위를 일반형 사용법만 추가하도록 정정 |
| `mydocs/working/task_86_stage3.md` | Stage 3 구현·통합 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 `pnpm dev`, `pnpm start`, `pnpm supabase:up/down` 및 환경파일 보호 안내는
삭제하지 않았다. 기존 로컬 실행 안내 뒤에 build/start 기반 최종 검증 subsection만
추가했으며, README에는 `-- 86`, `10086`, 특정 Task #86 Compose project를
사용법 예시로 넣지 않았다.

## 검증 결과

Stage 필수 검증 실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

선택적 수동 확인 명령:

```powershell
pnpm local:final -- 86
docker compose ls --format json
docker ps -a --filter label=com.docker.compose.project=ttscore-local-final-86
Get-NetTCPConnection -LocalPort 10086 -ErrorAction SilentlyContinue
```

결과:

- `pnpm lint`: 206 files checked, 오류·경고 없음.
- `pnpm test`: 244 passed, 0 failed.
- `pnpm build`: Next.js 16.2.10 production build, TypeScript, page generation 성공.
- 선택적 수동 foreground flow: clean `.env.local` 생성 후 `env:local → build → Compose up --build`
  순서로 실행되었고, app·Supabase 서비스 health 및 `http://127.0.0.1:10086/`
  HTTP 200 응답을 확인했다.
- SIGINT cleanup: readiness 이후 local-final의 SIGINT forwarding과 `finally`의
  Compose `down --remove-orphans` 경로를 실행했고, Task #86 컨테이너와 network가
  제거되었으며 10086에는 LISTEN 상태가 남지 않았다. Windows 도구에서 실제 콘솔
  Ctrl-C를 별도 백그라운드 프로세스에 주입할 수 없어, 신호 전달 계약은 Stage 1
  자동 테스트로도 확인했다.
- 사후 상태: `docker compose ls --format json`은 `[]`, Task #86 project filter
  컨테이너 출력은 없음, README 특정 번호 검색 결과는 없음, `git diff --check`는
  통과했다.
- 검증 중 기존 `.env.local`은 임시 보관 후 원래 파일로 복원했으며, secret 값은
  보고서에 기록하지 않았다.

## 잔여 위험

- 실제 사용자의 터미널에서 Ctrl-C가 Windows 셸·pnpm·Node·Compose 전체를 통과하는
  경로는 도구 제약으로 자동 주입하지 못했다. 구현의 signal forwarding, cleanup
  순서와 Compose 중단 계약은 Stage 1 테스트 및 이번 실제 컨테이너 정리 결과로
  확인했다.
- Docker image cache는 검증용으로 남아 있으며, 컨테이너·network·port와 달리
  자동 삭제 대상이 아니다.

## 다음 단계 영향

- Stage 3 산출물 승인 후 `task-final-report` 절차에서 최종 보고서 작성, origin/main
  rebase, 최종 검증, `publish/task86` push 및 PR 게시를 진행한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 검토하고 승인하면 최종 보고·PR 단계로 진행한다.
