# Task #58 Stage 3 완료보고서 — 로컬 Supabase 초기화 검증과 안내 갱신

GitHub Issue: [#58](https://github.com/kdm1jkm/ttscore/issues/58)
구현계획서: [`task_58_impl.md`](../plans/task_58_impl.md)
Stage: 3

## 단계 목적

비밀번호가 불일치하던 기존 `ttscore-supabase` DB 볼륨을 승인된 범위에서 정확히 한 번 초기화하고, Stage 1·2에서 구현한 자동 포트 선택과 환경파일 생성 결과로 실제 로컬 Supabase 스택을 기동·검증했다. 재실행이 파일이나 볼륨을 자동 변경하지 않는지 확인하고, 검증된 사용법과 데이터 삭제 경계를 README에 반영했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `README.md` | 자동 포트 선택·확인 위치, 기존 파일 보호, `--force`의 비밀값 교체, 명시적 볼륨 초기화와 worktree 공유 주의 추가 |
| `mydocs/working/task_58_stage3.md` | Docker 점유 판단, 1회 초기화, 실제 기동·재실행 안전성·전체 검증 결과 기록 |
| `.env.local` | API `8000`, DB `54366`과 새 로컬 전용 비밀값 생성. Git 제외 상태로 커밋하지 않음 |
| `ttscore-supabase_supabase-db` | 기존 불일치 볼륨 삭제 후 새 환경으로 재생성. 컨테이너 종료 뒤에도 보존 |

## 본문 변경 정도 / 본문 무손실 여부

README의 기존 로컬 실행 명령과 `supabase:down` 데이터 보존 설명은 유지했다. 고정 포트 문장만 실제 자동 선택 동작으로 교체하고, 기존 파일 보호와 의도적 초기화 절차를 바로 아래에 추가했다. 호스팅 Supabase, 실행, 검증, 데이터 처리와 사용 흐름 본문은 수정하지 않았다.

제품 코드와 Docker Compose 설정은 Stage 3에서 수정하지 않았다. 로컬 `.env.local`과 DB 볼륨은 검증 환경 산출물이며 Git에서 제외된다. `security-review` 기준에 따라 비밀값은 파일에만 보관하고, 명령 출력·README·단계 보고서에는 URL과 포트만 기록했다.

## 검증 결과

실행 명령:

```powershell
docker compose ls --format json
docker ps -a --filter label=com.docker.compose.project=ttscore-supabase --format "{{json .}}"
docker volume ls --filter label=com.docker.compose.project=ttscore-supabase --format "{{json .}}"
docker compose --project-name ttscore-supabase --env-file 'C:\Users\kdm1j\.codex\worktrees\80df\ttscore\.env.local' down --volumes --remove-orphans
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
git check-ignore .env.local
git diff --check
git status --short
```

결과:

- OK — 점유 확인: Task #50은 Stage 3까지 완료·커밋하고 최종 보고 승인을 기다리는 idle 상태였다. 해당 작업에서 사용자가 기존 볼륨 삭제를 허용하고 환경 정상화를 Task #58로 분리한 기록을 확인했다.
- OK — 삭제 대상 제한: Docker label로 `ttscore-supabase` 컨테이너 6개, 전용 네트워크와 `ttscore-supabase_supabase-db` 볼륨 하나를 확인했다. 다른 Docker 프로젝트와 볼륨은 변경하지 않았다.
- OK — 1회 초기화: 기존 컨테이너·네트워크·볼륨을 제거한 뒤 대상 이름이 모두 사라졌음을 확인했다.
- OK — `pnpm env:local`: `.env.local`을 새로 만들고 API `8000`, DB `54366`을 기록했다. `NEXT_PUBLIC_SUPABASE_URL`도 `http://127.0.0.1:8000`으로 API 포트와 일치했다.
- OK — 예약·점유 회피: Windows 예약 범위는 `54266–54365`를 포함했고 선택 DB 포트 `54366`은 범위 밖이었다. 생성 직후 API `8000`과 DB `54366` 모두 실제 loopback 바인딩 가능 상태였다.
- OK — `pnpm supabase:up`: 새 네트워크·DB 볼륨과 컨테이너를 만들었고 DB·Auth·REST·Realtime·Kong이 모두 healthy, migration은 exit code 0으로 완료됐다. 비밀번호 불일치 재시작이 없었다.
- OK — `pnpm supabase:verify`: JSONB v1 호환·v2 단일 쓰기, stable UUID, CAS retry, atomic Broadcast RPC, anonymous auth와 receive-only Realtime 검증이 통과했다.
- OK — 재실행 안전성: 두 번째 `pnpm env:local`은 `.env.local already exists. Use --force to replace it.`로 의도대로 종료했다. Docker 삭제 명령은 실행되지 않았고 볼륨 생성 시점 `2026-07-17T12:47:07Z`가 전후 동일했다.
- OK — `pnpm lint`: Biome가 202개 파일을 검사했고 오류나 자동 수정이 없었다.
- OK — `pnpm test`: 전체 테스트 216개 통과, 실패·취소·건너뜀 0개.
- OK — 종료 상태: `pnpm supabase:down` 뒤 `docker compose ls --format json`은 `[]`였고 실행 컨테이너·네트워크는 남지 않았다. 새 DB 볼륨 `ttscore-supabase_supabase-db`와 생성 시점은 보존됐다.
- OK — 비밀 관리: `.env.local`은 `git check-ignore`로 Git 제외를 확인했고 `git status`에 나타나지 않았다. 비밀값은 검증 출력과 문서에 기록하지 않았다.
- OK — `git diff --check`: 공백 오류 없이 통과했고 의도한 저장소 변경은 README와 이 단계 보고서뿐이다.

## 잔여 위험

- 포트 확인과 Docker 기동 사이의 짧은 경쟁 가능성은 남아 있다. 실제 기동이 실패하면 원인을 확인하고 사용자가 명시적으로 환경 재생성 여부를 결정해야 하며 자동 데이터 삭제는 수행하지 않는다.
- 여러 worktree가 고정된 `ttscore-supabase` 프로젝트와 볼륨을 공유한다. 서로 다른 `.env.local`로 번갈아 기동하면 비밀번호 불일치가 재발할 수 있어 README에 한 환경만 사용하도록 명시했다.
- 새 DB 볼륨은 이 Task #58 worktree의 `.env.local` 비밀번호에 대응한다. 다른 worktree에서 스택을 기동하려면 같은 환경파일을 사용하거나 로컬 데이터를 버리는 명시적 초기화가 필요하다.
- Windows의 파일 mode는 Unix ACL과 동일하지 않다. `.env.local`의 Git 제외, 로컬 전용 위치와 비밀 미출력 경계를 계속 유지해야 한다.

## 다음 단계 영향

- 계획된 Stage 1~3이 모두 완료됐다. 다음 단계는 최종 결과보고서 작성, 오늘할일 완료 처리, 최신 `origin/main` rebase·통합 재검증과 PR 게시다.
- 최종 통합 검증에서 로컬 Supabase가 필요하면 현재 `.env.local`과 보존된 새 DB 볼륨을 사용하고, 검증 뒤 `pnpm supabase:down`으로 컨테이너를 종료해야 한다.
- 최종 보고와 PR 게시 전에는 `task-final-report` 스킬을 호출하고 별도 승인을 받아야 한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 최종 결과보고서와 PR 게시 단계로 진행한다.
