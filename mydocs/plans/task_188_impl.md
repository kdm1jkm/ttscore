# Task 188 구현계획서

수행계획서: [`task_188.md`](task_188.md)
GitHub Issue: [#188](https://github.com/kdm1jkm/ttscore/issues/188)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 렌더링 기준선과 동적 경계 확정 | `next.config.ts`, 대상 App Router 경로, `tests/` | Next.js 16 가이드 대조, `pnpm build`, 대상 테스트 |
| 2 | Cache Components 기반 정적 셸 적용 | `next.config.ts`, `src/app/` 대상 경로, `tests/` | `pnpm build`, 렌더링 전략 회귀 테스트 |
| 3 | 최신성·통합 검증 | `mydocs/working/task_188_stage3.md` | lint·관련 테스트·build·필요 시 포트 10188 수동 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게, 이번 변경에서 새 제품 공식 문서는 만들지 않는다. 단계 보고서는 내부 작업 산출물로 `mydocs/working/`에, 최종 결과는 `mydocs/report/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 계획·단계·최종 보고서 | `mydocs/` | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | Issue별 내부 승인·검증 기록 |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 외부 계약 또는 사용자 안내 변경 없음 |

## Stage 1 — 렌더링 기준선과 동적 경계 확정

### 산출물

신규:

- `tests/` 아래 렌더링 전략 회귀 테스트 파일(기존 테스트 구조를 조사해 확정)
- `mydocs/working/task_188_stage1.md`

수정:

- `next.config.ts`
- `src/app/e/[eventCode]/page.tsx`
- `src/app/c/[competitionCode]/page.tsx`
- `src/app/r/[roomCode]/layout.tsx`
- 필요 시 해당 경로의 page·metadata 파일

### 변경 내용

- 의존성 설치 후 `node_modules/next/dist/docs/`의 Next.js 16 렌더링·Cache Components 가이드를 읽어, 현재 설치 버전의 `cacheComponents`, `connection`, `Suspense`, `use cache` 계약과 deprecation을 확정한다.
- 기본 빌드 route 출력과 각 경로의 요청 API·Supabase 접근·Realtime 초기화 관계를 기록한다.
- `force-dynamic`이 있는 이벤트·대회 페이지와 `headers()`를 쓰는 경기방 레이아웃에 대해, 동적 처리가 필요한 하위 트리만 요청 시 렌더링하도록 경계를 설계한다. 최신 스냅샷과 공유 메타데이터가 stale해질 수 있는 캐시는 도입하지 않는다.
- 이후 Stage의 구현을 보호할 소스 수준·빌드 출력 수준 회귀 테스트를 추가한다.

### 검증

```bash
pnpm install
pnpm test -- tests/event-competition-realtime.test.ts
pnpm build
git diff --check
```

### 커밋

```text
Task #188 Stage 1: 렌더링 전략 기준선 확정
```

## Stage 2 — Cache Components 기반 정적 셸 적용

### 산출물

신규:

- `mydocs/working/task_188_stage2.md`

수정:

- `next.config.ts`
- `src/app/page.tsx`
- `src/app/health/route.ts`
- `src/app/create/page.tsx`
- `src/app/e/[eventCode]/page.tsx`
- `src/app/c/[competitionCode]/page.tsx`
- `src/app/r/[roomCode]/layout.tsx`
- `src/app/r/[roomCode]/page.tsx`
- Stage 1에서 선택한 `tests/` 렌더링 전략 회귀 테스트

### 변경 내용

- Stage 1에서 현재 설치본의 지원을 확인한 경우에만 Cache Components를 활성화하고, 고정 UI·상태 확인 응답처럼 요청 데이터가 없는 부분의 정적 제공을 유지·명시한다.
- Cache Components에서 불필요하거나 지원되지 않는 `force-dynamic` 설정을 제거하고, 요청 헤더·URL 쿼리·최신 Supabase 스냅샷에 의존하는 하위 트리는 `connection()` 또는 `Suspense` 경계로 명시해 요청 시 렌더링한다.
- 데이터 접근 함수에 `use cache`를 적용하는 경우에는 immutable한 입력과 무효화 전략이 입증된 데이터로 한정한다. 경기 결과·참가자·이벤트·대회 스냅샷에는 장기 캐시를 적용하지 않는다.
- 기존 `revalidatePath`와 Realtime 구독을 유지하고, 빌드 출력에서 정적 셸과 동적 영역의 구성이 의도와 일치하는지 확인한다.

### 검증

```bash
pnpm test -- tests/event-competition-realtime.test.ts
pnpm build
git diff --check
```

### 커밋

```text
Task #188 Stage 2: 정적 셸과 동적 경계 적용
```

## Stage 3 — 최신성·통합 검증

### 산출물

신규:

- `mydocs/working/task_188_stage3.md`

수정:

- Stage 2 검증에서 회귀가 드러난 최소 범위의 `src/app/` 또는 `tests/` 파일

### 변경 내용

- 홈·상태 확인 경로의 정적 제공과 생성 화면의 URL 쿼리 반영을 확인한다.
- 경기방·이벤트·대회 경로에서 최신 초기 스냅샷, 서버 액션 뒤 갱신, Realtime 구독의 동작을 확인한다.
- 빌드 출력, 자동 테스트, 수동 확인의 결과를 단계 보고서에 기록하고, 확인 중 발견한 문제만 최소 범위로 수정한다.

### 검증

```bash
pnpm lint
pnpm test -- tests/event-competition-realtime.test.ts tests/http/health-route.test.ts tests/ui/home-advanced-menu.test.ts
pnpm build
pnpm start -p 10188
git diff --check
```

`pnpm start -p 10188`은 빌드 성공 후 필요한 수동 HTTP 확인 동안만 실행하고, 응답 확인 뒤 종료한다. 포트 점유 시 다른 포트로 바꾸지 않고 충돌을 기록한다.

### 커밋

```text
Task #188 Stage 3: 렌더링 전략 통합 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Cache Components의 설치본 가이드가 예상과 다르거나, 캐시 도입이 최신성 요구와 충돌하면 구현계획서를 갱신하고 다시 승인받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 해당 소스·테스트 변경과 `mydocs/working/task_188_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #188 Stage {N}: {핵심 내용 요약}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1에서 Next.js 16 설치본의 Cache Components 계약과 경계 설계가 확정된 후 진행한다.
- Stage 3은 Stage 2의 빌드·회귀 테스트 통과 및 Stage 2 완료보고서 승인 후 진행한다.

## 위험과 대응

- **Cache Components 전환 호환성**: Next.js 16은 캐시를 명시적으로 opt-in하며 기존 `force-dynamic` 접근과의 호환 조건이 다르다. 설치본 가이드와 빌드 오류를 우선 근거로 삼고, 필요한 `Suspense`·`connection()` 경계를 추가한다.
- **실시간 상태의 stale 제공**: Supabase 스냅샷과 요청 헤더에 의존하는 영역에는 `use cache`를 적용하지 않고, 서버 액션의 `revalidatePath`와 클라이언트 Realtime 구독을 회귀 테스트·수동 확인으로 검증한다.
- **의존성 미설치 상태**: 현재 worktree에는 `node_modules`가 없어 설치본 가이드를 아직 읽을 수 없다. Stage 1에서 lockfile 기준 설치 후 필수 가이드를 확인하며, 설치 실패 시 변경 없이 원인을 보고한다.

## 승인 요청 사항

- Cache Components를 활성화하는 방향과, 최신성이 필요한 데이터는 캐시하지 않고 요청 시 렌더링 경계로 보존하는 Stage 분할을 승인해 주십시오.
- 승인되면 Stage 1부터 구현·검증·단계 완료보고를 진행하겠습니다.
