# Task #145 Stage 4 보고서 - latency 검증과 아키텍처 정리

GitHub Issue: [#145](https://github.com/kdm1jkm/ttscore/issues/145)
구현계획서: [`task_145_impl.md`](../plans/task_145_impl.md)
Stage: 4

## 단계 목적

Stage 1~3 구현이 수용 기준을 만족하는지 전체 테스트, build, 로컬 두 세션 smoke로 검증하고, 세부 점수 local optimistic이 공식 Realtime 일관성 계약에 포함되도록 아키텍처 문서를 최소 수정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | 세부 점수 입력의 `clientMutationId`/`observedScore`/`delta`/`score` payload, origin local optimistic pending, server provisional echo dedupe, `clientMutationId` correlation-only 신뢰 경계를 Realtime 일관성 섹션에 반영했다. |
| `mydocs/working/task_145_stage4.md` | Stage 4 검증 결과, browser smoke latency, cleanup 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

문서 기존 Realtime 일관성 구조와 DB SOT 설명은 유지했다. 변경 범위는 세부 점수 origin client local optimistic layer와 mutation id correlation 경계를 보완하는 문장으로 제한했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/**/*.test.ts
pnpm lint
pnpm build
node_modules/.bin/biome.cmd check src tests scripts next.config.ts postcss.config.mjs
node_modules/.bin/next.cmd build
git diff --check
node scripts/create-local-env.mjs
node scripts/local-supabase.mjs up -p ttscore-supabase-10145
node --env-file=.env.local scripts/verify-local-supabase.mjs -p ttscore-supabase-10145
# verify script가 partitionless save 검증을 위해 제거한 current-day realtime.messages partition을 smoke 전 수동 복구
# docker exec ... create table realtime.messages_2026_07_22 partition of realtime.messages ...
# Browser: http://127.0.0.1:10145 에서 방 생성 -> /r/AZ-Jz0ZyfNOGyKMvbAKa2w/m/1 두 탭 열기 -> Alpha +1 입력 측정
node scripts/local-supabase.mjs down -p ttscore-supabase-10145
```

결과:

- OK - 전체 Node tests: 66 tests, 24 suites, pass 66, fail 0.
- OK - Biome check: 232 files checked, no fixes applied.
- OK - direct Next build: Next.js 16.2.10 production build compiled, TypeScript passed, 6 static pages generated.
- OK - `git diff --check`: 출력 없음.
- 참고 - `pnpm lint`, `pnpm build`는 현재 `pnpm-workspace.yaml`에 `packages` 필드가 없어 `packages field missing or empty`로 실행 전 실패했다. 같은 lint/build 본문은 직접 binary로 검증했다.
- OK - local Supabase: `up -p ttscore-supabase-10145` 기동, `verify-local-supabase.mjs -p ttscore-supabase-10145` 통과. verify 과정에서 current-day `realtime.messages` partition이 의도적으로 제거되어 browser smoke 전에 partition을 복구했다.
- OK - browser smoke: `http://127.0.0.1:10145` dev server, 방 `AZ-Jz0ZyfNOGyKMvbAKa2w`, match `/m/1`, 두 브라우저 탭에서 세부 점수 입력을 검증했다.
  - 입력 직후 origin client local optimistic paint: `6ms`.
  - 같은 입력의 다른 client Realtime 반영: `220ms`.
  - Server Action dispatch 로그: `changeMatchDraftScoreAction(...) in 139ms`.
  - 두 탭 최종 화면: `Alpha 3`, `Beta 0`, `1세트 현재 3:0`.
  - partition 복구 전에는 verify script가 제거한 `realtime.messages` current-day partition 때문에 remote tab이 자동 반영되지 않았고, 새로고침에서 DB SOT 값만 확인됐다. partition 복구 뒤 Realtime smoke가 통과했다.
- OK - cleanup: browser tab 2개 종료, `task145-dev` dev server 중지, `ttscore-supabase-10145` Compose down 완료. 최종 `git status --short`에서 소스 미커밋 산출물은 `docs/architecture.md`와 이 Stage 보고서뿐이다.

## 잔여 위험

- 로컬 smoke 수치는 Windows local dev, local Supabase, headless Chromium 환경의 관측값이다. 운영 지역·네트워크·cold start가 포함된 hosted latency는 별도 배포 관측이 필요하다.
- `verify-local-supabase.mjs`는 partitionless save 계약 검증을 위해 current-day `realtime.messages` partition을 제거한다. 같은 Supabase 인스턴스로 바로 browser Realtime smoke를 수행할 때는 partition 복구 또는 Supabase 재기동이 필요하다.
- `pnpm` v11은 현재 workspace 설정에서 scripts 실행 전에 실패한다. 직접 binary 검증으로 task 산출물은 확인했지만, 표준 `pnpm lint/build` 경로 복구는 별도 작업 후보다.

## 다음 단계 영향

- Stage 1~4 구현·검증은 완료됐다. 다음 절차는 최종 보고서 작성과 최종 커밋/PR 게시 단계다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 Task #145 최종 보고서와 PR 게시 절차로 진행한다.
