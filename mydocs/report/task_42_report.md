# Task #42 최종 보고서 — DB SOT 기반 전체 증분 Realtime 동기화

GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)

## 작업 요약

- 대상 이슈: #42 `Task: Supabase Realtime 기반 경기방 데이터 동기화 도입`
- 단계 수: 4
- 작업 목적: DB를 유일한 SOT로 유지하면서 세부점수와 모든 경기방 공유 변경을 전체 snapshot이 아닌 typed delta로 실시간 배포한다.

기존에는 DB commit 뒤 서버가 별도 Realtime channel을 열어 broad event를 보내고, 일반 변경과 일부 점수 상태 전환이 `revalidatePath`·`router.refresh()`로 전체 RSC snapshot을 다시 읽었다. 최종 구현은 DB CAS update와 private Broadcast insert를 한 transaction으로 묶고, 13개 mutation을 10개 typed change와 방 단위 revision 하나로 전달한다. 편집·읽기 전용 access code는 같은 DB room UUID 기반 `realtimeKey`를 구독하므로 어느 링크에서 보더라도 동일 스트림을 받는다. 클라이언트는 정상 연결에서 변경분만 즉시 적용하고 DB 재조회는 초기 진입·revision 공백·실제 재연결·저장 실패 recovery로 제한한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/room-events.ts`, `src/domain/room-document.ts` | 10개 typed change envelope와 strict Zod parser, 재사용 schema를 정의했다. | 서버·브라우저 공통 Realtime 계약 |
| `src/server/room-application-service.ts`, `src/server/room-document-store.ts`, `src/server/rooms.ts` | 13개 mutation이 저장 후 authoritative delta를 commit 계약에 포함하게 했다. | 경기방 application mutation 전체 |
| `src/server/data/supabase.ts`, `supabase/schema.sql` | CAS update와 private `realtime.messages` strict insert를 원자화하고 service-role execute·authenticated receive-only RLS를 적용했다. | DB SOT, 원자 발행, Realtime 보안 |
| `src/app/actions/**` | application WebSocket publisher와 정상 mutation의 `revalidatePath`를 제거했다. | Server Action 지연·발행 수명주기 |
| `src/app/r/[roomCode]/**` | 10개 change immutable 적용, revision pending/recovery, private replay, 방·세부점수·승자 전용 입력 동기화를 구현했다. | 모든 경기방 클라이언트 화면 |
| `scripts/verify-local-supabase.mjs` | v1→v2 단일 쓰기, CAS 재시도, 원자 수신, CAS miss 미발행, topic 불일치 rollback, client 발행 거부를 실제 Supabase로 검증한다. | 로컬 통합 검증 |
| `tests/**` | event schema, 13개 mutation, revision 순서·복구, 구독 lifecycle와 DB 권한 회귀 테스트를 추가·보강했다. | 자동 회귀 방어 |
| `src/server/room-mutation-publisher.ts`, `src/server/data/realtime.ts` | request별 server Realtime channel 구현을 삭제했다. | 불필요한 post-commit 발행 경로 제거 |
| `docs/architecture.md` | DB SOT, typed delta, revision, private receive-only, 정상·복구 경계를 공식화했다. | 기여자용 공식 아키텍처 |
| `mydocs/plans/task_42*.md`, `mydocs/tech/task_42_realtime.md`, `mydocs/working/task_42_stage*.md` | 계획, 결정 근거, 단계별 구현·검증·측정 결과를 기록했다. | 하이퍼-워터폴 추적 문서 |

최종 보고서와 오늘할일 완료 처리, 최신 `main` 통합을 포함한 전체 변경은 47개 파일, 3,828줄 추가, 668줄 삭제다. 새 외부 패키지, 별도 event bus, 영속 outbox, JSONB 저장 구조 변경은 도입하지 않았다.

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| DB SOT·증분 Realtime 공식 기준 | `docs/architecture.md` | `docs/architecture.md` | OK | 구현계획서의 공식 아키텍처 위치와 일치한다. |
| mutation-event 매트릭스·발행 방식·측정 근거 | `mydocs/tech/task_42_realtime.md` | `mydocs/tech/task_42_realtime.md` | OK | 선택 전 조사와 최종 측정의 내부 기술 문서 위치가 일치한다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_42_stage1.md`~`task_42_stage4.md` | OK | 각 Stage 산출물과 같은 단계 커밋에 포함했다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_42_report.md` | OK | 구현계획서에서 승인한 최종 보고 위치와 일치한다. |

## 변경 전·후 정량 비교

동일 PC, 로컬 Next.js dev, 격리 Supabase, 두 브라우저 탭에서 M1 점수 `0 ↔ 1`을 각각 50회 측정했다. percentile은 nearest-rank 방식이다.

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| UI 클릭→다른 탭 DOM p50 | 448ms | 287ms |
| UI 클릭→다른 탭 DOM p95 | 3,291ms | 296ms |
| UI 클릭→다른 탭 DOM 최대 | 8,630ms | 297ms |
| 500ms 초과 표본 | 25/50 | 0/50 |
| DB 기준 시각→다른 탭 DOM p50 | 해당 경로 미구현 | 200ms |
| DB 기준 시각→다른 탭 DOM p95 | 해당 경로 미구현 | 227ms |
| DB 기준 시각→다른 탭 DOM 최대 | 해당 경로 미구현 | 230ms |
| 공유 event 계약 | broad event 2개 | typed change 10개 |
| 정상 일반 변경의 전체 RSC refresh | 사용 | 미사용 |
| 자동 테스트 | Task 시작 전 기준 | 202개 통과 |

DB 기준 시각은 같은 transaction의 `realtime.messages.inserted_at`이다. 이 값은 commit보다 먼저 정해지므로 측정값은 실제 commit 완료→DOM 지연보다 보수적인 상한이다. 변경 후 DB 기준 p95 227ms·최대 230ms는 Stage 4 수용 목표 p95 250ms 이하·최대 500ms 이하를 모두 만족한다.

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 13개 공유 mutation이 저장된 값으로 정확히 한 typed delta를 발행하고 무변경·실패는 미발행 | OK — mutation 계약 테스트와 격리 DB의 revision/message 수 대조가 통과했다. |
| DB commit과 Broadcast insert의 원자성 | OK — 동일 RPC transaction, CAS miss 미발행, topic 불일치·insert 실패 rollback을 실제 DB에서 확인했다. |
| 전체 문서·비밀값 미전송과 strict runtime parse | OK — 10개 discriminated union만 허용하고 full document·secret field·잘못된 revision을 거부한다. |
| authenticated browser의 private 수신·client 발행 거부 | OK — 로컬 Supabase 통합 검증과 receive-only RLS 자동 테스트가 통과했다. |
| 정상 event의 추가 fetch·RSC refresh 없는 즉시 적용 | OK — 두 탭 전체 mutation과 세부점수 50회에서 정상 경로의 RSC GET이 없었다. |
| 중복·과거·역전·누락 revision 처리와 DB recovery | OK — reducer 테스트, replay 중복, Realtime 실제 단절·재연결 후 DB 수렴을 확인했다. |
| 동시 입력 최종 일관성 | OK — 두 탭 동시 +1 뒤 CAS retry로 양쪽 화면과 DB가 4:0으로 수렴했다. |
| 세부점수 p95 250ms·최대 500ms 이하 | OK — DB 기준 p95 227ms, 최대 230ms, 250ms 초과 0/50이었다. |
| 전체 lint·테스트·production build | OK — `pnpm verify`: 199개 파일 lint, 202개 테스트, Next.js production build 통과. |
| 최신 `main`의 JSONB v2와 증분 이벤트 호환 | OK — 상태별 v2 match 구조를 그대로 typed delta로 사용하고, v1 읽기 무변경·최초 mutation v2 전환·CAS 재시도·원자 Broadcast를 격리 Supabase에서 함께 확인했다. |

### 단계별 검증 결과

- Stage 1: [`task_42_stage1.md`](../working/task_42_stage1.md) — 13개 mutation-event 매트릭스, 기준 지연, DB-origin 원자 발행 방식을 확정했다.
- Stage 2: [`task_42_stage2.md`](../working/task_42_stage2.md) — 원자적 strict Broadcast insert, typed delta 발행과 private receive-only 경계를 구현·검증했다.
- Stage 3: [`task_42_stage3.md`](../working/task_42_stage3.md) — 전 화면 delta 적용, revision buffer·DB recovery와 구독 lifecycle을 구현·검증했다.
- Stage 4: [`task_42_stage4.md`](../working/task_42_stage4.md) — 두 세션 전체 mutation, 동시 입력, 장애 복구, DB 대조와 50회 성능 기준을 통과했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 성능 수치는 같은 PC의 local dev·self-hosted Supabase 결과다. hosted 배포에서는 지역·네트워크·cold start를 포함한 운영 지연을 별도 관측해야 한다.
- private channel과 receive-only RLS는 로컬 통합 검증을 통과했지만 hosted Supabase 운영 프로젝트의 `Allow public access` 비활성화는 배포 환경에서 확인해야 한다.
- short replay는 최근 5분·최대 25개다. 더 큰 공백은 DB snapshot recovery로 최종 일관성을 유지하지만 정상 증분 경로보다 RSC 비용이 커진다.

### 후속 작업 후보

- hosted Supabase 배포 전에 Realtime public access 비활성화와 운영 지역의 p50·p95·최대 지연을 확인하는 배포 체크를 수행한다.
- recovery 발생률과 revision gap 빈도를 운영 관측 항목으로 추가할지는 실제 트래픽을 확인한 뒤 별도 이슈로 판단한다.

## 작업지시자 승인 요청

- Stage 4 완료 승인에 따라 이 최종 보고서와 수용 기준 검증 결과를 포함한 `main` 대상 PR을 게시한다.
