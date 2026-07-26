# 최종 보고서 — 경기방 폴링·Realtime 재시도와 사용자 안내 개선

GitHub Issue: [#179](https://github.com/kdm1jkm/ttscore/issues/179)

## 작업 요약

- 대상 이슈: #179
- 단계 수: 4
- 작업 목적: Realtime의 즉시성을 유지하면서 독립 DB polling으로 저장 결과 수렴을 보장하고, 제한된 지수 백오프 재구독과 사용자 중심 연결 안내를 제공한다.

경기방의 진실 원천은 기존과 같이 DB snapshot으로 유지했다. foreground에서는 Realtime 상태와 무관하게 10초 기본 주기의 polling이 실행되며, 새 DB revision만 authoritative state로 반영한다. Realtime auth·channel 실패는 1초 base의 지수 백오프와 jitter로 재구독하고 2분 뒤 추가 시도를 멈춘다.

사용자 화면에서는 초기 연결과 정상 연결 중 메시지를 표시하지 않는다. 재시도 중에는 업데이트 지연 가능성만 짧게 안내하고, 최대 재시도 시간 초과 뒤에는 같은 안내와 새로고침 유도를 표시한다. 내부 auth/session/channel diagnostic은 비민감 code 계약과 테스트에 유지하되 사용자 store·문구와 분리했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/_live/room-sync-policy.ts` | polling·retry 상수, jitter delay, retry window, connection state·사용자 메시지 순수 함수 | 경기방 동기화 정책 |
| `src/app/r/[roomCode]/_live/room-polling-controller.ts` | foreground 반복 polling, visibility pause/resume, pending coalescing·fallback·cleanup | DB snapshot refresh lifecycle |
| `src/app/r/[roomCode]/_live/supabase-room-realtime.ts` | 제한된 auth/channel 재구독, generation guard, 성공 reset, 2분 watchdog, timer/channel cleanup | Supabase private Realtime client lifecycle |
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | connection state callback 추가, 개발 용어 사용자 메시지 제거, 내부 diagnostic 유지 | Realtime adapter port |
| `src/app/r/[roomCode]/_live/room-live-provider.tsx` | App Router refresh polling, visibility listener, snapshot 수신 release, connection state 연결 | 경기방 공용 client provider |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | 새 DB revision만 교체, 같은·과거·다른 room snapshot no-op, connection state 보존 | snapshot 수렴·optimistic state |
| `src/app/r/[roomCode]/_live/room-live-store.ts` | internal diagnostic 대신 connection state store action 제공 | 사용자 표시 상태 |
| `src/app/r/[roomCode]/_room/room-client.tsx` | retrying·exhausted에만 사용자 중심 Notice 표시 | 경기방 사용자 안내 |
| `tests/domain/room/room-sync-policy.test.ts` | interval·jitter·cap·retry window·메시지 계약 검증 | 순수 정책 회귀 방지 |
| `tests/domain/room/room-polling-controller.test.ts` | 반복 polling, visibility, coalescing, fallback, sync 오류·dispose 검증 | polling lifecycle 회귀 방지 |
| `tests/domain/room/room-realtime-lifecycle.test.ts` | auth/channel retry, backoff, cap, success reset, duplicate failure, watchdog 검증 | Realtime lifecycle 회귀 방지 |
| `tests/domain/room/room-live-model.test.ts` | revision 단조 증가, optimistic 상태 보존, connection state store 검증 | 상태 수렴 회귀 방지 |
| `tests/ui/room-access-ui.test.ts` | Realtime adapter와 DB polling provider의 경계·연결 확인 | UI/source boundary 회귀 방지 |
| `mydocs/plans/task_179.md`, `mydocs/plans/task_179_impl.md` | 승인된 수행·구현 계획 | 작업 추적 |
| `mydocs/working/task_179_stage1.md` ~ `task_179_stage4.md` | 단계별 구현·검증·환경 경계 기록 | 단계 추적 |
| `mydocs/report/task_179_report.md` | 수용 기준과 최종 결과 장기 보관 | 최종 보고 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 생성·이동·수정하지 않았다. 사용자 안내는 경기방 UI 코드의 제품 동작으로 반영했고, 계획·단계·최종 결과만 승인된 Hyper-Waterfall 산출물 위치에 기록했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현 계획서 | `mydocs/plans/` | `mydocs/plans/task_179.md`, `task_179_impl.md` | OK | 수행계획서의 문서 위치 판단과 일치 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_179_stage1.md` ~ `task_179_stage4.md` | OK | Stage별 산출물 위치 규칙과 일치 |
| 최종 결과보고서 | `mydocs/report/` | `mydocs/report/task_179_report.md` | OK | 최종 보고서 위치 규칙과 일치 |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 공개 사용법·API·아키텍처 계약 변경 없음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| foreground DB polling | 없음 | 기본 10,000ms, ±20% jitter, hidden pause, visible 즉시 refresh |
| Realtime 실패 복구 | diagnostic 1회 표시, custom 재구독 없음 | 1,000ms base 지수 증가, 30,000ms hard cap, ±20% jitter, 총 120,000ms window |
| 사용자 연결 상태 | auth/session/Realtime/구독/raw status 중심 문구 | 정상·초기 메시지 없음, 재시도 지연 안내, 한도 초과 지연+새로고침 안내 |
| polling snapshot 수렴 | full replacement가 revision 비교 없이 pending 상태 초기화 | 더 큰 revision만 교체, 같은·과거·다른 room snapshot no-op |
| Task 대상 테스트 | 27 tests | 40 tests, 40 pass |
| 전체 회귀 테스트 | Task 시작 시 기준 실행 없음 | 84 suites, 504 tests, 504 pass |
| 구현 소스 변경 | 해당 없음 | 8 files, +449 / -84 lines |
| 테스트 변경 | 해당 없음 | 5 files, +469 / -17 lines |
| browser WebSocket 차단 중 DB 수렴 | 없음 | 11,293ms, 최대 jitter polling tick 12초 이내 |
| 정상 Realtime 수렴 | 기존 즉시 경로 | 복구 세션에서 213ms |

라인 수는 Task 시작 기준 commit `5d0658df`부터 Stage 4 commit까지의 제품 소스·테스트 diff만 집계했다. 병렬로 `origin/main`에 반영된 다른 Task 변경은 포함하지 않았다.

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| Realtime 정상 연결 중 연결 메시지 없음 | OK — 정상 browser context의 경기방 화면에서 연결 불안정 Notice 미표시 |
| Realtime 재연결 중 짧은 사용자 안내 | OK — WebSocket 차단 context에서 업데이트 지연 가능성 안내 표시, 개발 용어·raw status 미표시 |
| 최대 재시도 시간 초과 후 안내와 새로고침 유도 | OK — fake clock으로 120초 watchdog, 추가 attempt 없음, `exhausted` 메시지 매핑 검증 |
| 어떤 Realtime 상태에서도 독립 polling 유지 | OK — polling controller는 connection state 입력이 없으며 정상·차단 context 모두 HTTP/RSC refresh 유지 |
| Realtime 미수신 상태에서 최신 DB 결과 반영 | OK — WebSocket 차단 context가 상세 점수 `0 → 1` 저장을 11,293ms 안에 반영 |
| base retry 기반 지수 백오프·jitter·유한 재시도 | OK — adapter 예약 `1s → 2s → 4s → 8s → 16s → 30s`, ±20% 정책, 2분 watchdog 테스트 통과 |
| 성공 복구 후 retry reset과 즉시 반영 | OK — 성공 상태가 timer·budget을 reset하고 새 정상 browser context가 다음 점수를 213ms 안에 반영 |
| 사용자에게 개발 구현 중심 문구 비노출 | OK — 메시지 순수 함수 금지 용어 테스트와 browser Notice 확인 통과 |
| polling snapshot이 optimistic 상태와 최신 revision 보존 | OK — 같은·과거·다른 room snapshot identity no-op, 더 큰 revision만 pending 정리 테스트 통과 |
| 기존 private channel·event·권한 계약 유지 | OK — lifecycle·mutation·architecture·UI 전체 회귀 포함 504 tests 통과 |
| 전체 정적·빌드 검증 | OK — Biome 307 files, Next.js 16.2.10 compile·TypeScript·page generation 통과 |
| 검증 자원 종료 | OK — app `10179`, Edge `9333` listener 0, Compose project 0, 임시 profile·script 삭제 |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_179_stage1.md) — Next.js 16.2.10 refresh 계약, polling/retry 순수 정책, revision 단조 증가를 19 tests로 고정했다.
- Stage 2: [단계 보고서](../working/task_179_stage2.md) — auth/channel 제한 재구독, generation guard, 성공 reset, 2분 watchdog을 12 tests로 검증했다.
- Stage 3: [단계 보고서](../working/task_179_stage3.md) — 독립 polling controller, store·provider·사용자 안내를 연결하고 targeted 40 tests, Biome, production build를 통과했다.
- Stage 4: [단계 보고서](../working/task_179_stage4.md) — 전체 504 tests와 정상·WebSocket 차단·polling 수렴·정상 복구 browser smoke, cleanup을 확인했다.

### 최종 통합 검증

최종 결과보고서 작성 직전 다음을 다시 실행했다.

```bash
pnpm lint
pnpm test
pnpm build
```

결과:

- OK — `pnpm lint`: 307 files, 0 error.
- OK — `pnpm test`: 84 suites, 504 tests, 504 pass, 0 fail.
- OK — `pnpm build`: Next.js 16.2.10 compile, TypeScript, page data, static page generation 통과.

## 잔여 위험과 후속 작업

### 잔여 위험

- browser background timer throttling과 모바일 절전 중에는 10초 polling 상한을 보장하지 않는다. visible 복귀 즉시 refresh로 최종 수렴한다.
- 최대 retry window 2분은 fake clock으로 검증했으며 실제 browser wall-clock 2분 smoke는 수행하지 않았다.
- production network jitter와 장시간 tab sleep은 로컬 headless Edge·Supabase 검증 범위 밖이다.
- `pnpm local:final`은 현재 `.env.local` 생성 전에 build한다. 새 worktree 첫 실행에서는 공개 Supabase env가 browser bundle에 포함되지 않아 Realtime smoke를 오판할 수 있다. 이번 최종 smoke는 생성된 env로 재build한 뒤 통과했다.

### 후속 작업 후보

- `local:final`의 build와 env 생성 순서를 Next.js public env inlining 계약에 맞게 정합화하는 별도 이슈 등록 검토.
- 필요 시 실제 배포 환경에서 장시간 background/foreground 복귀와 2분 retry exhaustion 관찰을 운영 smoke로 추가.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 `publish/task179` 원격 push와 `main` 대상 Open PR 게시 절차로 진행한다.
- 현재 작업지시자의 승인 범위는 최종보고서까지이므로 이 보고서 커밋 후 PR은 게시하지 않는다.
