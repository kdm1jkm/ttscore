# Task #171 최종 보고서

GitHub Issue: [#171](https://github.com/kdm1jkm/ttscore/issues/171)

## 작업 요약

- 대상 이슈: #171
- 단계 수: 4
- 작업 목적: 경기방 Realtime의 common/FE/BE 계층 경계를 명확히 하고, Realtime 실패를 사용자와 FE 상태가 관찰할 수 있게 보강한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/room-match-results.ts` | match score mutation input/result 공통 contract와 `broadcast-delayed` warning 추가 | FE/BE 공통 타입 경계 |
| `src/server/room-application-service.ts` | match mutation 결과에 Realtime delivery warning 매핑 추가 | BE mutation orchestration |
| `src/server/rooms.ts` | match mutation 타입 export를 domain contract 기준으로 정리 | server wrapper 타입 경계 |
| `src/app/actions/room-action-mutators.ts` | match draft result 타입을 domain contract에서 참조 | server action helper 타입 경계 |
| `src/app/actions/room-match-input.ts` | server wrapper 타입 의존을 domain contract로 대체 | server action input parser |
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | Realtime diagnostic 메시지 매핑 추가 | FE Realtime receive port |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | `realtimeDiagnostic` 상태와 diagnostic event 처리 추가 | FE live state reducer |
| `src/app/r/[roomCode]/_live/room-live-store.ts` | `receiveDiagnostic` store action 추가 | FE live Zustand store |
| `src/app/r/[roomCode]/_live/room-live-provider.tsx` | Supabase adapter `onDiagnostic`을 store에 연결 | FE Realtime Provider wiring |
| `src/app/r/[roomCode]/_room/room-client.tsx` | 기존 `Notice` 패턴으로 Realtime diagnostic 표시 | 경기방 UI |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts` | FE score port 타입을 domain contract로 변경 | match score FE port |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts` | FE sync model 타입을 domain contract로 변경 | match score FE model |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 저장 성공 후 Broadcast 지연 warning 메시지 표시 | match score FE hook |
| `tests/architecture/client-component-boundaries.test.ts` | match score client contract의 server import 금지 회귀 테스트 추가 | architecture guard |
| `tests/domain/room/room-live-model.test.ts` | diagnostic state 저장/해제/store action 테스트 추가 | FE live state contract |
| `tests/domain/room/room-realtime-mutations.test.ts` | match save result의 Broadcast warning 테스트 추가 | BE delivery policy |
| `mydocs/plans/task_171_impl.md` | 구현계획서 작성 | Hyper-Waterfall 산출물 |
| `mydocs/working/task_171_stage1.md` | Stage 1 보고서 작성 | Hyper-Waterfall 산출물 |
| `mydocs/working/task_171_stage2.md` | Stage 2 보고서 작성 | Hyper-Waterfall 산출물 |
| `mydocs/working/task_171_stage3.md` | Stage 3 보고서 작성 | Hyper-Waterfall 산출물 |
| `mydocs/report/task_171_report.md` | 최종 보고서 작성 | Hyper-Waterfall 산출물 |

## 문서 위치 검증

제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 공식 문서는 생성·수정하지 않았다. 작업 산출물은 수행계획서의 문서 위치 판단대로 `mydocs/` 하위에만 작성했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `task_171_impl.md` | `mydocs/plans/` | `mydocs/plans/task_171_impl.md` | OK | 수행계획서와 일치 |
| `task_171_stage1.md` | `mydocs/working/` | `mydocs/working/task_171_stage1.md` | OK | 수행계획서와 일치 |
| `task_171_stage2.md` | `mydocs/working/` | `mydocs/working/task_171_stage2.md` | OK | 수행계획서와 일치 |
| `task_171_stage3.md` | `mydocs/working/` | `mydocs/working/task_171_stage3.md` | OK | 수행계획서와 일치 |
| `task_171_report.md` | `mydocs/report/` | `mydocs/report/task_171_report.md` | OK | 수행계획서와 일치 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 통합 단독 테스트 통과 수 | 24개 기준 점검 통과 | 46개 관련 테스트 통과 |
| match score FE contract server import guard | 없음 | `client-component-boundaries.test.ts`에 회귀 테스트 추가 |
| FE Realtime diagnostic UI 연결 | adapter callback까지만 존재 | Provider/store/state/UI Notice까지 연결 |
| match save Broadcast failure 표시 | server result 내부 delivery status 중심 | FE에 `broadcast-delayed` warning 메시지 전달 |
| local adapter | 제품 concrete adapter 없음 | 새 구현 없음. 제품 흐름 요구가 없어 port/mock 경계 유지로 명시 판단 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| client runtime graph가 server module을 포함하지 않는 기존 보장이 유지된다 | OK — architecture/client boundary 테스트 통과 |
| FE match score sync의 서버 타입 결합이 제거되거나 common contract로 이동된다 | OK — `src/domain/room-match-results.ts` 추가, match score FE contract의 server import 금지 테스트 추가 |
| FE Realtime diagnostic이 Provider/store/UI 중 적절한 경계까지 전달된다 | OK — `receiveDiagnostic`, `realtimeDiagnostic`, `Notice` 연결과 room live model 테스트 추가 |
| BE mutation 결과에서 persistence 성공과 Broadcast 실패가 구분되는 정책이 테스트로 유지된다 | OK — 기존 realtime publish 분리 테스트 유지, match save warning 테스트 추가 |
| local adapter를 구현하지 않는다면 이유와 대체 검증 경로가 명시된다 | OK — 수행계획서, 구현계획서, Stage 1 보고서, 본 최종 보고서에 제외 판단 기록 |

### 단계별 검증 결과

- Stage 1: [mydocs/working/task_171_stage1.md](../working/task_171_stage1.md) — architecture/client boundary 테스트 7개 통과, `git diff --check` 통과.
- Stage 2: [mydocs/working/task_171_stage2.md](../working/task_171_stage2.md) — client boundary, room live model, room realtime lifecycle 테스트 21개 통과, `git diff --check` 통과.
- Stage 3: [mydocs/working/task_171_stage3.md](../working/task_171_stage3.md) — room realtime mutations, supabase realtime publish 테스트 15개 통과, `git diff --check` 통과.

### 최종 통합 검증

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-live-model.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/domain/match/room-match-input.test.ts tests/integration/supabase/realtime-publish.test.ts
corepack pnpm lint
git diff --check
corepack pnpm verify
```

결과:

- OK: 관련 테스트 46개 통과, 실패 0개.
- OK: `corepack pnpm lint` — Biome checked 301 files, 오류 없음.
- OK: `git diff --check` 출력 없음.
- OK: `corepack pnpm verify` — 전체 테스트 481개 통과, coverage 기준 통과, `next build` TypeScript/build 통과.

### 수동/시나리오 검증

| 시나리오 | 확인 절차 | 결과 | 자료 |
|---|---|---|---|
| Next.js 앱 실행 가능성 | `cmd.exe /c corepack pnpm exec next dev -p 10171`로 dev server 시작, 브라우저에서 `http://127.0.0.1:10171/` 접속 | OK — 제목 `TTScore`, 만들기/행사/대회 입력 요소 관찰 | Browser observe 결과 |
| 서버 종료 | `task171-next` dev server stop | OK — 프로세스 종료 확인 | Hub stop 결과 |

## 잔여 위험과 후속 작업

### 잔여 위험

- Realtime diagnostic은 실패를 관찰 가능하게 만들지만 자동 재구독 정책은 바꾸지 않았다.
- Broadcast warning은 match score 저장 경로에 우선 적용했다. setup form action처럼 반환값을 UI가 소비하지 않는 mutation은 기존 정책을 유지한다.
- local adapter는 제품 concrete 구현을 추가하지 않았다. 현재 요구는 계층 경계와 오류 관찰성 개선이고, 기존 port/mock/local verification으로 대체 가능하다고 판단했다.

### 후속 작업 후보

- Realtime 자동 재구독/backoff 정책이 필요하면 별도 이슈로 분리한다.
- setup form action 계열에도 Realtime delivery warning UX가 필요하면 별도 이슈로 확장한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
