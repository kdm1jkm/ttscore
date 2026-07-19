# Task #128 최종 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)

## 작업 요약

- 대상 이슈: #128
- 단계 수: 6
- 작업 목적: `public.rooms`를 경기방 상태의 SOT로 유지하면서 direct Supabase Realtime Broadcast로 provisional delta를 먼저 전파하고, 저장 결과의 authoritative snapshot과 rejected 이벤트로 모든 클라이언트 상태를 수렴시킨다. `/r/[roomCode]` 전체는 하나의 Zustand snapshot과 구독을 공유하며, aggregate snapshot은 `archived`까지 포함한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/room-events.ts` | provisional·authoritative·rejected 이벤트와 canonical Realtime snapshot schema를 정의한다. | 서버·클라이언트 Realtime 계약 |
| `src/server/room-application-service.ts` | provisional Broadcast → DB CAS → authoritative/rejected Broadcast 순서를 수행한다. | 경기방 mutation 저장·전파 |
| `src/server/data/realtime-publisher.ts`, `src/server/data/realtime.ts` | 서버 전용 direct Broadcast publisher와 private topic 경계를 제공한다. | Supabase Realtime 전송 |
| `src/server/room-snapshot-projector.ts`, `src/server/data/supabase.ts`, `src/server/room-document-store.ts` | DB row와 aggregate document를 canonical room snapshot으로 투영한다. | DB SOT·authoritative snapshot |
| `src/domain/room-document.ts`, `src/domain/room-document-codec.ts`, `src/domain/room-types.ts` | `archived`를 저장·복원하고 client snapshot에 포함한다. | aggregate storage·snapshot 타입 |
| `src/app/r/[roomCode]/layout.tsx`, `src/app/r/[roomCode]/_live/*` | `/r/[roomCode]` layout에 keyed provider와 Zustand room snapshot을 두고 단일 구독·cleanup을 소유한다. | room route lifecycle |
| `src/app/r/[roomCode]/_room/*`, `src/app/r/[roomCode]/[tab]/*`, `src/app/r/[roomCode]/m/[matchIndex]/*` | 내부 route의 DB 재조회와 중복 구독을 제거하고 공통 snapshot을 사용한다. | room·match 화면 |
| `supabase/migrations/*`, `supabase/schema.sql`, `supabase/docker/kong.yml` | 저장 RPC와 direct Broadcast 경계를 self-hosted Supabase 계약에 반영한다. | 로컬·배포 Supabase |
| `docs/architecture.md` | DB SOT, direct Broadcast, refresh 수렴 경계, `/r` provider, `archived` snapshot 범위를 문서화한다. | 공식 아키텍처 문서 |
| `tests/domain/*`, `tests/integration/supabase/*`, `tests/ui/*`, `tests/architecture/*` | 이벤트 순서·rollback·권한·schema·provider lifecycle·route boundary를 회귀 검증한다. | 자동 검증 범위 |
| `mydocs/plans/task_128_impl.md`, `mydocs/working/task_128_stage1.md`~`task_128_stage6.md` | 수행계획과 각 단계 결과를 기록한다. | Hyper-Waterfall 작업 추적 |

## 문서 위치 검증

Realtime 전송·DB SOT·복구 정책은 공식 제품 아키텍처 문서이므로 `docs/architecture.md`에 반영했다. 수행계획서와 단계·최종 보고서는 Hyper-Waterfall 산출물 위치에 두었다. 공개 사용자 문서나 별도 API 문서는 생성하지 않았다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| Realtime 아키텍처 문서 | `docs/architecture.md` | `docs/architecture.md` | OK | 수행계획서의 공식 제품 아키텍처 문서 위치 판단과 일치 |
| 구현 계획서 | `mydocs/plans/` | `mydocs/plans/task_128_impl.md` | OK | Hyper-Waterfall 구현계획서 위치와 일치 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_128_stage1.md`~`task_128_stage6.md` | OK | 단계 종료 보고서 위치와 일치 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_128_report.md` | OK | 중앙 최종 보고서 템플릿의 대상 위치와 일치 |

## 변경 전·후 정량 비교

| 지표 | Stage 6 직전 | 최종 |
|---|---:|---:|
| aggregate room snapshot의 `archived` 필드 | 0개 | 1개 |
| authoritative snapshot의 archived 병합 경로 | 없음 | codec·projector·schema·Zustand merge로 연결 |
| 전체 자동 테스트 | 340 pass | 341 pass / 0 fail |
| Biome 검사 파일 | 230개 | 230개 |
| `/r/[roomCode]` Realtime 구독 경계 | route별 분산 가능 | room provider 1개, room 이탈 시 cleanup |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| `public.rooms`를 최종 상태 SOT로 유지하고 DB 저장과 Realtime 전송을 분리 | OK — DB RPC는 row CAS 저장을 담당하고 서버 전용 publisher가 private direct Broadcast를 담당한다. |
| DB 저장 전에 provisional delta를 전파하고 저장 성공 후 authoritative snapshot으로 확정 | OK — Stage 2·4의 서비스 단위 테스트와 두 세션 통합 시나리오로 확인했다. |
| 저장 실패·CAS 충돌 시 rejected와 provisional rollback 처리 | OK — 저장 실패·충돌·Broadcast 실패를 구분하는 테스트와 Stage 4 로컬 Supabase 시나리오를 통과했다. |
| 정상 Realtime 재연결은 DB recovery를 수행하지 않고 전체 새로고침에서만 DB snapshot을 조회 | OK — Replay·자동 recovery 제거를 정적·단위 테스트와 Stage 4 시나리오로 확인했다. |
| `/r/[roomCode]` 아래 모든 화면이 하나의 Zustand snapshot·Realtime 구독을 공유하고 방 이탈 시 구독을 취소 | OK — layout provider, keyed room boundary, route DB 재조회 제거, lifecycle 테스트를 통과했다. |
| aggregate snapshot이 `archived`를 포함하고 구버전 문서는 `false`로 복원 | OK — JSONB round-trip·구버전 기본값·projector·strict schema를 검증했다. |
| authoritative `archived`가 연결된 모든 client Zustand snapshot에 반영 | OK — authoritative parser와 client merge model 테스트에서 `archived: true` 전파를 확인했다. |
| 전체 품질 검증과 부산물 정리 | OK — 341개 테스트, 230개 파일 Biome, TypeScript, production build, `git diff --check`가 통과했다. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_128_stage1.md) ([`0bf5e4e8`](https://github.com/kdm1jkm/ttscore/commit/0bf5e4e8)) — 이벤트 계약과 서버 전용 publisher 경계를 확정했다.
- Stage 2: [단계 보고서](../working/task_128_stage2.md) ([`8faf3dfe`](https://github.com/kdm1jkm/ttscore/commit/8faf3dfe)) — provisional → DB CAS → authoritative/rejected 저장 흐름을 구현했다.
- Stage 3: [단계 보고서](../working/task_128_stage3.md) ([`a721e727`](https://github.com/kdm1jkm/ttscore/commit/a721e727)) — 클라이언트 pending·revision·rollback과 refresh recovery 경계를 적용했다.
- Stage 4: [단계 보고서](../working/task_128_stage4.md) ([`237ac7bb`](https://github.com/kdm1jkm/ttscore/commit/237ac7bb)) — local Supabase·두 세션·저장 실패·새로고침 수렴을 통합 검증했다.
- Stage 5: [단계 보고서](../working/task_128_stage5.md) ([`ced062c8`](https://github.com/kdm1jkm/ttscore/commit/ced062c8)) — `/r/[roomCode]` 공통 provider와 Zustand snapshot 경계를 통합했다.
- Stage 6: [단계 보고서](../working/task_128_stage6.md) ([`31b0bf02`](https://github.com/kdm1jkm/ttscore/commit/31b0bf02)) — aggregate snapshot에 `archived` 저장·복원·authoritative 동기화를 추가했다.

### 최종 자동 검증

- `node_modules/.bin/biome.cmd check src tests scripts next.config.ts postcss.config.mjs`: 230개 파일 검사 통과.
- `node_modules/.bin/tsc.CMD --noEmit`: TypeScript 오류 없음.
- `node --env-file-if-exists=.env --test tests/**/*.test.ts`: 341 pass / 0 fail.
- `node_modules/.bin/next.cmd build`: Next.js 16.2.10 production build 성공.
- `git diff --check`: whitespace 오류 없음.
- Stage 4의 local Supabase·Next.js·두 세션 검증은 해당 단계 보고서의 결과를 최종 수용 기준으로 인계했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- authoritative snapshot은 mutation마다 전체 mutable room 상태를 전송하므로 큰 경기방에서 payload 크기와 전송 지연을 운영 환경에서 측정해야 한다.
- direct Broadcast는 Replay를 제공하지 않으므로 재연결 중 누락 이벤트는 전체 새로고침 전까지 자동 보정하지 않는다. 이는 의도된 수렴 경계다.
- provisional Broadcast 실패 시 DB 저장은 계속될 수 있어 해당 클라이언트가 새로고침 전까지 최신 상태를 표시하지 못할 수 있다.
- `archived` mutation/API/UI는 이번 범위에 포함하지 않았으며, 현재는 aggregate snapshot 계약만 준비되어 있다.
- 운영 Supabase Gateway가 direct Broadcast REST 경로를 제공하는지와 self-hosted Kong 설정 적용 방식은 배포 환경에서 별도 확인이 필요하다.
- 로컬 Compose DB는 tmpfs 기반이며 Stage 4의 통합 검증 종료 후 관련 서버·Compose·브라우저 세션을 종료했다.

### 후속 작업 후보

- 운영 환경에서 authoritative snapshot payload 크기·지연·Broadcast 실패율 계측.
- `archived` 전환 mutation/API/UI 및 archive된 방의 접근·표시 정책 구현.
- 배포 Supabase Gateway/Kong direct Broadcast route smoke 검증.
- 이벤트 유실 상황을 사용자가 명시적으로 새로고침·동기화할 수 있는 UX 검토.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 `publish/task128` 최초 게시와 Open PR 생성 절차로 진행한다.
