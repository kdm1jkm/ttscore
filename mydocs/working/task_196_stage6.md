# Task #196 Stage 6 완료보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)
구현계획서: [`task_196_impl.md`](../plans/task_196_impl.md)
Stage: 6

## 단계 목적

제품 UI를 실제 사용 route 가까이에 두고, 공유할 이유가 있는 UI만 공용 component로 올린다. 게시 전 리뷰에서 작업지시자가 Tailwind 계층 강제 분리 요구를 해제했으므로, JSX와 Tailwind를 같은 파일에서 읽을 수 있는 Next.js 공존 배치를 최종 구조로 선택한다.

## 산출물

| 경로 | 변경 요약 |
|---|---|
| `src/app/_home/**` | 홈 전용 UI를 app 루트의 private 디렉터리에 모았다. |
| `src/app/_resources/**`, `src/app/_client/**` | Event·Competition이 공유하는 Realtime·stale recovery와 browser Supabase client를 명시했다. |
| `src/app/e/[eventCode]/event-console.tsx`, `src/app/c/[competitionCode]/competition-console.tsx` | route 전용 console을 소유 route 옆에 배치했다. |
| `src/components/ttscore/room-setup/**` | `/create`와 Room setup이 함께 쓰는 네 control을 route-private 폴더에서 공용 제품 UI로 옮겼다. |
| `src/app/**`, `src/components/ttscore/**` | JSX 의미 구조와 Tailwind 표현을 한 파일에 공존시켰다. |
| `src/components/ui/**` | 실제로 재사용되는 범용 primitive만 유지한다. route mirror와 appearance factory를 제거했다. |
| `scripts/verify-local-supabase.mjs` | 이동된 Room codec과 application service의 현재 경로를 import한다. |
| `package.json` | `pnpm test`의 재귀 glob을 인용해 POSIX shell 선확장을 막았다. |
| `tests/architecture/architecture-boundaries.test.ts` | `components/ui`가 다른 UI primitive와 `src/lib`만 참조하도록 문서 계약 전체를 강제한다. |
| `docs/architecture.md`, `docs/testing.md` | UI 공존 배치, 누락된 tournament 테스트 책임과 변하기 쉬운 수치의 보고서 분리를 반영했다. |

## 게시 전 리뷰 보정

- 삭제된 두 모듈을 import하던 local Supabase 검증 경로를 바로잡고 회귀 검사를 추가했다.
- POSIX shell에서 `tests/**/*.test.ts`가 먼저 확장되던 `pnpm test`를 인용하고 package script 계약 테스트를 추가했다.
- `components/ui` 경계 검사를 `components/ttscore` 한 곳만 금지하는 방식에서 허용 대상 전체를 검사하는 방식으로 강화했다.
- `/create`가 `/r/[roomCode]/_controls`를 import하던 경로 의미 위반을 제거했다.
- 42개 appearance/mirror 파일, runtime appearance factory, 순번형 part 221개와 mirror-aware test helper를 제거했다.
- `docs/testing.md`의 순간 test·coverage 수치를 제거하고 `tests/domain/tournament` 책임을 추가했다.

## 본문 변경 정도 / 본문 무손실 여부

Stage 6 중간 UI 추상화만 제거하고 Stage 5에서 확인한 JSX, Tailwind class, 사용자 문구, 접근성 속성과 동작을 복원했다. Stage 1~5의 domain·server·test 계층화와 Stage 6의 route 소유 위치는 유지했다. 저장 schema, Server Action 공개 입력·반환, application service transaction과 Realtime 계약은 변경하지 않았다.

## 검증 결과

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm test
pnpm verify
git diff --check
```

- OK — TypeScript와 Biome 320개 파일 검사가 통과했다.
- OK — 104개 파일의 505개 테스트·84개 suite가 모두 통과했다.
- OK — 전체 coverage Line 91.35%, Branch 84.40%, Functions 90.93%로 gate를 통과했다.
- OK — 핵심 coverage Line 94.56%, Branch 87.38%, Functions 95.63%로 gate를 통과했다.
- OK — Next.js 16.2.10 production build가 통과했다.
- OK — `/`, `/create`를 1440×900과 390×844, light/dark에서 확인했고 의미 구조·반응형 배치·색상과 가로 overflow가 Stage 5 기준과 같았다.
- OK — browser tab, viewport override, 개발 서버·로그와 포트 10196을 정리했다.

## 잔여 위험

- Supabase fixture가 없는 환경이어서 Event·Competition·Room 데이터 화면의 직접 브라우저 회귀는 수행하지 못했다. 관련 source 계약, application/integration 테스트와 build는 통과했다.
- local Supabase 전체 시나리오는 `.env.local`과 Docker stack이 필요한 별도 통합 검증이다. 이번 피드백은 ESM import 경로를 자동 검사하고 전체 스크립트 실행 환경은 만들지 않았다.

## 다음 단계 영향

- 최종보고서는 UI 계층 강제 분리 결과를 제거하고 공존 배치·검증 보정 결과와 현재 수치를 사용한다.
- 원격 게시 전에는 이 보정 커밋을 포함한 clean working tree와 `pnpm verify` 결과를 사용한다.

## 승인 요청

- 작업지시자가 게시 전 피드백 반영을 지시했으므로 Stage 6 보고서와 최종보고서를 실제 구조와 검증 결과에 맞게 갱신한다.
