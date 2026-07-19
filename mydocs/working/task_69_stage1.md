# Task #69 Stage 1 완료 보고서

GitHub Issue: [#69](https://github.com/kdm1jkm/ttscore/issues/69)
구현계획서: [`task_69_impl.md`](../plans/task_69_impl.md)
Stage: 1

## 단계 목적

현재 서버와 최초 서버 교환 규칙을 UI·저장·난수에서 독립된 순수 함수로 만들고, 상세점수 결과·draft에만 `initialServer` 한 필드를 허용하는 최소 데이터 계약을 확정한다. 최신 v3 metadata+JSONB codec이 이 값을 canonical 키로 왕복하면서 기존 v1·v2·v3 문서의 필드 부재는 계속 읽고, winner-only 문서에는 해당 키를 허용하거나 보존하지 않게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/table-tennis-serve.ts` | 32줄. `ServeSide`, 현재 서버 계산, 반대 서버 변환, 값 판별 순수 함수를 추가했다. |
| `src/domain/tournament-types.ts` | 상세점수 `DetailedSetResult`에만 선택적 `initialServer`를 추가했다. |
| `src/domain/room-scoring.ts` | 상세점수 draft가 유효한 최초 서버를 sanitize·보존하고 의미 있는 draft 입력으로 판정하게 했다. |
| `src/domain/room-document.ts` | 상세점수 결과·draft strict schema에만 `initialServer: A | B`를 허용했다. |
| `src/domain/room-document-codec.ts` | 상세점수 projection·merge에서 최초 서버를 canonical known key로 처리하고 winner-only 저장 row의 동일 키를 거부했다. |
| `tests/table-tennis-serve.test.ts` | 109줄. 일반 2점 교대, 듀스 1점 교대, 사용자 정의 목표 점수, 양쪽 최초 서버, 결정성·입력 불변을 검증했다. |
| `tests/room-scoring.test.ts` | 유효·잘못된 최초 서버 sanitize와 점수 변경 시 SOT 보존 검증을 추가했다. |
| `tests/room-document.test.ts` | 상세점수 v3 canonical 왕복, v1·v2·v3 필드 부재 호환, invalid 값 거부, winner-only 키 거부·생략을 검증했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 점수·순위·승자전용 동작과 공개 함수 계약은 유지하고 타입·schema에 선택 필드를 추가한 additive 변경이다. winner-only variant는 기존 strict shape를 유지하며 서버 키가 섞인 저장 데이터만 새로 거부한다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/table-tennis-serve.test.ts tests/room-scoring.test.ts tests/room-document.test.ts
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts
pnpm lint
pnpm exec tsc --noEmit
git diff --check
```

결과:

- OK — 순수 함수·room scoring·v1/v2/v3 codec 테스트 26개 통과, 실패·skip 없음.
- OK — 구조 경계 테스트 4개 통과. 의존 방향, 순환, client/server module graph 위반 없음.
- OK — Biome가 202개 파일을 검사했고 오류나 자동 수정이 없었다.
- OK — TypeScript 전체 `--noEmit` 검증 통과.
- OK — `git diff --check` 경고 없음.
- 참고 — 로컬 `.env`가 없어 Node test가 환경파일 없이 계속 실행했으며, 이번 순수 도메인·codec 테스트는 외부 환경값을 사용하지 않는다.

## 잔여 위험

- 기존 상세점수 문서의 `initialServer` 부재는 호환을 위해 허용된다. 누락값을 무작위로 한 번 채우고 CAS 재시도에도 유지하는 동작은 Stage 2 범위다.
- Stage 1의 sanitizer는 필드를 안전하게 전달할 뿐 클라이언트 값을 영속 SOT로 신뢰하지 않는다. 저장 시 기존 SOT 보존과 명시적 교환만 허용하는 서버 경계는 Stage 2에서 구현한다.
- 현재 서버 표시는 아직 UI에 연결하지 않았으며 Stage 3 범위다.

## 다음 단계 영향

- Stage 2는 `currentServer`와 `oppositeServeSide`를 재구현하지 않고 이 도메인 모듈을 사용한다.
- 최초 서버 초기화·교환 Action은 클라이언트가 서버 값을 보내지 않게 하고, 서비스가 `initialServer`를 생성하거나 반전해야 한다.
- 저장 mutation은 `room-document-codec.ts`가 canonical known key로 처리하는 상세점수 필드를 유지하고 winner-only에는 생성하지 않아야 한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 무작위 초기화·교환 영속화와 실시간 동기화 구현으로 진행한다.
