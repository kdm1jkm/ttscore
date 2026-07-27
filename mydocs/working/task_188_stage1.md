# Task 188 Stage 1 완료보고서

GitHub Issue: [#188](https://github.com/kdm1jkm/ttscore/issues/188)
구현계획서: [`task_188_impl.md`](../plans/task_188_impl.md)
Stage: 1

## 단계 목적

Next.js 16.2.10 설치본의 Cache Components 계약과 현재 App Router 빌드 출력을 대조해 렌더링 기준선을 확정하고, Stage 2에서 적용할 정적 셸·요청 시 렌더링 경계를 실제 빌드 진단으로 검증한다. 확정된 기준선은 회귀 테스트로 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/rendering-strategy.test.ts` | 홈·상태 확인의 요청 API 비사용, 생성 화면의 `searchParams`, 이벤트·대회의 최신 스냅샷, 경기방 레이아웃의 요청 origin·스냅샷 의존성을 5개 기준선 테스트로 기록 |
| `mydocs/working/task_188_stage1.md` | 설치본 가이드 판단, 기준선·임시 마이그레이션 빌드 결과, Stage 2 경계와 잔여 위험 기록 |

조사 중 `next.config.ts`, `/create`, 이벤트·대회 페이지, 경기방 레이아웃에 Cache Components 설정과 `Suspense` 경계를 임시 적용해 빌드 진단을 확인했다. 성공 결과를 확보한 뒤 조사용 변경은 모두 원복했으며, 해당 제품 변경은 Stage 2 산출물로 남겼다.

## 본문 변경 정도 / 본문 무손실 여부

제품 소스와 사용자 동작은 변경하지 않았다. 새 테스트는 현재 렌더링 기준선을 읽기 전용으로 검사하며 런타임 코드에 포함되지 않는다. 조사용 임시 변경은 `git diff` 기준으로 완전히 원복했다.

## 검증 결과

실행 명령:

```bash
pnpm install --frozen-lockfile
pnpm test -- tests/event-competition-realtime.test.ts
pnpm build
git diff --check
```

결과:

- OK — `pnpm install --frozen-lockfile`: lockfile 변경 없이 Next.js 16.2.10을 포함한 462개 패키지를 설치했다.
- OK — 설치본 `node_modules/next/dist/docs/`의 Caching, Migrating to Cache Components, `connection`, `headers`, `cacheComponents`, Route Segment Config, `use cache` 문서를 확인했다.
- OK — `pnpm test -- tests/event-competition-realtime.test.ts`: 저장소 스크립트 계약에 따라 전체 테스트가 실행됐으며 521개 통과, 실패 0개다. 새 `app rendering strategy baseline` 5개 테스트도 통과했다.
- OK — 기준선 `pnpm build`: `/`만 정적(`○`)이고 `/health`, `/create`, 이벤트·대회·경기방 경로는 동적(`ƒ`)인 현재 분류를 확인했다.
- OK — 임시 Cache Components 진단 빌드:
  - `cacheComponents: true`만 적용하면 이벤트·대회 페이지의 `dynamic = "force-dynamic"` 두 곳이 비호환 오류로 식별됐다.
  - 해당 설정을 임시 제거하면 `/create`의 `searchParams`가 `Suspense` 밖에 있다는 `blocking-route` 오류가 확인됐다.
  - 생성 화면 경계 뒤에는 이벤트·대회, 이어서 경기방 레이아웃의 uncached/runtime 접근이 순서대로 경계 대상으로 확인됐다.
  - 생성 화면의 폼 초기값, 이벤트·대회 콘솔, 경기방 provider를 각각 `Suspense` 아래로 임시 이동한 빌드는 성공했다. `/health`는 정적(`○`), `/create`·이벤트·대회·모든 경기방 경로는 Partial Prerender(`◐`)로 분류됐다.
- OK — `git diff --check`: 경고 없이 통과했다.
- 참고 — 최초 샌드박스 테스트는 pnpm 링크 대상 패키지 읽기 `EPERM`으로 실패했으나, 동일 명령을 권한 승인 환경에서 재실행해 521개 전체 통과를 확인했다. 코드·테스트 실패는 아니었다.

## 잔여 위험

- Stage 2에서 `Suspense fallback={null}`을 그대로 사용하면 정적 셸의 사용자 피드백이 비어 보일 수 있다. 기존 디자인과 접근성을 해치지 않는 최소 fallback을 경로별로 선택해야 한다.
- Cache Components는 클라이언트 내비게이션 시 React `Activity`로 상태를 보존한다. 폼·대화상자·Realtime 구독이 기존의 unmount를 초기화 신호로 사용하지 않는지 Stage 2·3에서 검증해야 한다.
- 경기방 `generateMetadata`도 요청 헤더와 최신 스냅샷을 읽는다. 임시 빌드는 부모 경계로 성공했지만, 공유 메타데이터 최신성과 중복 스냅샷 읽기는 수동 시나리오에서 확인해야 한다.

## 다음 단계 영향

- `next.config.ts`에 `cacheComponents: true`를 적용하고 이벤트·대회의 `force-dynamic`을 제거한다.
- `/create`는 제목·셸을 정적으로 유지하고 `searchParams` 해석과 `CreateRoomSetup`만 `Suspense` 아래로 이동한다.
- 이벤트·대회 페이지는 `params`와 최신 모델 로드를 `Suspense` 아래의 요청 시 컴포넌트로 이동한다.
- 경기방 레이아웃은 `params`·`headers()`·최신 스냅샷·Realtime provider를 하나의 `Suspense` 경계 아래에 유지해 하위 모든 경기방 경로가 Partial Prerender가 되도록 한다.
- 최신 Supabase 스냅샷에는 `use cache`를 적용하지 않는다. `/health`는 Cache Components의 자동 prerender 결과를 사용한다.
- `tests/rendering-strategy.test.ts`는 Stage 2 최종 계약인 Cache Components 활성화, `force-dynamic` 제거, 경로별 `Suspense` 경계를 검사하도록 갱신한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 Cache Components 기반 정적 셸 적용으로 진행한다.
