# Task #196 최종 보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)

## 작업 요약

- 대상 이슈: #196
- 단계 수: 7
- 작업 목적: LLM 없이도 사람이 경로, 파일명, 의존 방향과 JSX 의미 구조만으로 저장소를 읽고 변경 위치를 예측할 수 있게 전면 재구성한다.

평면 접두사 군집을 제품 리소스 디렉터리로 바꾸고, 범용 코드와 제품 소유 코드를 분리했다. 서버와 Server Action도 같은 리소스 구조로 맞췄으며, 독립 입력·출력이 있는 대형 순수 책임만 분해했다. UI는 게시 전 피드백과 작업지시자의 요구 변경에 따라 route-local JSX와 Tailwind를 공존 배치하고 실제 재사용 primitive만 공유한다. Stage 7에서 최종 구조 문서의 배치 기준과 예시 경로를 실제 트리에 맞게 보정했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/{room,match,competition,event,resource}/**` | 평면 접두사 파일을 제품 의미와 소유권별로 계층화하고 facade barrel을 제거했다. | 순수 도메인 규칙과 저장 문서 계약 |
| `src/server/{room,competition,event}/**` | application service, port, projector와 composition을 리소스별로 모았다. | 서버 유스케이스 탐색과 의존 방향 |
| `src/server/data/{supabase,realtime,rate-limit}/**` | 단일 기술 구현 파일을 실제 외부 경계와 리소스별 구현으로 분리했다. | DB, Broadcast, rate limit adapter |
| `src/app/_actions/{room,competition,event,shared}/**` | 평면 Server Action을 private resource 디렉터리로 이동했다. | mutation 진입점과 route 제외 경계 |
| `src/domain/competition/dsl/**` | parse, graph, semantic, compile 책임을 분리하고 짧은 compile 진입점을 유지했다. | Competition DSL 검증·IR 생성 |
| `src/server/room/{match-mutation,competition-room-record}.ts` | transaction 밖에서 독립적인 문서 변환을 대형 service에서 분리했다. | Room mutation과 Competition-owned Room 생성 |
| `src/domain/room/document-extensions.ts` | 알 수 없는 저장 문서 확장 필드 복사·병합을 codec에서 분리했다. | 저장 문서 전후 호환성 |
| `tests/{app,domain,server,integration,http,ui,architecture}/**` | source 소유권과 실행 경계에 맞게 테스트를 재배치하고 중복 wrapper를 제거했다. | 테스트 탐색과 고유 수집 |
| `src/app/_home/**`, `src/app/_resources/**`, route-local UI | app root의 홈·공유 리소스·route 전용 UI를 실제 소유 위치로 이동했다. | App Router 탐색과 client 경계 |
| `src/components/ttscore/room-setup/**` | `/create`와 Room setup이 공유하는 control을 route-private 폴더 밖으로 이동했다. | 공용 제품 UI와 경로 의미 |
| `src/components/ui/**` | route mirror 없이 실제로 재사용되는 범용 primitive만 유지한다. | 접근성 primitive와 디자인 토큰 |
| `src/components/ttscore/**`, `src/app/**` | JSX와 Tailwind를 사용 위치에 공존 배치한다. | 실제 제품 UI와 접근성 |
| `tests/architecture/architecture-boundaries.test.ts` | 계층 의존, cycle, client/server와 `components/ui` 허용 의존 전체를 강제한다. | 구조 회귀 방지 |
| `scripts/verify-local-supabase.mjs`, `package.json` | 이동된 import를 복구하고 POSIX-safe recursive test glob을 사용한다. | 로컬 Supabase와 전체 test 실행 |
| `docs/architecture.md`, `docs/testing.md` | 최종 경로, UI 탐색 규칙, route-local Tailwind 공존 배치와 테스트 실행 계약을 공식화했다. | 유지보수자 문서 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 공식 아키텍처 문서 | `docs/architecture.md` | `docs/architecture.md` | OK | 승인된 구조 계약과 최종 UI 계층을 기존 공식 문서에 필요한 만큼 반영했다. |
| 공식 테스트 문서 | 필요 시 `docs/testing.md` | `docs/testing.md` | OK | 테스트 경로와 고유 수집 계약이 바뀌어 기존 문서를 갱신했다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_196_impl.md` | OK | 승인된 6개 Stage 계획과 Stage 7 게시 전 보정을 보존했다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_196_stage1.md` ~ `task_196_stage7.md` | OK | 각 단계 코드·문서·검증과 같은 단계 커밋에 기록했다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_196_report.md` | OK | 중앙 최종보고서 템플릿을 사용했다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| `src/domain` 루트 평면 파일 | 42개 | 0개 |
| `src/server` 전체가 평면이던 파일 | 23개 | 루트 공통 경계 4개, 나머지는 리소스·기술 디렉터리 |
| `src/lib` 파일 | 17개 | 범용 helper 7개 |
| Room application service | 1,500줄 | 1,120줄 |
| Competition DSL compiler | 780줄 | 42줄 진입점 + 책임별 모듈 |
| 테스트 루트 파일 | 110개(중복 wrapper 6개 포함) | 0개 |
| 고유 테스트 | 503개 | 505개(검증 경로·test glob 회귀 검사 추가) |
| UI appearance/mirror 파일 | 0개 | 0개(중간 구현 42개를 게시 전 제거) |
| 순번형 appearance part | 0개 | 0개(중간 구현 221개를 게시 전 제거) |
| Biome 검사 파일 | 316개 | 320개 |
| 전체 coverage | 측정 전 | Line 91.41% / Branch 84.46% / Functions 90.93% |
| 핵심 coverage | 측정 전 | Line 94.56% / Branch 87.38% / Functions 95.63% |

줄 수는 분해 목표가 아니라 결과 확인 지표로만 사용했다. Room service의 남은 1,120줄은 CAS transaction과 Realtime publish 순서를 한곳에서 읽을 수 있는 orchestration 경계이므로 더 쪼개지 않았다.

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 평면 접두사 군집이 실제 제품 소유 디렉터리로 바뀐다. | OK — domain 루트 파일 42개가 0개가 됐고 server/action/data/test도 리소스·실행 경계로 재배치됐다. |
| 사람이 구현 파일에서 관련 코드와 테스트 위치를 예측할 수 있다. | OK — source 소유권과 `tests/**` 경로를 대응시키고 공식 구조 문서에 탐색 규칙을 기록했다. |
| 저장/API/오류/transaction/Realtime 동작을 보존한다. | OK — 505개 전체 테스트, 핵심 coverage와 production build가 통과했다. |
| 새 순환이나 client→server 오염이 없다. | OK — alias와 상대 import를 해석하는 architecture/client boundary 검사가 통과했다. |
| 대형 모듈은 독립 책임만 분리하고 전달 계층을 늘리지 않는다. | OK — Room 문서 변환, DSL parse/graph/semantic, codec extension만 추출했고 새 interface·factory·barrel은 추가하지 않았다. |
| UI가 사람이 한 파일에서 읽히고 공유 primitive만 승격된다. | OK — route appearance mirror·factory를 제거하고 JSX와 Tailwind를 colocate했으며 공유 setup control은 제품 공용 경계로 옮겼다. |
| 기존 시각·반응형·theme·접근성 구조를 보존한다. | OK — `/`, `/create`를 1440×900과 390×844, dark/light에서 비교했고 가로 넘침과 의미 구조 회귀가 없었다. 관련 UI 계약 테스트도 통과했다. |
| 새 dependency와 미래용 추상화를 도입하지 않는다. | OK — dependency/lockfile 변경이 없고 실제 사용처가 없는 barrel·registry는 만들지 않았다. |
| 로컬 검증과 POSIX test 수집 경로가 현재 구조를 따른다. | OK — 삭제된 Supabase import 2개를 고치고 `pnpm test` glob을 인용했으며 각각 회귀 검사를 추가했다. |
| CI 전체 수용 검증을 통과한다. | OK — `pnpm verify`, TypeScript, Biome 320개 파일, 505/505 테스트, 전체 coverage Line 91.41%/Branch 84.46%, 핵심 coverage Line 94.56%/Branch 87.38%와 Next.js 16.2.10 production build가 통과했다. |

### 단계별 검증 결과

- Stage 1: [`task_196_stage1.md`](../working/task_196_stage1.md) — Next.js 16.2.10 공식 문서에 근거한 구조 계약·이동 지도와 architecture 기준 확정
- Stage 2: [`task_196_stage2.md`](../working/task_196_stage2.md) — domain/lib 소유권 계층화, 직접 import 전환과 전체 회귀 통과
- Stage 3: [`task_196_stage3.md`](../working/task_196_stage3.md) — server/data/action 리소스 계층화와 server-only 경계 통과
- Stage 4: [`task_196_stage4.md`](../working/task_196_stage4.md) — 대형 비-UI 책임 분해, CAS·codec·DSL targeted/전체 회귀 통과
- Stage 5: [`task_196_stage5.md`](../working/task_196_stage5.md) — 104개 테스트 파일의 고유 수집과 UI browser 기준선 확정
- Stage 6: [`task_196_stage6.md`](../working/task_196_stage6.md) — UI 공존 배치, route 소유권, 게시 전 Major 3건 보정과 browser·전체 검증 통과
- Stage 7: [`task_196_stage7.md`](../working/task_196_stage7.md) — 게시 전 재검토에서 발견한 구조 문서 불일치를 실제 트리와 Stage 6 배치 기준에 맞게 보정

## 잔여 위험과 후속 작업

### 잔여 위험

- Supabase fixture가 없는 로컬 환경에서는 Event·Competition·Room 데이터 화면의 직접 브라우저 회귀를 만들지 못했다. 해당 화면의 source·접근성 UI 계약, application/integration 테스트와 production build는 통과했다.
- local Supabase 전체 시나리오는 `.env.local`과 Docker stack이 필요한 별도 검증이다. 이번 보정에서는 스크립트 import 경로를 자동 검사했으며 실제 stack은 실행하지 않았다.

### 후속 작업 후보

- Supabase fixture를 제공하는 별도 task에서 Event·Competition·Room setup/status/matches, 상세 점수와 승자 전용 흐름의 desktop/mobile·전체 theme 시각 회귀를 자동화할 수 있다.
- 반복되는 Tailwind 조합이 실제로 둘 이상의 제품 UI에서 계속 함께 바뀔 때만 기존 `components/ui` primitive로 추출한다.

## 작업지시자 승인 요청

- 최종보고서와 통합 검증 결과를 승인하면 원격 `publish/task196` push와 PR 게시 절차로 진행한다.
