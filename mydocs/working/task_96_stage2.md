# Task #96 Stage 2 — `devup` 개발 실행과 cleanup

GitHub Issue: [#96](https://github.com/kdm1jkm/ttscore/issues/96)
구현계획서: [`task_96_impl.md`](../plans/task_96_impl.md)
Stage: 2

## 단계 목적

`pnpm devup`이 사용자 입력 없이 실행별 랜덤 project·동적 포트·임시 env를 사용해
Supabase Compose와 host Next 개발 서버를 하나의 lifecycle로 실행하는지 검증했다.
Compose 기동 실패, host 실패, Ctrl-C가 모두 cleanup으로 이어지는 공통 runner 계약도
단위 테스트로 보강했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-up.mjs` | CLI mode parsing 실패를 정상 catch chain으로 전달해 사용자에게 usage를 표시하도록 보정 |
| `tests/local-up.test.ts` | dev 실행 순서, Compose 실패, host 실패, Ctrl-C 및 cleanup 테스트 추가 |
| `mydocs/working/task_96_stage2.md` | Stage 2 결과와 수동 검증 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 Stage이므로 문서 본문 무손실 검토 대상은 없다. 기존 prod runner와 공통
Compose/cleanup 계약은 유지하고 dev mode의 실행 순서와 실패 경계를 테스트로 확장했다.

## 검증 결과

실행 명령:

```bash
node --test tests/local-up.test.ts
pnpm devup
# HTTP 200 확인 후 실행 종료 및 cleanup
docker compose ls --format json
```

결과:

- OK — `tests/local-up.test.ts` 9개가 모두 통과했다.
- OK — `pnpm devup`이 매 실행 생성한 project
  `ttscore-dev-a1e0691c7f4f82fb`를 healthy 상태로 기동했다.
- OK — host Next 개발 서버 `http://127.0.0.1:3000/`가 HTTP 200을 반환했다.
- OK — 검증 종료 후 해당 project의 container/network, 임시 env 디렉터리와 HTTP
  server가 사라졌다.
- OK — `docker compose ls`에는 다른 worktree가 소유한
  `ttscore-supabase-1`만 남았고, 이번 task의 project는 남지 않았다.
- 제한 — 실행 셸의 terminate가 Windows child에 Ctrl-C를 전달하지 않아 수동 검증의
  최종 `down`은 확인된 동일 project명으로 별도 실행했다. Ctrl-C 자체의 runner
  cleanup 동작은 단위 테스트에서 검증했다.
- OK — 검증 과정에서 현재 worktree 외의 process나 Compose project는 종료하지 않았다.

## 잔여 위험

- Windows 터미널 종류에 따라 pnpm wrapper를 통한 Ctrl-C 전파가 달라질 수 있다. 공통
  runner의 signal 단위 테스트는 통과했지만, 실제 interactive terminal에서의 신호
  전달은 Stage 4 최종 수동 검증에서 다시 확인한다.
- 동적 port probe 직후 선점되는 경쟁 조건은 실제 실행 실패 시 명확히 보고하는 현재
  경계를 유지한다.

## 다음 단계 영향

- Stage 3은 동일 runner의 prod 경로를 실제 `pnpm produp`으로 확인하고, `local:final`과
  `supabase:up/down`의 타스크 번호·Compose `-p` 호환성을 정리한다.
- 이번 Stage에서 생성된 `node_modules`와 `.next`는 무시 파일이며 Git 변경에 포함하지
  않는다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다.
