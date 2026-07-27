# Task 188 Stage 2 완료보고서

GitHub Issue: [#188](https://github.com/kdm1jkm/ttscore/issues/188)
구현계획서: [`task_188_impl.md`](../plans/task_188_impl.md)
Stage: 2

## 단계 목적

Next.js 16.2.10의 Cache Components를 활성화하고, 요청 정보나 최신 Supabase 스냅샷에 의존하지 않는 UI는 정적 HTML 셸로 prerender하면서 최신 데이터가 필요한 하위 트리만 요청 시 스트리밍하도록 경계를 적용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `next.config.ts` | `cacheComponents: true` 활성화 |
| `src/app/create/page.tsx` | 제목·레이아웃은 정적 셸에 유지하고 `searchParams` 해석과 설정 폼을 `Suspense` 아래로 이동 |
| `src/app/e/[eventCode]/page.tsx` | `force-dynamic` 제거, 동적 params와 최신 행사 모델 로드를 `Suspense` 아래로 이동 |
| `src/app/c/[competitionCode]/page.tsx` | `force-dynamic` 제거, 동적 params와 최신 대회 모델 로드를 `Suspense` 아래로 이동 |
| `src/app/r/[roomCode]/layout.tsx` | params·요청 헤더·최신 경기방 스냅샷·Realtime provider를 공유 `Suspense` 경계 아래로 이동 |
| `tests/event-competition-realtime.test.ts` | 기존 `force-dynamic` 계약을 Cache Components·`Suspense` 계약으로 갱신 |
| `tests/rendering-strategy.test.ts` | Cache Components 활성화와 경로별 정적 셸·요청 시 렌더링 경계를 검사하도록 갱신 |
| `mydocs/working/task_188_stage2.md` | Stage 2 변경, 빌드 분류, 검증 및 다음 단계 영향을 기록 |

## 본문 변경 정도 / 본문 무손실 여부

사용자 기능, URL, 서버 액션, Supabase 조회 및 Realtime 구독 로직은 변경하지 않았다. 기존 요청별 입력과 최신 스냅샷을 읽는 코드를 캐시하지 않고 `Suspense` 하위 컴포넌트로 이동했으며, 정적 fallback에는 경로별 로딩 상태만 추가했다.

## 검증 결과

실행 명령:

```bash
pnpm exec biome check next.config.ts 'src/app/c/[competitionCode]/page.tsx' src/app/create/page.tsx 'src/app/e/[eventCode]/page.tsx' 'src/app/r/[roomCode]/layout.tsx' tests/event-competition-realtime.test.ts tests/rendering-strategy.test.ts
pnpm test -- tests/event-competition-realtime.test.ts
pnpm build
git diff --check
```

결과:

- OK — Biome: 변경 파일 7개 검사, 오류 0개.
- OK — 테스트: 저장소 스크립트 계약에 따라 전체 521개 테스트 통과, 실패 0개.
- OK — Next.js 16.2.10 프로덕션 빌드: Cache Components 활성 상태로 컴파일·TypeScript·prerender 완료.
- OK — 빌드 route 분류:
  - 정적(`○`): `/`, `/_not-found`, `/health`
  - Partial Prerender(`◐`): `/create`, `/e/[eventCode]`, `/c/[competitionCode]`, `/r/[roomCode]` 및 모든 경기방 하위 경로
- OK — 최신 Supabase 스냅샷 함수에는 `use cache`를 추가하지 않았고, 기존 `revalidatePath`와 Realtime 코드도 변경하지 않았다.
- OK — `git diff --check`: 경고 없이 통과했다.

## 잔여 위험

- Cache Components의 React `Activity` 상태 보존이 폼·대화상자·Realtime 구독의 내비게이션 복귀 동작에 미치는 영향은 실제 브라우저 시나리오로 확인해야 한다.
- `/create?name=...` 초기값, 이벤트·대회 최신 모델, 경기방 공유 metadata와 초기 스냅샷이 production server에서 요청별로 유지되는지 Stage 3에서 확인해야 한다.
- 현재 fallback은 의미 요소 `<output>`과 짧은 로딩 문구를 사용한다. 실제 스트리밍 시 레이아웃 전환과 접근성 알림은 Stage 3 수동 확인 대상이다.

## 다음 단계 영향

- Stage 3에서 lint·관련 테스트·프로덕션 빌드를 다시 실행한다.
- Task 포트 `10188`의 production server에서 정적 경로 응답과 `/create` 쿼리 반영을 확인한다.
- 로컬 Supabase가 필요한 경기방·이벤트·대회 최신성 및 Realtime 시나리오는 실행 환경을 구성해 확인하고, 확인할 수 없는 항목은 검증 한계로 명시한다.
- 서버 종료 후 포트 `10188`에 리스너가 남지 않았는지 기록한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 최신성·통합 검증으로 진행한다.
