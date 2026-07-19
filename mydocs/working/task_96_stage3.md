# Task #96 Stage 3 — `produp` 운영 실행과 에이전트 호환성

GitHub Issue: [#96](https://github.com/kdm1jkm/ttscore/issues/96)
구현계획서: [`task_96_impl.md`](../plans/task_96_impl.md)
Stage: 3

## 단계 목적

production build/start lifecycle을 실제 `pnpm produp`으로 확인하고, 기존 에이전트
검증 계약을 단일 `docker-compose.yml` 기준으로 유지했다. `local:final`은 더 이상
`docker-compose.local-final.yml` overlay를 명령에 포함하지 않으며, Issue 번호 기반
app port `10000 + N`과 Compose project `-p` 입력 순서를 계속 사용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-final.mjs` | overlay `-f` 인자를 제거하고 base Compose 하나를 사용하며 공통 `runCommand`를 재사용 |
| `tests/local-final.test.ts` | `local:final` Compose up/down이 단일 파일과 타스크 project `-p`를 사용하는지 갱신 |
| `tests/docker-local-final.test.ts` | overlay 대신 base Compose의 host app Auth port와 Docker app image 부재를 검증 |
| `mydocs/working/task_96_stage3.md` | Stage 3 결과와 수동 검증 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 Stage이므로 문서 본문 무손실 검토 대상은 없다. `local:final`의 task number
파싱, `10000 + N` 계산, build/env/Compose/start/cleanup 순서는 유지하고 Compose
파일 목록만 단일 `docker-compose.yml`로 줄였다. `scripts/local-supabase.mjs`의
명시적 `-p ttscore-supabase-{N}` 계약은 수정하지 않고 회귀 테스트로 확인했다.

## 검증 결과

실행 명령:

```bash
node --test tests/local-up.test.ts tests/local-final.test.ts tests/local-supabase.test.ts tests/docker-local-final.test.ts
pnpm build
pnpm produp
pnpm dev -p 10096
pnpm start -p 10096
docker compose ls --format json
git diff --check
```

결과:

- OK — 관련 Node 테스트 24개가 모두 통과했다.
- OK — `pnpm build`가 Next.js 16.2.10 production build와 TypeScript 검사를 통과했다.
- OK — `pnpm produp`이 매 실행 생성한 project
  `ttscore-prod-fe7eb21f4e939f84`를 healthy로 기동하고 host production 서버 HTTP 200을
  반환했다.
- OK — `pnpm dev -p 10096`이 HTTP 200을 반환했다.
- OK — `pnpm start -p 10096`이 HTTP 200을 반환했다.
- OK — 10096 검증 후 해당 host process가 종료되고 포트가 해제됐다.
- OK — 최종 `docker compose ls`에는 다른 worktree가 소유한
  `ttscore-supabase-1`만 남았으며 이번 task의 production project는 남지 않았다.
- OK — worktree `.env.local`은 존재하지 않는다. 사용자용 실행 env는 임시 디렉터리에서
  생성·삭제됐다.
- 제한 — 이 실행 환경의 terminate가 Windows pnpm child에 항상 Ctrl-C를 전달하지 않아
  실제 long-running 검증의 최종 Compose `down`은 확인된 동일 project명으로 별도
  실행했다. runner의 실패·Ctrl-C cleanup은 자동 테스트에서 검증했다.
- OK — 기존 `10000 + N` 정책의 Task #96 포트 `10096`과 `supabase:up/down`의 numeric
  `-p` 검증은 유지됐다.

## 잔여 위험

- `docker-compose.local-final.yml` 파일 자체와 README의 기존 final flow 설명은 Stage 4
  에서 단일 Compose 기준으로 정리하고 삭제 여부를 확정한다.
- Windows interactive terminal에서 pnpm wrapper가 Ctrl-C를 전달하는 동작은 자동 테스트와
  수동 process cleanup으로 간접 검증했으므로 Stage 4에서 최종 확인한다.

## 다음 단계 영향

- Stage 4는 README를 `devup`·`produp` 사용자 계약 중심으로 갱신하고, overlay 파일과
  잔여 참조를 정리한다.
- Stage 4 통합 검증에서 전체 `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm verify`와
  최종 Docker 상태를 확인한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4로 진행한다.
