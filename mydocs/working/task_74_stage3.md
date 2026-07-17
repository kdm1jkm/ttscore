# Task #74 Stage 3 완료보고서 — 비영속 병렬 실행 안내와 회귀 검증

GitHub Issue: [#74](https://github.com/kdm1jkm/ttscore/issues/74)
구현계획서: [`task_74_impl.md`](../plans/task_74_impl.md)
Stage: 3

## 단계 목적

README의 기존 로컬 DB 보존·공유 볼륨 안내를 실제 구현된 tmpfs 비영속 정책으로 교체하고, worktree마다 고유 `-p ttscore-supabase-{N}` 프로젝트명과 독립 `.env.local`을 사용하는 병렬 실행 절차를 안내한다. 전체 자동 검증과 최종 Supabase 기동·계약·종료를 다시 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `README.md` | 고유 프로젝트명의 `up/down`, worktree별 환경·포트, tmpfs 데이터 폐기, 환경 재생성 절차 안내 |
| `mydocs/working/task_74_stage3.md` | 사용자 안내 변경과 전체 회귀·최종 실환경 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

README의 `로컬 실행` 섹션 중 기존 named volume 데이터 보존, `down --volumes` 초기화, worktree 간 프로젝트·DB 공유 설명만 교체했다. 프로젝트 개요, 호스팅 Supabase, 실행·검증, 데이터·실시간 처리, 사용 흐름 본문은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
pnpm lint
pnpm test
pnpm supabase:up -- -p ttscore-supabase-74
pnpm supabase:verify
pnpm supabase:down -- -p ttscore-supabase-74
docker compose ls --format json
docker volume ls --format '{{.Name}}'
rg -n "down --volumes|데이터는 보존|DB 볼륨을 공유|supabase-db" README.md
git diff --check
git status --short
```

결과:

- OK — `pnpm lint`가 204개 파일을 검사해 오류 없이 통과했다.
- OK — `pnpm test`의 전체 221개 테스트가 모두 통과했다.
- OK — `pnpm supabase:up -- -p ttscore-supabase-74`에서 DB·Auth·REST·Realtime·Kong이 healthy, migration이 exit code 0으로 완료됐다.
- OK — JSONB 호환, CAS, anonymous Auth, REST, private Realtime 전체 계약 검증이 통과했다.
- OK — 같은 프로젝트명으로 `down`한 뒤 Task #74의 컨테이너·네트워크가 남지 않았다.
- OK — README에 기존 데이터 보존, `down --volumes`, 공유 DB volume 안내가 남지 않았다.
- OK — README의 `up/down` 예시는 모두 `-p ttscore-supabase-1`을 같은 값으로 사용하고 양의 정수 `{N}` 규칙을 설명한다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 보류 — Docker에는 `f824` worktree가 사용하는 기존 `ttscore-supabase` 프로젝트와 `ttscore-supabase_supabase-db`가 남아 있다. Task #74 자원이 아니므로 변경하지 않았다.

## 잔여 위험

- Issue #74에 포함된 기존 `ttscore-supabase_supabase-db` 1회 정리는 다른 worktree의 실제 점유로 아직 수행하지 못했다. 해당 프로젝트 사용 종료 확인 전에는 삭제할 수 없다.
- 사용자가 서로 다른 worktree에서 같은 `{N}` 또는 같은 호스트 포트를 선택하면 병렬 실행이 충돌한다. README의 고유 번호와 worktree별 환경 생성 규칙을 따라야 한다.

## 다음 단계 영향

- 3개 구현 Stage는 완료됐다.
- Stage 3 보고 후 작업지시자가 레거시 `f824` 프로젝트의 `ttscore-supabase_supabase-db` 1회 정리를 Task #74 최종 범위에서 제외하고 진행하도록 승인했다.
- 따라서 다른 worktree 자원을 변경하지 않고 최종 결과보고서와 PR 게시 절차로 진행한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 검토한다.
- 작업지시자의 후속 승인에 따라 레거시 볼륨 정리를 제외하고 최종 절차로 진행한다.
