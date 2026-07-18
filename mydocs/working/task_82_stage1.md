# Task #82 Stage 1 완료 보고서 — 타스크별 포트 규칙 문서화

GitHub Issue: [#82](https://github.com/kdm1jkm/ttscore/issues/82)
구현계획서: [`task_82_impl.md`](../plans/task_82_impl.md)
Stage: 1

## 단계 목적

타스크별 Next.js 개발·운영 서버 검증에 사용할 `10000 + GitHub Issue 번호` 포트 규칙을
저장소 실행 안내, Hyper-Waterfall 작업 매뉴얼, `task-start` Skill에 동일하게 반영한다.
Next.js HTTP 포트와 Supabase API·DB 포트의 적용 범위를 분리하고, 검증 기록과 서버 종료
기준을 함께 명시한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `README.md` | 타스크 포트 공식, `pnpm dev -p {포트}`·`pnpm start -p {포트}` 실행 형식, 검증 기록·종료·충돌 기준을 로컬 실행 안내에 추가했다. |
| `mydocs/manual/task_workflow_guide.md` | 타스크 검증 서버 포트 절차와 Next.js·Supabase 포트의 적용 범위를 운영 매뉴얼에 추가했다. |
| `mydocs/skills/task-start/SKILL.md` | 이슈 번호 확보 후 포트 계산·명령 전달·기록 기준과 검증 항목을 Skill에 추가했다. |
| `mydocs/working/task_82_stage1.md` | Stage 1 구현·검증 결과와 다음 단계 영향을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

세 문서의 기존 본문은 삭제하거나 재작성하지 않았다. `README.md`의 실행 안내 뒤,
`task_workflow_guide.md`의 타스크 번호 관리 뒤, `task-start` Skill의 수행계획서 절차와
검증 목록에 필요한 규칙을 추가했다. 기존 Supabase 포트 안내는 그대로 유지했다.

## 검증 결과

실행 명령:

```powershell
rg -n -- "10000 \+|pnpm dev -p|pnpm start -p|포트 점유|포트.*기록|SUPABASE_API_PORT|SUPABASE_DB_PORT" README.md mydocs/manual/task_workflow_guide.md mydocs/skills/task-start/SKILL.md
git diff --check
```

결과:

- OK — 세 대상 문서에서 `10000 + N`, `pnpm dev -p {포트}`, `pnpm start -p {포트}`가 확인됐다.
- OK — README의 `SUPABASE_API_PORT`, `SUPABASE_DB_PORT` 안내가 유지됐고, 새 규칙이 Next.js HTTP 서버에만 적용됨을 명시했다.
- OK — 포트 점유 시 임의 전환 금지, 검증 포트 기록, 서버 종료 기준이 문서에 반영됐다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 실제 개발·운영 서버가 계산 포트에서 수신하는지는 아직 확인하지 않았다. Stage 2에서 Task #82의
  계산 포트 `10082`로 두 명령을 각각 실행하고 종료 상태까지 확인한다.
- 계산 포트가 다른 프로세스에 점유된 경우의 실제 운영체제 동작은 Stage 2에서 확인한다.

## 다음 단계 영향

- Stage 2는 승인 후 `pnpm dev -p 10082`와 `pnpm start -p 10082`를 별도 터미널에서 실행한다.
- 각 서버의 HTTP 응답, 로그 포트, 종료 후 잔여 수신 상태를 기록하며, 자동 포트 이동은 성공으로
  인정하지 않는다.

## 승인 요청

- Stage 1 산출물과 문서 검색·`git diff --check` 결과를 승인하면 Stage 2 개발·운영 서버 검증으로
  진행한다.
