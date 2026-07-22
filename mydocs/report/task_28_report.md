# Task #28 최종 보고서 — 불변 메타 트리와 DSL 기반 대회 진행 트리

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)
구현계획서: [`task_28_impl.md`](../plans/task_28_impl.md)
단계 보고서: [`task_28_stage1.md`](../working/task_28_stage1.md), [`task_28_stage2.md`](../working/task_28_stage2.md), [`task_28_stage3.md`](../working/task_28_stage3.md), [`task_28_stage4.md`](../working/task_28_stage4.md), [`task_28_stage5.md`](../working/task_28_stage5.md), [`task_28_stage6.md`](../working/task_28_stage6.md)

## 작업 요약

- 대상 이슈: #28
- 단계 수: 6
- 작업 목적: 탁구 대회를 Event → Competition → Room 메타 소유 트리와 Competition 내부 DSL 진행 트리로 표현하고, 예선 결과에서 토너먼트 진출·경기방 생성·상위 현황 표시까지 운영할 수 있게 했다.
- 최종 상태: Stage 1~6 산출물 구현과 보고서 작성 완료. `origin/main` merge 충돌 해결 후 PR 직전 통합 검증을 다시 수행했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/competition-dsl-*`, `src/server/competition-dsl-hash.ts` | JSON DSL v1 draft/executable schema, compiler, canonical IR, template 4종, prompt generator, canonical hash | Competition 구조 입력, 외부 LLM 왕복, no-eval·자원 상한·semantic 검증 |
| `src/domain/event-*`, `src/domain/competition-*`, `src/domain/resource-ownership.ts` | Event·Competition aggregate, immutable ownership, link snapshot, draft/compiled/runtime union | Event/Competition 저장 경계, IDOR·attach/detach/reparent 차단 |
| `src/domain/room-*`, `src/server/room-application-service.ts`, `src/server/room-document-store.ts` | Room v4 metadata, `round_robin`·`single_elimination`, competition-owned Room snapshot, tournament 대진 | 기존 Room 호환, 대회 내부 Room 실행 단위, 결과 입력·집계 |
| `src/domain/competition-tree.ts`, `src/domain/competition-advancement.ts`, `src/server/competition-application-service.ts` | child-first runtime tree, 참가 배정, child 결과 취합, parent Room 원자 생성, 멱등성·충돌 처리 | 예선→토너먼트 진행, 중복 생성 방지, 결과 정정 경계 |
| `src/server/event-snapshot-projector.ts`, `src/server/event-application-service.ts` | Event-owned Competition 생성·정렬, 대회 최소 summary batch projection | Event 화면 현황 표시, 관련 없는 Competition 격리, Event revision 비전파 |
| `src/app/actions/event-form.ts`, `src/app/actions/events.ts`, `src/app/actions/competition-form.ts`, `src/app/actions/competitions.ts` | Event/Competition 생성·편집·DSL 저장·실행·참가 등록·Room 생성 Server Action | 사용자 입력 검증, access code 권한, rate limit, UI mutation 경계 |
| `src/app/e/[eventCode]/page.tsx`, `src/app/event-console.tsx` | Event 공개/편집 화면, 대회 rail, summary, 공개 링크, Event-owned Competition 생성 | 행사 운영 UI |
| `src/app/c/[competitionCode]/page.tsx`, `src/app/competition-console.tsx` | DSL textarea, template picker, prompt copy, client 편의 검사, 오류 path, 참가자·runtime tree·Room link 표시 | 대회 운영 UI |
| `src/app/resource-launcher.tsx`, `src/app/page.tsx` | 홈에서 Event, standalone Competition, standalone Room 생성 경로 분리 | 첫 진입 UX, 기존 Room 생성 흐름 보존 |
| `src/app/globals.css` | Event/Competition 화면, DSL editor, runtime tree, accessibility/focus/reduced-motion 스타일 | 화면 표시와 접근성 |
| `src/app/actions/resource-rate-limits.ts`, `src/server/data/supabase.ts`, `src/server/data/realtime-publisher.ts` | 리소스별 rate limit, Event/Competition/Room Supabase adapter, direct Broadcast 경계 | 서버 저장·Realtime·권한 경계 |
| `supabase/schema.sql`, `supabase/migrations/*.sql`, `scripts/verify-local-supabase.mjs` | Event/Competition/Room typed schema, service-role RPC, RLS, Realtime, runtime Room 원자 생성, summary trigger | 실제 Supabase 저장·권한·migration |
| `docs/architecture.md`, `docs/competition-dsl.md` | 메타 소유 트리와 Competition 내부 DSL 실행 트리, snapshot 단방향 접근, DSL v1 공식 계약 | 공식 제품/아키텍처 문서 |
| `tests/**/*.test.ts` | DSL, aggregate, application service, UI boundary, Realtime, Supabase migration/schema, deployment, rate limit, CSP 검증 | 수용 기준 회귀 방지 |
| `pnpm-workspace.yaml`, `pnpm-lock.yaml` | PR 직전 audit에서 확인된 Next optional `sharp` 취약 버전을 `sharp@0.35.0`으로 override하고 workspace `packages`를 명시 | `pnpm run verify` 실행성, production audit |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `docs/architecture.md` | `docs/architecture.md` | `docs/architecture.md` | OK | 구현계획서의 공식 aggregate·route architecture 위치와 일치 |
| `docs/competition-dsl.md` | `docs/competition-dsl.md` | `docs/competition-dsl.md` | OK | 구현계획서의 공식 DSL 계약 위치와 일치 |
| `mydocs/plans/task_28.md`, `mydocs/plans/task_28_impl.md` | `mydocs/plans/` | `mydocs/plans/` | OK | 수행·구현계획 문서 위치와 일치 |
| `mydocs/working/task_28_stage{1..6}.md` | `mydocs/working/` | `mydocs/working/` | OK | 단계 보고 문서 위치와 일치 |
| `mydocs/report/task_28_report.md` | `mydocs/report/` | `mydocs/report/` | OK | 최종 결과 보고 위치와 일치 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 대회 구조 모델 | Room 중심 단일 경기방 공유 | Event → Competition → Room 메타 소유 트리 + Competition 내부 Room 진행 트리 |
| DSL 지원 | 없음 | JSON `Competition DSL v1`, 4개 template, prompt copy, 64 KiB·64 node·depth 8 상한 |
| Room 방식 | 풀리그 중심 | `round_robin` + `single_elimination`, v1~v3 읽기 호환·v4 단일 쓰기 |
| 대회 진행 | 없음 | child-first runtime tree, leaf Room 생성, child 결과 취합, parent Room 멱등 생성 |
| 최종 전체 테스트 | Stage 1 기준 237개 | PR 직전 `pnpm run test`: 456개 통과 |
| 최종 coverage | 해당 없음 | `pnpm run verify`: 전체 line 93.35%, branch 86.16%; core line 93.35%, branch 86.16% |
| Production audit | PR 직전 최초 실행 시 Next→sharp high 1건 | `sharp@0.35.0` override 후 `corepack pnpm audit --prod`: 취약점 0건 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 하나의 대회에 예선과 토너먼트 단계를 구성할 수 있다. | OK — DSL compiler/template, Competition runtime tree, Room plan, `tests/competition-dsl-*`, `tests/competition-tree.test.ts`, `tests/competition-room-plan.test.ts` 통과 |
| 예선 결과에 따라 토너먼트 진출자를 결정할 수 있다. | OK — `tests/competition-advancement.test.ts`와 `tests/competition-application-service.test.ts`가 child 결과→parent 참가자 상승과 standings 기반 취합을 검증 |
| 토너먼트 결과에 따라 다음 라운드 대진과 최종 순위가 갱신된다. | OK — single-elimination domain, runtime advancement, Room result validation, parent Room 멱등 생성 검증 통과 |
| 참가자와 운영자가 대회 진행 상태를 확인할 수 있다. | OK — `/e/[eventCode]`, `/c/[competitionCode]` Server Component snapshot, Event summary, Competition runtime tree UI와 접근성 테스트 통과 |
| 잘못된 단계 전환과 미완료 경기 처리를 확인한다. | OK — descendant source, cardinality, incomplete source, stale revision, duplicate replay, result correction conflict, IDOR 테스트 통과 |
| `git diff --check`가 통과한다. | OK — PR 직전 `git diff --check` 출력 없음 |
| Supabase migration·RLS·Realtime 계약이 실제 로컬 stack에서 동작한다. | OK — `ttscore-supabase-28` stack up/verify/down 성공. Event·Competition 원자 생성, immutable ownership, membership, IDOR, runtime Room atomicity, rollback, direct Broadcast, receive-only Realtime 통과 |
| Production dependency audit가 통과한다. | OK — `corepack pnpm audit --prod`: `No known vulnerabilities found` |

### 단계별 검증 결과

- Stage 1: [`task_28_stage1.md`](../working/task_28_stage1.md) — DSL·compiler·template·prompt·no-eval·공식 문서 검증 통과.
- Stage 2: [`task_28_stage2.md`](../working/task_28_stage2.md) — Event/Competition 저장, ownership 불변, RLS/RPC, 실제 Supabase 통합 검증 통과.
- Stage 3: [`task_28_stage3.md`](../working/task_28_stage3.md) — Room 방식·v4 호환·single-elimination·IR→Room plan·실제 Supabase 검증 통과.
- Stage 4: [`task_28_stage4.md`](../working/task_28_stage4.md) — Competition runtime, 참가 배정, child→parent 취합, 원자 Room 생성·rollback 검증 통과.
- Stage 5: [`task_28_stage5.md`](../working/task_28_stage5.md) — Event-owned Competition summary projection, 격리, Event revision 비전파, 실제 Supabase 검증 통과.
- Stage 6: [`task_28_stage6.md`](../working/task_28_stage6.md) — Event/Competition 운영 UI, Server Action 경계, template/prompt/paste, 전체 test/build/verify/audit 검증 통과. 당시 Docker 통합 검증은 포트 충돌로 MISS였으나 PR 직전 최종 검증에서 `ttscore-supabase-28` 실제 stack verify가 통과했다.

### PR 직전 최종 검증

| 명령 | 결과 | 근거 |
|---|---|---|
| `node --env-file-if-exists=.env --test ...Stage 6 지정 테스트...` | OK | 66개 통과, 실패 0개 |
| `corepack pnpm run lint` | OK | Biome 293개 파일 검사, 오류 없음 |
| `corepack pnpm run test` | OK | 456개 통과, 실패 0개 |
| `corepack pnpm run verify` | OK | lint, coverage 2종, build 통과. 전체 line 93.35%, branch 86.16% |
| `node scripts/local-supabase.mjs up -p ttscore-supabase-28` | OK | 로컬 Supabase container stack healthy |
| `node --env-file=.env.local scripts/verify-local-supabase.mjs -p ttscore-supabase-28` | OK | JSONB/v4/CAS, Event·Competition, runtime Room, Realtime 검증 통과 |
| `node scripts/local-supabase.mjs down -p ttscore-supabase-28` | OK | 컨테이너와 네트워크 제거 완료 |
| `corepack pnpm audit --prod` | OK | `No known vulnerabilities found` |
| `git diff --check` | OK | 출력 없음 |

참고: `node scripts/create-local-env.mjs`는 기존 `.env.local` 보호 정책에 따라 `.env.local already exists. Use --force to replace it.`로 종료했다. 기존 환경 파일을 덮어쓰지 않고 실제 Supabase 통합 검증은 기존 `.env.local`로 수행했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 브라우저에서 외부 LLM이 반환한 JSON을 붙여 넣고 저장·실행하는 E2E는 자동 브라우저로 재현하지 않았다. 대신 template/prompt/paste UI 계약, Server Action 입력 검증, compiler, production build와 실제 Supabase 저장 경계는 통과했다.
- Event/Competition 화면은 초기 Server Component snapshot과 서버 mutation 중심이다. Event/Competition 전용 client Realtime 구독, revision recovery, 결과 취합 버튼의 실시간 UX는 후속 범위다.
- child Room 결과 정정 후 이미 생성된 parent Room을 자동 재배치하지 않는다. 현재 계약은 충돌로 중단하며, 운영자용 재배치·재시드 정책은 별도 설계가 필요하다.

### 후속 작업 후보

- Event/Competition 전용 Realtime client 구독과 revision gap recovery.
- Competition 화면의 결과 취합 버튼 UX, parent 생성 상태 표시, 충돌 해결 안내 강화.
- 운영자용 대회 결과 export·최종 순위 표시.
- 외부 LLM 결과 붙여넣기 브라우저 E2E 시나리오 자동화.

## 작업지시자 승인 요청

- 최종 보고서와 PR 직전 검증 결과를 승인하면 `publish/task28` 게시와 `main` 대상 PR 생성 절차로 진행한다.
