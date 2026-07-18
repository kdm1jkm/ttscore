# Task #82 수행계획서 — 타스크별 개발·운영 서버 테스트 포트 컨벤션 도입

GitHub Issue: [#82](https://github.com/kdm1jkm/ttscore/issues/82)

## 목적

타스크별 로컬 검증에서 GitHub Issue 번호를 기준으로 Next.js 서버 포트를 일관되게 선택한다. 타스크 번호를 `N`이라고 할 때 테스트 포트는 `10000 + N`으로 계산하고, `pnpm dev`와 `pnpm start`에 같은 포트를 전달한다.

이를 Hyper-Waterfall 작업 절차와 저장소의 로컬 실행 안내에 반영해 여러 worktree의 서버 충돌을 줄이고, 단계 보고서와 PR 검증 기록에서 사용 포트를 재현할 수 있게 한다.

## 배경

현재 `README.md`와 `package.json`은 `pnpm dev`, `pnpm start` 실행만 안내하고 타스크별 포트 규칙은 정의하지 않는다. 여러 타스크를 병렬 검증할 때 기본 포트가 충돌하거나, 검증 기록만으로 어떤 서버를 사용했는지 확인하기 어렵다.

Supabase의 API·DB 포트 자동 선택은 별도의 로컬 인프라 규칙이므로 이번 작업에서는 변경하지 않는다. 이번 컨벤션은 Next.js 개발·운영 서버의 HTTP 포트에만 적용한다.

## 범위

### 포함

- `mydocs/manual/task_workflow_guide.md`에 `10000 + 타스크 번호` 포트 공식과 검증 기록 규칙 추가
- `mydocs/skills/task-start/SKILL.md`에 타스크 시작 후 서버 검증 시 사용할 포트 규칙 추가
- `README.md`의 로컬 실행·검증 안내에 타스크별 포트 사용 방법 추가
- `pnpm dev -p {포트}`, `pnpm start -p {포트}` 실행 형식과 포트 점유·종료 기록 기준 정리
- 관련 문서에서 Next.js 포트와 Supabase 포트의 적용 범위 구분

### 제외

- Next.js 애플리케이션 기능 및 런타임 코드 변경
- Supabase API·DB 포트 자동 선택 규칙 변경
- 포트를 자동 계산하거나 서버를 자동 실행하는 새 스크립트 도입
- 기존 타스크의 검증 결과와 보고서 일괄 수정
- `task-register` 스킬의 이슈 등록 절차 변경

## 설계 방향

- 포트는 GitHub Issue 번호 `N`에 대해 `10000 + N`으로 계산하며, `pnpm dev -p {포트}`와 `pnpm start -p {포트}`에 명시적으로 전달한다.
- 포트가 이미 사용 중이면 임의의 다른 포트로 조용히 전환하지 않고, 점유 프로세스를 확인·종료하거나 충돌 사실을 보고한 뒤 검증을 진행하지 않는다.
- 서버를 시작한 단계 보고서와 최종 검증 기록에는 타스크 번호와 계산된 포트를 함께 남긴다.
- 사용자가 직접 참조하는 로컬 실행 명령은 `README.md`에, Hyper-Waterfall 작업 절차는 `mydocs/manual/`과 `mydocs/skills/`에 둔다. 실행 자동화는 범위에 포함하지 않는다.

## 문서 위치 판단

이번 task는 제품 기능 문서가 아니라 개발자·기여자 실행 안내와 내부 에이전트 작업 절차를 갱신한다. 저장소의 기존 로컬 실행 진입점인 `README.md`에는 짧은 사용법을 두고, 상세한 타스크 규칙은 `mydocs/`에 둔다. `docs/` 등 별도의 제품 공식 문서 루트는 새로 선택하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` | 기여자·개발자 실행 안내 | 개발자/기여자 | `README.md` | `mydocs/manual/` | 현재 `pnpm dev`, `pnpm start`의 공개 진입점이며 타스크별 실행 예시를 짧게 안내한다. |
| `mydocs/manual/task_workflow_guide.md` | 운영 매뉴얼 | 내부 작업자/에이전트 | `mydocs/manual/` | `README.md` | 타스크 번호, 검증, 보고 절차의 진실 원천이다. |
| `mydocs/skills/task-start/SKILL.md` | Agent Skill | Codex/Claude Code | `mydocs/skills/` | `mydocs/manual/` | 이슈 번호를 확보한 뒤 실행하는 정형 절차에 포트 규칙을 연결한다. |

## 예상 변경 파일

신규:

- 없음

수정:

- `README.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/skills/task-start/SKILL.md`

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_82.md`
- `mydocs/plans/task_82_impl.md`
- `mydocs/working/task_82_stage{N}.md`
- `mydocs/report/task_82_report.md`

## 잠정 단계

- **Stage 1 — 타스크별 포트 규칙 문서화**
  - `README.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/skills/task-start/SKILL.md`에 공식·명령 형식·기록 기준을 반영한다.
  - 기존 Supabase 포트 안내와 충돌하지 않는지 확인한다.
- **Stage 2 — 개발·운영 서버 명령 검증**
  - 실제 타스크 포트로 `pnpm dev -p {포트}`와 `pnpm start -p {포트}`를 실행해 Next.js가 지정 포트에서 수신하는지 확인한다.
  - 검증용 서버를 종료하고 점유 프로세스가 남지 않았는지 확인한다.
- **Stage 3 — 문서 일관성·통합 검증**
  - 저장소 전체의 로컬 실행·검증 안내를 검색해 기존 규칙과 모순되는 내용을 정리한다.
  - 문서 변경을 검증하고 단계 보고서와 최종 보고서에 포트 규칙 적용 결과를 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n "10000|pnpm dev -p|pnpm start -p" README.md mydocs/manual mydocs/skills`
  - 문서에서 Next.js 포트와 Supabase 포트의 적용 대상이 분리되어 있는지 수동 확인
- Stage 2
  - `pnpm dev -p {10000 + 타스크 번호}` 실행 후 지정 포트의 HTTP 응답과 로그 확인
  - `pnpm build` 후 `pnpm start -p {10000 + 타스크 번호}` 실행 후 동일 포트 수신 확인
  - 검증 종료 후 서버 프로세스와 포트 점유 상태 확인
- Stage 3
  - `rg -n "pnpm dev|pnpm start|port|포트" README.md mydocs .github package.json`
  - `git diff --check`
  - `git status --short`

### 통합 검증

- 공식이 `10000 + N`으로 일관되게 표현된다.
- `pnpm dev -p {포트}`와 `pnpm start -p {포트}`가 동일한 타스크별 포트를 사용한다.
- 관련 문서에 기존 실행 절차와 모순되는 Next.js 포트 안내가 없다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **포트 점유**: 계산된 포트가 다른 프로세스에 점유되면 서버가 다른 포트로 바뀌거나 시작에 실패할 수 있다. 점유 상태를 확인하고 임의의 대체 포트를 사용하지 않으며, 충돌을 검증 기록에 남긴다.
- **유효 포트 범위**: 매우 큰 Issue 번호에서는 `10000 + N`이 TCP 포트 상한을 넘을 수 있다. 실제 적용 전에 유효 범위를 확인하고, 범위를 벗어나면 작업지시자에게 예외 규칙을 승인받는다.
- **문서 중복**: README, 운영 매뉴얼, Skill의 표현이 달라질 수 있다. Stage 3에서 공식·명령·적용 범위를 함께 검색해 일관성을 확인한다.

## 승인 요청 사항

- 타스크별 Next.js 테스트 포트를 `10000 + GitHub Issue 번호`로 계산하는 방향
- `pnpm dev -p {포트}`와 `pnpm start -p {포트}`를 사용하는 실행 형식
- 포트 충돌 시 임의의 포트로 전환하지 않고 충돌을 해결·보고하는 규칙
- 변경 대상 문서를 `README.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/skills/task-start/SKILL.md`로 두는 범위

승인되면 `task_82_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
