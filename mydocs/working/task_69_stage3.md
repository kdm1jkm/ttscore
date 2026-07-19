# Task #69 단계 보고서

GitHub Issue: [#69](https://github.com/kdm1jkm/ttscore/issues/69)
구현계획서: [`task_69_impl.md`](../plans/task_69_impl.md)
Stage: 3

## 단계 목적

Stage 2의 최초 서버 초기화·교환 Action을 상세점수 입력 화면에 연결하고, 현재 서버를 기존 좌우 표시와 분리해 편집·읽기 전용 화면에 표시했다. 서버 기준은 Stage 1의 pure function으로 계산하며, 로컬 `좌우 교체`는 표시 위치만 바꾸고 `서브 교환`은 공유 SOT를 변경하도록 UI 책임을 나눴다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-serve-display.ts` | A/B 기준 서버를 점수·듀스 규칙·좌우 표시 선호에 따라 화면 측면으로 변환하는 pure UI 모델 추가 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | active 세트 최초 서버 멱등 초기화 effect, 현재 서버 배지, `서브 교환` 조작과 pending·오류 안내 연결 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 이름 옆 `서브` 배지와 접근성 이름이 있는 텍스트 교환 버튼 추가 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 진행 중 읽기 전용 화면에 현재 서버 배지 표시 |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 최초 서버 초기화·교환 결과를 기존 revision·실시간 snapshot 흐름에 적용 |
| `tests/match-serve-display.test.ts` | 일반 교대, 듀스 교대, 로컬 좌우 교체, 최초 서버 부재 표시 테스트 |
| `tests/match-score-sync-model.test.ts` | `match.updated` 서버 필드가 transient draft에 보존되는지 검증 |
| `tests/room-access-ui.test.ts` | 상세점수 화면만 초기화·교환 UI를 노출하고 winner-only 화면에는 노출하지 않는지 검증 |
| `mydocs/orders/20260718.md` | #69를 Stage 3 완료보고 및 Stage 4 승인 대기 상태로 갱신 |
| `mydocs/working/task_69_stage3.md` | Stage 3 구현·검증·잔여 위험 보고서 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이며 기존 Client Component 진입점 수는 늘리지 않았다. 기존 점수 저장·실시간 구독·좌우 교체 동작은 유지하고, 상세점수 화면에만 서버 상태 배지와 별도 교환 조작을 추가했다. 최초 서버가 없는 보기 전용·완료 경기에는 초기화 요청을 보내지 않으며, winner-only 화면에는 관련 UI가 없다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/match-serve-display.test.ts tests/match-score-sync-model.test.ts tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts
node --env-file-if-exists=.env --test tests/match-input-draft.test.ts tests/match-input-sets-model.test.ts tests/architecture-boundaries.test.ts
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts tests/room-match-input.test.ts tests/room-write-access.test.ts
pnpm lint
node_modules/.bin/tsc.cmd --noEmit
git diff --check
```

결과:

- OK: Stage 3 전용 UI·표시·접근성·실시간 테스트 12개 통과.
- OK: 점수 입력 모델·Client Component 경계·아키텍처 테스트 15개 통과.
- OK: Stage 2 서버 회귀 테스트 25개 통과.
- OK: `pnpm lint`, 211개 파일 검사 완료.
- OK: TypeScript `--noEmit` 통과.
- OK: `git diff --check` 통과.
- 참고: `.env`가 없어 테스트 실행 시 환경 파일 없음 안내가 출력되었지만 해당 테스트는 모두 통과했다.

## 잔여 위험

- 자동화된 반응형·키보드·실제 브라우저 화면 수동 확인은 아직 수행하지 않았다. Stage 4의 직접 시나리오에서 모바일·데스크톱 배치, 포커스, pending·오류 표시를 확인한다.
- 최초 서버 초기화 effect는 서버 멱등성을 전제로 하며, 개발 모드 effect 중복 호출은 revision·난수·이벤트를 늘리지 않도록 Stage 2 계약을 사용한다.
- 세트 점수만 모드와 완료 경기에서 관련 표시·교환·초기화가 나타나지 않는 경로는 소스·접근성 테스트로 고정했으며 실제 화면은 Stage 4에서 재확인한다.

## 다음 단계 영향

- Stage 4는 신규 경기의 초기화·점수 변경·듀스·교환·세트 전환·완료와 v1/v2/v3 호환 문서를 하나의 통합 흐름으로 검증한다.
- 읽기 전용 클라이언트는 저장된 `initialServer`를 snapshot·realtime event에서 받아 pure 표시 모델로 계산하므로 별도 저장이나 이벤트가 필요 없다.
- Stage 4에서 전체 test·lint·build를 실행하고, 수동 확인 후 최종 보고서·PR 절차로 이동한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4 통합·호환·NoSQL 저장 JSON 검증으로 진행한다.
