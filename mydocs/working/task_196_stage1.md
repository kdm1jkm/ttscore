# Task #196 Stage 1 완료보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)
구현계획서: [`task_196_impl.md`](../plans/task_196_impl.md)
Stage: 1

## 단계 목적

사람이 경로만 보고 책임을 예측할 수 있는 목표 구조를 공식 아키텍처 계약으로 확정하고, 이후 대규모 이동이 기존 의존 방향과 Client/Server 경계를 훼손하지 않도록 검증 기반을 보강한다. Next.js 16.2.10의 저장소 내 공식 가이드와 현재 source inventory를 근거로 판단했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | 리소스 중심 디렉터리, private route colocation, UI 표현/제품 계층, 파일명 기반 런타임 경계와 최종 배치 예시를 공식 계약으로 추가했다. |
| `tests/architecture/architecture-boundaries.test.ts` | `src/components/ui` 표현 primitive가 `src/components/ttscore` 제품 UI를 역참조하지 못하게 하는 하위 계층 검사를 추가했다. |
| `mydocs/working/task_196_stage1.md` | 현재 구조 inventory, 이동 지도, 공식 가이드 근거와 검증 결과를 기록했다. |

### 현재 구조 inventory

| 영역 | 파일 수 | 확인된 탐색 문제 | 목표 |
|---|---:|---|---|
| `src/app` | 102 | route 예약 파일, root 공유 UI, Server Action, live 상태와 route-local UI가 혼재 | route private folder와 `_actions`로 소유 위치 명시 |
| `src/components` | 10 | `ui` primitive와 `ttscore` 제품 UI의 의존 방향만 관습으로 존재 | 표현 primitive → 제품 의미 UI의 단방향을 검사로 고정 |
| `src/domain` | 42 | room 16개, competition 11개, tournament 9개, event 4개 접두사 군집 | `room`, `match`, `competition`, `event` 디렉터리로 이동 |
| `src/server` | 23 | resource service/store/projector와 data 기술 구현이 평면적으로 혼재 | 리소스별 server와 기술별 data 하위 디렉터리로 이동 |
| `src/lib` | 17 | match format, room view, score keypad, theme, fullscreen 등 제품/UI 코드 포함 | 범용 helper만 유지하고 실제 소유 계층으로 이동 |

### 대형 모듈 inventory

| 현재 파일 | 기준 줄 수 | 독립 변경 이유 후보 | 처리 Stage |
|---|---:|---|---|
| `src/server/room-application-service.ts` | 1,500 | 생성, 참가자/설정, 일정, match draft, CAS/Realtime 조정 | Stage 4 |
| `src/domain/competition-dsl-compiler.ts` | 780 | parse/budget, semantic validation, graph expansion, IR compile | Stage 4 |
| `src/server/competition-application-service.ts` | 659 | document mutation, DSL compile/start, runtime advancement | Stage 4 |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | 605 | generic realtime reducer와 Room projection/reducer | Stage 6 |
| `src/domain/room-document-codec.ts` | 605 | 최신 codec, legacy projection, unknown extension merge | Stage 4 |
| `src/server/data/supabase.ts` | 591 | Room/Event/Competition store와 공통 admin client | Stage 3 |
| `src/app/competition-console.tsx` | 560 | form state, DSL 편집, tree/status 표현 | Stage 6 |
| `src/app/create/create-room-setup.tsx` | 449 | setup orchestration과 participant UI | Stage 6 |

줄 수는 분해의 단독 기준으로 사용하지 않는다. Stage별로 독립 입력·출력, 소비자와 회귀 테스트가 확인된 책임만 분리한다.

### 승인된 이동 지도

| 현재 군집 | 목표 군집 | 판단 근거 |
|---|---|---|
| `src/domain/room-*.ts` | `src/domain/room/**` | Room aggregate와 저장/Realtime 공유 계약 |
| `src/domain/tournament-*.ts`, `table-tennis-serve.ts`, match format 값 | `src/domain/match/**` 또는 Room-owned schedule | 독립 match 규칙과 경기방 일정 책임을 Stage 2에서 소비자 기준으로 분리 |
| `src/domain/competition-*.ts` | `src/domain/competition/**` | Competition document/DSL/runtime pure 규칙 |
| `src/domain/event-*.ts` | `src/domain/event/**` | Event document와 competition snapshot 계약 |
| `src/server/{room,event,competition}-*.ts`, 복수형 composition 파일 | `src/server/{room,event,competition}/**` | resource별 application service, port, projector, composition |
| `src/server/data/*.ts` | `src/server/data/{supabase,realtime,rate-limit}/**` | 외부 기술 경계 안에서 구현 책임 분리 |
| `src/app/actions/**` | `src/app/_actions/{room,event,competition,shared}/**` | routing 제외를 명시하고 resource별 탐색 지원 |
| `src/app` root의 home/event/competition UI | `_home`, 각 route private folder, 실제 공유 `_resources` | Next.js route colocation과 private folder 규칙 |
| 제품/UI 전용 `src/lib` | route-local, `domain/match`, `components/ui`, `components/ttscore` | lib에는 도메인 비종속 범용 helper만 유지 |

### Next.js 16.2.10 근거

- `node_modules/next/dist/docs/01-app/01-getting-started/02-project-structure.md`
  - `page` 또는 `route`가 없는 colocated 파일은 공개 route가 되지 않는다.
  - underscore private folder는 하위 전체를 routing에서 제외하며 UI logic과 routing logic 분리에 사용할 수 있다.
  - globally shared 코드와 route-specific 코드를 route 기준으로 나누는 전략을 공식적으로 허용한다.
- `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`
  - Server Component를 기본으로 두고 상호작용이 필요한 작은 경계에 Client Component를 둔다.
  - `use client`는 해당 모듈과 값 import graph를 client bundle 경계로 만든다.
  - `server-only`로 환경 오염을 방지한다.
- `node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`
  - Tailwind와 global CSS는 root에서 import하고 global CSS는 실제 전역 규칙에 한정한다.
  - CSS import 순서가 production chunk 순서에 영향을 주므로 root entry에 집중한다.
  - 공유 스타일은 공유 component로 추출하고 production build에서 CSS 결과를 확인한다.

## 본문 변경 정도 / 본문 무손실 여부

제품 기능과 source API는 변경하지 않았다. `docs/architecture.md`의 DB 문서 계약, resource ownership, Realtime consistency 본문은 보존했고, 구조·경로·UI 계층 설명과 예시만 목표 계약에 맞게 수정했다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

결과:

- OK — architecture/client boundary 8개 테스트가 모두 통과했다.
- OK — 새 `design primitives do not depend on product UI` 검사가 통과했다.
- OK — Biome가 316개 파일을 검사했고 수정·오류가 없었다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — 최초 sandbox 실행은 pnpm store symlink를 읽지 못해 실패했으며, 동일 명령을 승인된 외부 실행으로 재실행해 실제 테스트·lint 통과를 확인했다.

## 잔여 위험

- 공식 아키텍처 문서는 최종 목표 경로를 먼저 기록했으므로 Stage 2~6이 진행되는 동안 일부 예시 경로와 실제 source가 일시적으로 다르다. 각 Stage에서 해당 영역을 맞추고 구조 테스트를 강화한다.
- UI Tailwind 소유권 검사는 현재 코드가 아직 전환되지 않았으므로 Stage 6에서 활성화한다. Stage 1에서는 primitive의 역방향 제품 UI import만 우선 차단했다.
- `tournament`가 match 규칙과 Room-owned schedule을 함께 뜻하는 현재 모호성은 Stage 2에서 실제 소비자와 저장 계약을 대조해 분리한다.

## 다음 단계 영향

- Stage 2는 위 이동 지도를 기준으로 `src/domain`과 `src/lib`만 변경한다.
- UI JSX와 Tailwind 표현은 Stage 6까지 보존한다. Stage 2에서 UI 전용 lib를 이동하더라도 내용과 client entry point는 변경하지 않는다.
- 파일 이동 후 아키텍처 테스트가 alias와 `.ts` 확장자 import를 모두 해결하는지 계속 확인한다.

## 승인 요청

- 작업지시자가 최종 결과보고서까지 연속 승인했으므로, Stage 1 커밋 후 구현계획서에 따라 Stage 2로 진행한다.
