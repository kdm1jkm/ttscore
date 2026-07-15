# Task #32 Stage 2 구조 경계 적용 완료 보고서

GitHub Issue: [#32](https://github.com/kdm1jkm/ttscore/issues/32)
구현계획서: [`task_32_impl.md`](../plans/task_32_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 선정한 Next.js 공존 배치형 실용 계층 구조를 실제 코드에 반영한다. 클라이언트와 서버가 함께 사용하는 순수 규칙을 `src/domain`, Supabase 관련 구현을 `src/server/data`로 구분하고 의존 방향과 순환 참조를 자동 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/**` | 순수 경기방·대회 규칙 20개 이동, Realtime 공유 계약 `room-events.ts` 추가 |
| `src/server/data/**` | Supabase, Realtime, 요청 제한과 키 모듈 4개 이동 |
| `src/server/room-application-service.ts` | 도메인 경로 적용과 `LoadedRoom` 역참조 제거 |
| `src/server/room-snapshot-projector.ts` | `LoadedRoom` 타입 소유권 이전과 도메인 경로 적용 |
| `src/server/room-mutation-publisher.ts`, `src/server/rooms.ts` | 공유 이벤트 계약과 데이터 접근 조합 경로 적용 |
| `src/app/**`, 기존 `tests/**` | Stage 1에서 고정한 직접 소비자 import 경로 정리 |
| `tests/architecture-boundaries.test.ts` | 계층 방향, 순환, 클라이언트 그래프와 `server-only` 경계 테스트 4개 추가 |
| `mydocs/orders/20260715.md` | #32를 Stage 2 완료 후 승인 대기로 기록 |
| `mydocs/working/task_32_stage2.md` | Stage 2 변경과 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 사용자 기능, 함수 이름, 함수 본문 동작, Supabase 스키마와 저장 문서 계약은 유지했다. 24개 기존 파일은 Git rename 기준 91~100% 유사도로 이동됐고, Realtime 구현은 이벤트 타입을 공유 도메인 계약으로 옮겨 69% 유사도로 기록됐다.

본문 변경은 다음으로 제한했다.

- `HandicapFormula`, `HandicapSettings` 소유권을 `room-types.ts`로 이동하고 기존 `room-handicap.ts`에서 type re-export 유지
- `LoadedRoom` 타입 소유권을 `room-snapshot-projector.ts`로 이동해 type-only 순환 제거
- Realtime 이벤트 타입을 `src/domain/room-events.ts`로 분리
- `src/server/data/rate-limit.ts`에 `server-only` 표시 추가
- 이동에 따른 import/export 경로와 Biome import 순서 정리

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts tests/rate-limit.test.ts tests/room-application-service.test.ts tests/room-handicap.test.ts tests/room-live-model.test.ts tests/room-mutation-publisher.test.ts tests/room-scoring.test.ts tests/room-standings.test.ts tests/tournament.test.ts
pnpm lint
pnpm test
git diff --check
```

결과:

- OK: 경계 테스트 4개 통과
  - 계층별 허용 의존 방향 준수
  - type-only를 포함한 로컬 import/export 순환 0건
  - `use server` 경계를 제외한 클라이언트 값 그래프의 `src/server` 진입 0건
  - `src/server/data`의 서버 전용 모듈에 `server-only` 표시 확인
- OK: 구조 변경 직접 관련 테스트 64개 통과
- OK: `pnpm lint`가 188개 파일을 오류 없이 검사
- OK: `pnpm test` 전체 154개 통과, 실패·취소·건너뜀 0개
- OK: TypeScript AST 기반 로컬 import 확인에서 미해결 경로 0건
- OK: 변경 파일은 Stage 1에서 고정한 이동 24개와 직접 소비자 70개, 신규 계약·테스트와 단계 운영 문서로 제한됨
- OK: `git diff --check`가 경고 없이 통과

검증 환경에는 `.env`가 없어 Node 테스트가 환경 파일 없이 계속 실행됐으며, 이번 Stage의 단위·구조 테스트는 외부 Supabase 연결을 요구하지 않았다.

## 잔여 위험

- Next.js production build와 타입 통합 검증은 구현계획에 따라 Stage 3의 `pnpm verify`에서 실행한다.
- 실제 Supabase를 사용하는 방 생성·점수 입력 수동 회귀는 유효한 로컬 환경값이 없어 아직 실행하지 않았다. Stage 3에서 가능한 환경을 재확인하고, 없으면 검증 한계로 명시한다.
- 경계 테스트는 현재 저장소의 정적 TypeScript import/export를 대상으로 하며 런타임 생성 모듈은 범위에 포함하지 않는다.

## 다음 단계 영향

- Stage 3 공식 문서는 `src/app`, `src/components`, `src/domain`, `src/lib`, `src/server`, `src/server/data`의 책임과 허용 의존 방향을 실제 경로 예시로 설명한다.
- `tests/architecture-boundaries.test.ts`를 새 파일 배치와 구조 변경의 지속 검증 명령으로 문서화한다.
- `pnpm verify`로 lint, 전체 테스트와 Next.js production build를 통합 검증한다.
- 로컬 개발 서버를 사용하면 검증 후 반드시 종료한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 공식 문서와 통합 회귀 검증으로 진행한다.
