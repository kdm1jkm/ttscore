# Task #69 단계 보고서

GitHub Issue: [#69](https://github.com/kdm1jkm/ttscore/issues/69)
구현계획서: [`task_69_impl.md`](../plans/task_69_impl.md)
Stage: 2

## 단계 목적

상세점수 경기의 active 세트에 `0:0`과 최초 서버 `initialServer`를 한 번만 영속화하고, 현재 서버 계산에 필요한 최소 데이터가 모든 편집 클라이언트에 `match.updated`로 전달되도록 서버·Server Action·쓰기 권한 경계를 연결했다. 서버 교환은 클라이언트가 목표 측면을 보내지 않고 서버가 저장된 값을 반전하도록 구현했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room-application-service.ts` | 상세점수 최초 서버 멱등 초기화, 서버 교환, CAS 재시도 시 난수 재사용, 기존 SOT 보존, 0:0 기준점 유지 구현 |
| `src/server/rooms.ts` | 최초 서버 초기화·교환 서비스와 최소 입력 타입 공개 |
| `src/app/actions/room-match-input.ts` | room code·UUID·세트 인덱스 화이트리스트 검증 및 서버 목표값 제외 |
| `src/app/actions/rooms.ts` | 기존 편집 권한·경기 쓰기 rate limit·`MatchDraftSaveResult`를 재사용하는 Server Action 추가 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts` | 초기화·교환 포트 계약 추가 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts` | 포트 계약을 실제 Server Action에 연결 |
| `tests/room-application-service.test.ts` | 최초 서버 1회 저장, 교환, CAS 난수 안정성, winner-only 격리, 0:0 기준점 회귀 고정 |
| `tests/room-realtime-mutations.test.ts` | 최초 서버가 `match.updated` authoritative payload로 전달되는지 검증 |
| `tests/room-match-input.test.ts` | 최소 입력·세트 인덱스 범위·클라이언트 서버값 제외 검증 |
| `tests/room-write-access.test.ts` | 보기 전용 코드의 초기화·교환 차단 검증 |
| `mydocs/orders/20260718.md` | #69를 Stage 2 완료보고 및 Stage 3 승인 대기 상태로 갱신 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이며 기존 점수 저장·실시간 이벤트·CAS API의 반환 구조는 유지했다. 별도 테이블이나 새 저장 필드는 추가하지 않고 기존 상세점수 세트의 `initialServer` 하나만 사용한다. 일반 점수 저장 시 클라이언트가 보낸 최초 서버를 신뢰하지 않고 저장된 세트 인덱스의 값을 보존한다. winner-only 문서는 기존 strict 계약대로 서버 키를 만들지 않는다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts tests/room-match-input.test.ts tests/room-write-access.test.ts
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts tests/architecture-boundaries.test.ts
pnpm lint
node_modules/.bin/tsc.cmd --noEmit
git diff --check
```

결과:

- OK: 서비스·실시간·입력·쓰기 권한 테스트 25개 통과.
- OK: 문서 codec·이벤트·아키텍처 경계 테스트 19개 통과.
- OK: `pnpm lint`, 202개 파일 검사 완료.
- OK: TypeScript `--noEmit` 통과.
- OK: `git diff --check` 통과.
- 참고: `.env`가 없어 테스트 실행 시 환경 파일 없음 안내가 출력되었지만 해당 테스트는 모두 통과했다.

## 잔여 위험

- Stage 3에서 경기 입력 화면이 active 세트 전환·마운트 시 초기화 Action을 호출하고 현재 서버를 표시해야 한다. 이번 Stage에서는 포트와 Action만 연결했으며 화면 노출은 아직 없다.
- 최초 서버 초기화 시 `0:0` draft가 생성되어 경기 상태가 `in_progress`가 되는 정책은 구현계획서의 승인된 설계를 따른다. Stage 4에서 새로고침·읽기 전용·세트 전환 통합 흐름을 확인한다.
- 기존 문서에 최초 서버가 없는 완료 세트의 보정 표시와 전체 호환 시나리오는 Stage 4에서 확인한다.

## 다음 단계 영향

- Stage 3은 `matchScoreAdapter.ensureServer`를 active 세트의 렌더 외부 effect에서 멱등 호출하고, `swapServer`를 별도 `서브 교환` 조작에 연결한다.
- 표시값은 `currentServer({ initialServer, playerAScore, playerBScore, targetPoints })` pure function과 기존 좌우 표시 선호를 조합한다. 서버 교환과 기존 로컬 `좌우 교체`를 별개 동작으로 유지한다.
- 저장 응답과 `match.updated` 모두 기존 revision·realtime 모델을 사용하므로 Stage 3은 별도 이벤트나 저장 구조를 만들 필요가 없다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 현재 서버 표시·서브 교환 UI 구현으로 진행한다.
