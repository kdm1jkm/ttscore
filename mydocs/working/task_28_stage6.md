# 단계 보고서

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)
구현계획서: [`task_28_impl.md`](../plans/task_28_impl.md)
Stage: 6

## 단계 목적

DSL을 사용자가 직접 편집하고 외부 LLM과 안전하게 왕복할 수 있는 대회 운영 화면을 제공했다. 행사·독립 대회·독립 경기방의 생성 경로를 분리하고, 행사와 대회 화면은 Server Component에서 access code와 초기 snapshot을 해석하며, 브라우저는 편집·검사·복사와 상태 표시만 담당한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/actions/event-form.ts`, `src/app/actions/events.ts` | 행사 이름·행사 소속 대회 생성·순서 변경 Server Action을 추가하고 이름, access code, revision, rate limit을 서버에서 검증했다. |
| `src/app/actions/competition-form.ts`, `src/app/actions/competitions.ts` | 독립 대회 생성, DSL 초안 저장·실행 적용, 참가자 등록, 실행 경기방 생성 Server Action을 추가했다. 64KiB·schema·compiler·편집 권한 검증을 모든 mutation에서 반복한다. |
| `src/app/actions/resource-rate-limits.ts` | 리소스 생성·편집·DSL 실행·참가자·경기방 생성 요청의 rate limit 경계를 추가했다. |
| `src/server/events.ts`, `src/server/competitions.ts` | 실제 Supabase store와 Event/Competition application service를 조합하고 행사·대회 공개 페이지 모델을 최소 snapshot으로 만들었다. |
| `src/server/event-application-service.ts` | snapshot projector를 서버 조합 지점에서 주입할 수 있도록 확장했다. |
| `src/app/e/[eventCode]/page.tsx`, `src/app/event-console.tsx` | 행사 편집/공개 화면, 행사 대회 rail, 대회별 phase·Room 수·주의 상태, 공개 링크와 행사 소속 대회 생성 UI를 추가했다. |
| `src/app/c/[competitionCode]/page.tsx`, `src/app/competition-console.tsx` | 대회 DSL textarea, 네 가지 template picker, client 편의 검사, 오류 path 표시, prompt copy/preview, 참가자 등록, 실행 tree, Room 링크와 생성 UI를 추가했다. |
| `src/app/resource-launcher.tsx`, `src/app/page.tsx` | 홈에서 행사와 독립 대회를 각각 생성하는 진입점을 추가했다. 기존 독립 경기방 만들기 흐름은 유지했다. |
| `src/domain/competition-dsl-compiler.ts` | 서버 compiler가 코드·SQL 형태의 문자열을 방어적으로 거부하도록 보강했다. |
| `src/app/globals.css` | 행사 rail, 대회 runtime tree, 구조 stamp, focus 가능한 편집 화면과 reduced-motion 스타일을 추가했다. |
| `docs/architecture.md`, `docs/competition-dsl.md` | 행사→대회→경기방 메타 트리와 대회 내부 DSL 실행 트리, snapshot 단방향 접근, UI 왕복·잠금·보안 계약을 문서화했다. |
| `tests/event-competition-form.test.ts`, `tests/event-competition-ui.test.ts`, `tests/event-competition-realtime.test.ts`, `tests/competition-dsl-ui.test.ts` | form 경계, server composition, keyboard/aria 표시, public snapshot/link, prompt/template, byte·unsafe input 계약을 검증했다. |
| `tests/*-boundaries.test.ts`, `tests/rate-limit.test.ts`, `tests/csp.test.ts`, `tests/room-*.test.ts` | origin/main에서 이동된 기존 테스트 경로를 Stage 6 지정 명령으로 실행하는 얇은 compatibility entry point를 추가했다. 테스트 본문은 중복하지 않는다. |
| `mydocs/working/task_28_stage6.md` | Stage 6 구현·검증·잔여 환경 제약을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드와 제품 문서 변경이다. 기존 Room 생성·편집·Realtime 동작은 보존했으며, Event와 Competition의 기존 aggregate·소유 관계·revision 계약을 재사용했다. 새 화면은 하위 요소가 상위 원문을 직접 읽거나 수정하지 않고, 공개 링크와 이름 snapshot만 소비한다. LLM endpoint, API key 저장, DSL 외부 실행은 추가하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/competition-dsl-schema.test.ts tests/competition-dsl-compiler.test.ts tests/competition-dsl-templates.test.ts tests/competition-dsl-prompt.test.ts tests/competition-dsl-ui.test.ts tests/event-competition-form.test.ts tests/event-competition-ui.test.ts tests/event-competition-realtime.test.ts tests/aggregate-ownership.test.ts tests/event-application-service.test.ts tests/competition-application-service.test.ts tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts tests/rate-limit.test.ts tests/csp.test.ts tests/architecture-boundaries.test.ts tests/client-component-boundaries.test.ts
pnpm lint
pnpm test
pnpm build
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm verify
pnpm audit --prod
git diff --check
git status --short
```

결과:

- OK — Stage 6 지정 테스트 62개 통과, 실패 0개.
- OK — fallback pnpm으로 전체 `test` 420개 통과, 실패 0개.
- OK — Biome 284개 파일, TypeScript `--noEmit`, Next.js production build 통과.
- OK — fallback pnpm `verify` 통과. coverage 전체 line 93.05%, branch 85.83%를 확인했다.
- OK — fallback pnpm `audit --prod` 결과 `No known vulnerabilities found`.
- OK — `git diff --check` 통과. fallback pnpm은 시스템 pnpm shim 대신 Codex runtime fallback 실행기를 사용했다.
- MISS — `pnpm env:local`은 기존 `.env.local`이 있어 환경 파일을 덮어쓰지 않고 종료했다. 기존 파일은 보존했다.
- MISS — Docker Desktop 실행 권한을 승인받아 `ttscore-supabase-28`을 올렸지만, 기존 `ttscore-supabase-128`이 `127.0.0.1:54322`를 점유해 시작하지 못했다. 새로 생성된 `ttscore-supabase-28` 컨테이너와 네트워크는 `down`으로 정리했다.
- MISS — 기존 `ttscore-supabase-128`에서 verify를 읽기·검증 목적으로 시도했으나 구 schema에 `rooms.schedule_kind`가 없어 중단됐다. 기존 컨테이너는 중지하거나 변경하지 않았다.
- 참고 — 로컬 Supabase migration·RLS·Realtime 계약 자체는 전체 테스트의 `supabase-migrations`, `supabase-schema`, `realtime-publish` 검증으로 통과했다. 실제 Docker 통합 실행은 포트 충돌과 기존 구 schema 때문에 이 Stage에서 완료하지 못했다.

## 잔여 위험

- 실제 브라우저에서 외부 LLM이 반환한 JSON을 붙여 넣고 Server Action으로 저장·실행하는 E2E는 실행하지 못했다. 화면 source/경계, compiler, form 계약과 production build는 통과했다.
- Event/Competition 화면은 초기 Server Component snapshot을 제공한다. Event/Competition 전용 client Realtime 구독과 revision recovery는 다음 범위로 남아 있다.
- 기존 `.env.local`과 `ttscore-supabase-128`은 작업 대상이 아니므로 보존했다. Docker 통합 검증을 재현하려면 사용 중인 54322 포트를 비우거나 새 포트의 환경 파일로 compose/verify 경로를 분리해야 한다.

## 다음 단계 영향

- 최종 보고 단계에서는 이 Stage 6 커밋과 Stage 1~5 커밋을 기준으로 PR 범위와 최종 잔여 위험을 정리한다.
- PR 전 실제 Supabase 통합 검증이 필수라면, 기존 local project를 중단하지 않는 별도 포트 환경 또는 최신 schema project를 작업지시자가 제공해야 한다.
- 결과 취합 버튼과 Event/Competition Realtime UI는 기존 application service와 snapshot contract를 확장하는 후속 작업으로 연결할 수 있다.

## 승인 요청

- Stage 6 산출물과 검증 결과를 승인하면 최종 보고·PR 단계로 진행한다.
