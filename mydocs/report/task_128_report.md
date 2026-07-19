# Task #128 최종 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)

## 작업 요약

- 대상 이슈: #128
- 단계 수: 4
- 작업 목적: `public.rooms`를 최종 상태의 SOT로 유지하면서 DB 저장과 분리된 direct Realtime Broadcast로 경기방 변경을 먼저 전파하고, 저장 결과에 따라 authoritative snapshot 또는 rejected 이벤트로 수렴시킨다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/room-events.ts` | provisional·authoritative·rejected live event envelope와 canonical mutable snapshot 계약 및 parser 추가 | 서버·브라우저 이벤트 계약 |
| `src/server/room-application-service.ts` | provisional Broadcast → DB CAS → authoritative/rejected Broadcast 순서 구현 | 경기방 mutation 저장 경로 |
| `src/server/data/realtime-publisher.ts`, `src/server/data/realtime.ts` | 서버 전용 private direct Broadcast publisher 추가·연결 | Supabase Realtime 전송 경계 |
| `src/server/room-snapshot-projector.ts`, `src/server/data/supabase.ts`, `src/server/room-document-store.ts` | RPC 반환 row 기반 authoritative snapshot 투영 및 DB 저장/전파 책임 분리 | `public.rooms` SOT 및 CAS 저장 |
| `supabase/migrations/20260719120000_separate_room_realtime_event.sql`, `supabase/schema.sql` | `realtime.messages` 삽입 없는 9인자 `replace_room_document` RPC와 service-role grant 반영 | Supabase DB schema/migration |
| `src/app/r/[roomCode]/_live/*` | live model·store·port·adapter에서 세 이벤트 적용, Replay·재연결 자동 DB recovery 제거 | 경기방 클라이언트 실시간 상태 |
| `src/app/r/[roomCode]/m/[matchIndex]/*` | match 대상 delta와 authoritative snapshot 반영, recovery 전달 제거 | 경기 입력 클라이언트 |
| `supabase/docker/kong.yml`, `scripts/verify-local-supabase.mjs` | self-hosted Kong HTTP Broadcast route와 분리 통합 검증 흐름 반영 | 로컬 Supabase 실행·검증 |
| `docs/architecture.md` | DB SOT, direct Broadcast, private topic, 새로고침 수렴 경계 문서화 | 공식 제품 아키텍처 문서 |
| `tests/domain/*`, `tests/integration/supabase/*`, `tests/ui/room-access-ui.test.ts` | 이벤트 순서·rollback·권한·schema·Kong route·recovery 정책 회귀 검증 추가/갱신 | 자동 검증 범위 |

## 문서 위치 검증

제품 아키텍처의 Realtime 전송·SOT·복구 정책을 변경하므로 공식 문서 루트인 `docs/architecture.md`에 반영했다. 작업 계획과 단계·최종 보고서는 Hyper-Waterfall 산출물 위치에 두었다. 공개 사용자 문서나 별도 API 문서는 생성하지 않았다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| Realtime 아키텍처 문서 | `docs/architecture.md` | `docs/architecture.md` | OK | 수행계획서의 공식 제품 아키텍처 문서 위치 판단과 일치 |
| 수행·구현 계획서 | `mydocs/plans/` | `mydocs/plans/task_128.md`, `mydocs/plans/task_128_impl.md` | OK | 내부 작업 절차 산출물 위치와 일치 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_128_stage1.md`~`task_128_stage4.md` | OK | 단계 종료 보고서 위치와 일치 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_128_report.md` | OK | 최종 보고서 템플릿의 대상 위치와 일치 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 변경 전파 선행 조건 | DB CAS 저장 및 `realtime.messages` transaction 처리 완료 | 서버가 provisional delta를 direct Broadcast로 먼저 전송 |
| 저장 성공 전파 | DB Broadcast의 `room:changed` 단일 흐름 | DB CAS 결과 row에서 authoritative 전체 mutable snapshot을 별도 Broadcast |
| 저장 실패·CAS 충돌 | 기존 transaction 오류 경로에 결합 | mutation 식별자 기반 rejected 이벤트 및 클라이언트 rollback |
| 재연결 복구 | Replay와 revision 공백 시 자동 DB recovery | 정상 구독·재연결은 이벤트 수신만 수행; 전체 새로고침에서만 DB snapshot 조회 |
| 자동 테스트 | Stage 1 기준 325개 | 최종 340개, 340 pass / 0 fail |
| 정적 품질 검증 | 변경 대상 중심 검증 | Biome 227개 파일, TypeScript noEmit, production build 통과 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| `public.rooms`를 최종 상태 SOT로 유지하고 DB 저장과 Realtime 전송을 분리 | OK — RPC는 row CAS 저장만 수행하고 서버 publisher가 direct private Broadcast를 담당한다. |
| DB 저장 전 provisional delta를 전달하고 저장 성공 후 authoritative snapshot으로 확정 | OK — 애플리케이션 서비스 순서를 단위 테스트와 두 세션 시나리오로 확인했다. |
| 저장 실패·CAS 충돌 시 rejected/rollback 처리 | OK — DB 컨테이너 중지 시 편집 세션이 provisional 변경을 rollback하고 다른 세션은 stale 상태로 유지되는 것을 확인했다. |
| 정상 재연결에서 자동 DB recovery를 제거하고 전체 새로고침에서만 DB snapshot 사용 | OK — Replay·recovery 정적/단위 테스트와 읽기 전용 세션 새로고침 수렴을 확인했다. |
| private channel 및 서버 전용 Secret Key 경계 유지 | OK — direct publisher는 서버 전용 모듈로 제한되고 private topic·receive-only 구독 계약을 유지한다. |
| 로컬 Supabase·Next.js·두 세션 통합 검증 | OK — local Supabase direct Broadcast·anonymous auth·receive-only Realtime, 포트 `10128`의 dev/start, 두 브라우저 세션을 검증했다. |
| 전체 품질 검증 및 부산물 정리 | OK — 최신 `origin/main` 통합 커밋 `23772f3c` 기준 테스트 340개, lint 227개 파일, TypeScript, build, `git diff --check` 통과; Next.js·Compose·브라우저 세션을 종료했다. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_128_stage1.md) — 이벤트 계약, 서버 전용 publisher 경계, private topic과 payload 차단 검증.
- Stage 2: [단계 보고서](../working/task_128_stage2.md) — provisional → DB CAS → authoritative/rejected 흐름, RPC·migration 분리 검증.
- Stage 3: [단계 보고서](../working/task_128_stage3.md) — 클라이언트 pending/revision/rollback, Replay·재연결 자동 recovery 제거 검증.
- Stage 4: [단계 보고서](../working/task_128_stage4.md) — local Supabase, 두 세션, 저장 실패, 새로고침 수렴, 포트 `10128`, 전체 품질 검증.

### origin/main 통합 후 최종 검증

- `git fetch origin` 후 최신 `origin/main`을 `23772f3c`로 통합했다.
- `corepack pnpm test`: 340 pass / 0 fail.
- `corepack pnpm lint`: 227개 파일 검사 통과.
- `tsc --noEmit`, `git diff --check`, `corepack pnpm build`: 모두 통과.
- 통합 전후 local Supabase 검증에서 JSONB v1→v3, direct Broadcast, 파티션 독립 저장, 익명 인증, receive-only Realtime을 확인했고 Compose project를 종료했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- authoritative snapshot은 mutation마다 전체 mutable room 상태를 전송하므로 큰 경기방의 payload 크기와 지연을 운영 환경에서 측정해야 한다.
- direct Broadcast는 Replay를 제공하지 않으므로 재연결 중 누락 이벤트는 전체 새로고침 전까지 자동 보정하지 않는다. 이 정책은 의도된 수렴 경계다.
- provisional Broadcast가 실패해도 DB 저장은 계속될 수 있어 해당 클라이언트가 새로고침 전까지 최신 상태를 표시하지 못할 수 있다.
- 로컬 Compose DB는 tmpfs 기반이라 DB 컨테이너 중지 시 테스트 데이터가 폐기된다. 운영 DB의 영속성 정책과는 별개다.
- 운영 Supabase Gateway가 direct Broadcast REST 경로를 제공하는지와 self-hosted Kong 설정 적용 방식은 배포 환경에서 확인해야 한다.
- 브라우저 통합 검증은 하나의 in-app browser 내 편집·읽기 전용 두 탭 범위이며, 별도 OS 브라우저 프로필 간 인증 격리는 검증하지 않았다.

### 후속 작업 후보

- 운영 환경에서 authoritative snapshot payload 크기·전송 지연·Broadcast 실패율 계측.
- 배포 환경의 Supabase Gateway/Kong direct Broadcast route smoke 검증.
- 제품 요구가 확정될 경우 이벤트 유실에 대한 별도 수동 새로고침 UX 또는 명시적 동기화 UX 검토.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인했으므로 PR 게시 절차를 진행한다. PR 게시 후에는 병합 승인을 별도로 요청한다.
