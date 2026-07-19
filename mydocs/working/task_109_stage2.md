# 단계 보고서

GitHub Issue: [#109](https://github.com/kdm1jkm/ttscore/issues/109)
구현계획서: [`task_109_impl.md`](../plans/task_109_impl.md)
Stage: 2

## 단계 목적

68개 테스트 파일을 관심사별 하위 디렉터리로 이동하고, 대상이 모호한 파일명을 기능이 드러나는 이름으로 정비한다. 이동으로 발생하는 상대 import·fixture·workflow·공식 문서 경로를 갱신하고, 재귀 테스트 실행으로 전체 테스트가 계속 발견되는지 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/architecture/` | architecture boundary와 client component boundary 테스트 2개를 이동했다. |
| `tests/domain/room/` | 경기방 도메인·문서·이벤트·권한·순위·실시간 관련 테스트를 이동했다. |
| `tests/domain/match/` | 경기 입력·점수·세트·표시·승자 전용 관련 테스트를 이동했다. |
| `tests/domain/tournament/` | `tournament.test.ts`를 이동했다. |
| `tests/integration/local/` | local env, Docker local flow, port selection, local Supabase 테스트를 이동했다. |
| `tests/integration/supabase/` | realtime publish, migration, schema, deploy workflow 테스트를 이동했다. |
| `tests/http/` | CSP, health route, origin, request origin, rate limit 테스트를 이동하고 일부 파일명을 구체화했다. |
| `tests/ui/` | 색상·문구·접근 UI·share URL·tabs·view preferences·fullscreen·UX 테스트를 이동했다. |
| `tests/lib/` | ID, JSON, 숫자 유틸리티 테스트를 이동하고 파일명을 구체화했다. |
| `tests/deployment/` | 배포 문서·Compose·환경 예시·Next 설정 테스트를 이동하고 파일명을 구체화했다. |
| `package.json` | `tests/**/*.test.ts` 재귀 glob을 `test` 명령에 적용했다. |
| `.github/workflows/deploy-supabase.yml` | Supabase 테스트의 새 경로를 반영했다. |
| `docs/architecture.md` | architecture boundary 테스트의 새 경로를 반영했다. |
| `docs/testing.md` | 구현된 재귀 테스트 실행 상태에 맞게 설명을 갱신했다. |
| `mydocs/working/task_109_stage2.md` | Stage 2 변경과 검증 결과를 기록한다. |

파일명 정비 예시는 다음과 같다.

- `csp.test.ts` → `content-security-policy.test.ts`
- `origin.test.ts` → `websocket-origin.test.ts`
- `ids.test.ts` → `room-code-identifiers.test.ts`
- `json.test.ts` → `json-parsing.test.ts`
- `numbers.test.ts` → `number-normalization.test.ts`
- `env-example.test.ts` → `environment-example.test.ts`

## 본문 변경 정도 / 본문 무손실 여부

테스트 파일은 이동·이름 변경과 상대 import·fixture 경로 보정만 수행했다. 테스트 assertion, 테스트명, fixture 값, mock 동작, 실행 범위는 변경하지 않았다. 경로 길이 증가로 Biome이 요구한 3개 파일의 import·URL 줄바꿈만 formatter로 보정했다.

`package.json`, workflow, `docs/architecture.md`, `docs/testing.md`는 이동된 파일을 계속 실행·참조하도록 경로와 실행 패턴만 갱신했다. 제품 코드와 테스트 동작은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm test
pnpm lint
node --env-file-if-exists=.env --test "tests/integration/supabase/**/*.test.ts"
rg --files tests | Sort-Object
rg -n "tests/.*\.test\.ts|tests/\*\.test\.ts" package.json .github docs
git diff --check
```

결과:

- `pnpm test`: OK — 총 298개, 통과 298개, 실패 0개.
- `pnpm lint`: OK — Biome이 218개 파일을 검사했고 오류가 없다. 최초 실행에서 경로 길이로 인한 3개 포맷 차이를 확인해 formatter 적용 후 재실행했다.
- Supabase 직접 실행: OK — 총 27개, 통과 27개, 실패 0개.
- `rg --files tests | Sort-Object`: OK — 68개 파일이 하위 디렉터리에 있고 `tests/` 루트에는 테스트 파일이 없다.
- 파일 수 확인: OK — 전체 68개, root 0개.
- stale 경로 검색: OK — 기존 root 테스트 경로와 이전 상대 import 패턴이 남아 있지 않다.
- `git diff --check`: OK — 경고 없음.

## 잔여 위험

- 테스트명은 아직 Stage 3에서 구조화할 예정이므로 파일 이동만으로 `describe`·`test` 계층이 완성된 상태는 아니다.
- coverage 실행 명령과 CI 임계값은 Stage 4에서 추가할 예정이다.
- GitHub Actions를 실제 원격에서 실행한 것이 아니라 workflow 파일의 경로와 정적 참조를 검증했다.
- 실행 시 `.env not found. Continuing without it.` 경고가 출력되지만, 현재 테스트와 Supabase 계약 테스트는 환경파일 없이 모두 통과했다.
- 작업 중 `origin/main`이 전진했으며, 최종 게시 전 최신 기준 rebase에서 반영한다.

## 다음 단계 영향

- Stage 3은 현재 새 경로를 기준으로 `describe`·`test`명을 구조화한다.
- Stage 3은 이번 단계에서 변경하지 않은 assertion과 test 실행 결과를 보존해야 한다.
- 이후 coverage·CI 명령은 `package.json`의 `tests/**/*.test.ts` 재귀 실행 범위를 기준으로 구성한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 테스트명 구조화로 진행한다.
