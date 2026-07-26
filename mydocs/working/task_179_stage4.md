# 단계 보고서 — Task #179 Stage 4 두 브라우저와 통합 검증

GitHub Issue: [#179](https://github.com/kdm1jkm/ttscore/issues/179)
구현계획서: [`task_179_impl.md`](../plans/task_179_impl.md)
Stage: 4

## 단계 목적

Stage 1~3에서 구현한 polling 정책, 제한된 Realtime 재구독, revision 수렴, 사용자 안내가 전체 회귀 검증과 실제 browser transport 조건에서 함께 동작하는지 확인한다. 정상 연결, WebSocket 차단, DB polling 수렴, 정상 transport 복구, production server·Supabase·브라우저 자원 cleanup을 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_179_stage4.md` | 전체 자동 검증, 두 browser context smoke, 환경 이슈 분리, cleanup 결과 기록 |

Stage 4에서 제품 소스 보정은 필요하지 않았다. 검증용 CDP 스크립트와 Edge profile은 시각화 임시 루트에서 사용한 뒤 삭제했으며 저장소와 최종 산출물에 포함하지 않았다.

## 본문 변경 정도 / 본문 무손실 여부

검증·보고서 작업으로 제품 코드와 기존 문서 본문은 변경하지 않았다. 브라우저 smoke는 합성 경기방과 익명 세션만 사용했으며 운영 환경, 운영 secret, 운영 데이터에 접근하지 않았다.

`security-review` 기준으로 보고서에는 public local origin, 정책 시간, pass/fail, 수렴 시간만 기록한다. 검증 중 local Compose 로그에 표시된 합성 access code·room UUID·request id는 본 보고서와 최종 보고서에 복제하지 않는다. token, publishable key 원문, secret key, JWT는 출력·기록하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
pnpm local:final -- 179
# 첫 실행 환경 경계 확인 뒤 생성된 .env.local을 사용해 재build
pnpm build
docker compose -p ttscore-local-final-179 --env-file .env.local up -d
pnpm start -p 10179
# 격리 Edge browser contexts: 정상 / WebSocket 차단 / 정상 복구 smoke
docker compose -p ttscore-local-final-179 --env-file .env.local down --remove-orphans
git diff --check
git status --short
```

결과:

- OK — `pnpm lint`: Biome 307 files, 0 error.
- OK — `pnpm test`: 84 suites, 504 tests, 504 pass, 0 fail.
- OK — `pnpm build`: Next.js 16.2.10 compile, TypeScript, page data, static page 생성 통과.
- OK — 포트 `10179` 사전 점유 없음, Docker Server `29.6.1`, production `/health` HTTP 200.
- OK — 정상 browser context의 경기방 화면에는 연결 불안정 안내가 표시되지 않았다.
- OK — WebSocket 생성만 차단하고 HTTP/RSC를 유지한 독립 context는 `연결이 불안정해 업데이트가 늦을 수 있습니다.` 안내로 전환했다. 사용자 문구에 개발 구현 용어와 raw status는 표시되지 않았다.
- OK — 정상 context에서 상세 점수를 `0 → 1`로 저장한 뒤 WebSocket 차단 context의 match 화면이 DB polling으로 11,293ms 안에 `1`로 수렴했다. 승인 정책의 최대 foreground jitter tick 12초 이내다.
- OK — 차단 script가 없는 새 정상 context에서 안내가 없고 DB의 최신 점수 `1`을 표시했다.
- OK — 정상 context에서 다음 점수 `1 → 2` 저장 후 새 정상 context가 Realtime으로 213ms 안에 `2`를 표시했다.
- OK — retry 한도 2분과 `exhausted` 상태는 fake clock lifecycle test로 검증했으며 browser에서 실제 2분을 기다리지 않았다.
- OK — `git diff --check`: whitespace 오류 없음.
- OK — 최종 cleanup: app port `10179` listener 0, Edge debugging port `9333` listener 0, `ttscore-local-final-179` Compose project 0, 임시 Edge profile·smoke script 없음.
- OK — `git status --short`: Stage 4 보고서 작성 전 tracked/untracked 저장소 변경 없음.

### 검증 환경 경계와 복구

- in-app Browser 스킬의 Node-backed 연결은 kernel asset 경로 오류로 초기화되지 않았다. 같은 로컬 Edge 엔진을 headless CDP의 격리 browser contexts로 제어해 두 세션 UI smoke를 대체했다.
- `pnpm local:final -- 179` 첫 실행은 `.env.local` 생성 전에 build하는 현재 스크립트 순서 때문에, 이 worktree의 첫 실행 browser bundle에 공개 Supabase URL/key가 포함되지 않았다. 이 상태에서는 정상 context도 getClient 단계에서 retrying으로 전환했으며 WebSocket 요청 자체가 생성되지 않았다.
- 위 현상은 Task #179 제품 코드 실패가 아니라 검증 runner의 build/env 순서 경계로 분리했다. 첫 실행을 종료하고 Compose를 정리한 뒤, 생성된 `.env.local`을 읽는 `pnpm build`를 다시 수행하고 같은 Compose project와 `pnpm start -p 10179`를 올려 최종 smoke를 통과했다.
- `local:final` build/env 순서는 기존 테스트가 의도적으로 고정한 계약이므로 Task #179 범위에서 변경하지 않았다. 별도 개선이 필요하면 후속 이슈로 다룬다.

## 잔여 위험

- production network jitter, 장시간 background tab throttling, 실제 모바일 절전 복귀는 로컬 headless Edge smoke 범위 밖이다. visible 복귀 즉시 refresh와 fake timer 검증으로 동작 계약을 방어한다.
- local-final 첫 실행의 공개 env build 순서는 새 worktree에서 browser Realtime smoke를 오판할 수 있다. Task #179 제품 범위 밖의 검증 runner 위험으로 남긴다.
- 최대 retry window 2분은 자동 fake clock으로 검증했으며 실제 browser wall-clock 2분 smoke는 수행하지 않았다.

## 다음 단계 영향

- 모든 구현 Stage가 완료됐고 자동·browser 검증이 통과했다.
- 최종 결과보고서는 Stage 1~4 산출물, 정책 값, 504 tests, polling 11.293초, Realtime 213ms, cleanup 결과, local-final 환경 한계를 요약한다.
- 작업지시자의 승인 범위는 최종보고서까지이므로 최종보고서 작성·커밋 후 PR 게시 전에 멈춘다.

## 승인 요청

- 작업지시자가 최종보고서까지 사전 승인했으므로 Stage 4 보고서를 커밋한 뒤 `task-final-report` 절차의 최종 결과보고서 작성·최종 검증까지 진행한다. Open PR 게시와 merge는 수행하지 않는다.
