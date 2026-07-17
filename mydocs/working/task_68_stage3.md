# Task #68 Stage 3 완료 보고서 — 통합·브라우저 검증

GitHub Issue: [#68](https://github.com/kdm1jkm/ttscore/issues/68)
구현계획서: [`task_68_impl.md`](../plans/task_68_impl.md)
Stage: 3

## 단계 목적

Stage 1의 세부 점수 기본 `0` 표시와 Stage 2의 입력·저장 경계를 최신 `origin/main` 기준에서 전체 자동 검증, Next.js 프로덕션 빌드, 비영속 로컬 Supabase와 실제 브라우저 시나리오로 통합 검증한다. 데스크톱과 모바일에서 기본 표시, 직접 수정 모달, 명시적 `0`, 삭제, 증감과 새로고침 복원을 확인하고 검증용 서비스를 종료한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_68_stage3.md` | 최신 main rebase, 전체 자동 검증, 비영속 Supabase, 데스크톱·모바일 브라우저 시나리오와 환경 정리 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

검증 단계이며 제품 소스와 테스트 본문은 추가로 수정하지 않았다. `local/task68`을 선행 Task #74·#73·#62가 반영된 `origin/main`에 rebase했고, `mydocs/orders/20260718.md`의 add/add·내용 충돌에서는 #74·#73·#62 완료 행과 #68 진행 행을 모두 보존했다. Stage 1·2의 점수 표시·저장 계약은 소스 충돌 없이 최신 구조에 재적용됐다.

## 검증 결과

실행 명령:

```powershell
corepack pnpm install --frozen-lockfile
pnpm test
pnpm lint
pnpm build
pnpm supabase:up -- -p ttscore-supabase-68
pnpm supabase:verify -- -p ttscore-supabase-68
pnpm supabase:down -- -p ttscore-supabase-68
git diff --check
git status --short
```

브라우저 시나리오:

1. 비영속 Supabase에 `Task 68 기본 0 검증` 방과 `Alpha`, `Beta` 참가자를 만들고 세부 점수 경기 화면에 진입했다.
2. 드래프트가 없는 최초 화면에서 `Alpha 점수 0`, `Beta 점수 0`이 시각 텍스트와 접근성 이름에 함께 표시되는지 확인했다.
3. 미입력 Alpha 점수 버튼을 열었을 때 직접 수정 모달의 표시값이 빈 상태인지 확인했다.
4. 모달에서 `0`을 직접 입력·적용한 뒤 다시 열어 명시적 `0`이 유지되는지 확인했다.
5. `모두 지우기`를 적용한 뒤 화면은 기본 `0`을 표시하면서 모달은 다시 빈 상태로 열리는지 확인했다.
6. 미입력 상태에서 `Alpha +`를 누르면 `0`을 기준으로 `1`이 되고, 새로고침 후 `Alpha 1`, `Beta 0`이 복원되는지 확인했다.
7. 320×800 viewport에서 두 점수 버튼과 빈 Beta 모달을 확인했다. 문서 너비는 320px로 수평 overflow가 없었고, 점수 버튼과 288×375px 모달이 viewport 안에 배치됐다.

결과:

- OK — lockfile 기준 의존성이 변경 없이 최신 상태였다.
- OK — `pnpm test` 전체 232건이 모두 통과했다.
- OK — `pnpm lint`가 200개 파일을 확인하고 수정 없이 통과했다.
- OK — `pnpm build`가 Next.js 16.2.10 컴파일, TypeScript 검사와 정적 페이지 생성을 통과했다.
- OK — `ttscore-supabase-68`의 DB·Auth·REST·Realtime·Kong이 healthy이고 migration이 완료됐다.
- OK — JSONB v1→v3 호환, v3 저장, CAS, atomic Broadcast RPC, anonymous auth와 receive-only Realtime 검증이 통과했다.
- OK — 기존 영속 `ttscore-supabase_supabase-db`를 제거했고, 검증 스택은 TTScore Docker volume을 생성하지 않았다.
- OK — 데스크톱과 320×800 모바일의 기본 `0`, 빈 모달, 명시적 `0`, 삭제, 증감과 새로고침 시나리오가 모두 통과했다.
- OK — 브라우저 콘솔 경고·오류가 없었다.
- OK — 검증 후 `ttscore-supabase-68` 프로젝트·volume과 3000번 개발 서버 listener가 모두 0건이었다. 다른 worktree의 `ttscore-supabase-67`은 건드리지 않았다.
- OK — 보고서 작성 전 `git diff --check`가 통과하고 작업 트리가 clean이었다.
- 참고 — 첫 `supabase:verify` 호출에서 선행 Task #74가 필수화한 프로젝트명을 누락해 사용법 오류가 발생했으며, 같은 프로젝트명 `ttscore-supabase-68`을 전달한 정식 검증은 통과했다.

## 잔여 위험

- 이 Stage는 한 브라우저 세션의 저장·새로고침을 수동 확인했다. 다중 세션 Realtime 수렴은 기존 자동 테스트와 `supabase:verify` 계약 검증으로 확인했으며 별도 두 브라우저 동시 조작은 수행하지 않았다.

## 다음 단계 영향

- 승인된 3개 Stage가 모두 완료됐다. Stage 3 승인 뒤 `task-final-report` 절차에서 최종 보고서, 오늘할일 완료 처리, 최신 main 기준 재검증과 PR 게시를 진행한다.
- 최종 절차 전까지 제품 소스의 추가 수정은 필요하지 않다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 `task-final-report` 절차로 최종 보고서와 PR 게시를 진행한다.
