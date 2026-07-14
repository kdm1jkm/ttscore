# Task #32 Stage 1 현행 구조 분석과 패턴 선정 완료 보고서

GitHub Issue: [#32](https://github.com/kdm1jkm/ttscore/issues/32)
구현계획서: [`task_32_impl.md`](../plans/task_32_impl.md)
Stage: 1

## 단계 목적

현재 TTScore의 import 관계와 Next.js 16.2.10 로컬 가이드, 이슈가 지정한 참고 저장소를 대조해 적용할 아키텍처 패턴을 선정한다. 제품 코드 변경 전에 Stage 2의 정확한 이동·수정 파일과 의존 경계를 고정하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/tech/task_32_architecture.md` | 265줄의 구조 조사, 대안 비교, 의존 그래프, 선정 패턴과 Stage 2 정확한 변경 목록 작성 |
| `mydocs/orders/20260714.md` | #32 비고를 Stage 1 구조 분석 완료 후 승인 대기로 갱신 |
| `mydocs/working/task_32_stage1.md` | Stage 1 조사와 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드와 기존 문서 본문은 수정하지 않았다. 새 기술 조사 문서는 Next.js 로컬 원문과 참고 저장소 기준 커밋 `3899cefb08e65d5a0a70bfa9da95ce7d5b7bbb19`, 현재 소스의 TypeScript AST 분석 결과를 바탕으로 새로 작성했다.

`pnpm install --frozen-lockfile`로 로컬 의존성을 복원했으며 lockfile과 추적 파일은 변경되지 않았다.

## 조사 결과

- Next.js는 특정 폴더 구조를 강제하지 않고 `app` 안팎 공존 배치를 허용한다.
- `use client`는 값 import 전체를 클라이언트 모듈 그래프로 포함하므로 순수 경기 규칙을 `src/server`에 두는 현재 위치는 실제 사용 환경과 맞지 않는다.
- 실행 시 로컬 순환 참조는 0건이고, type-only까지 포함하면 2건이다.
- 7개 클라이언트 진입점에서 `use server`를 경계로 값 의존을 추적했을 때 순수 규칙 6개가 `src/server`에서 클라이언트 그래프로 들어온다.
- 참고 저장소의 Colocated와 Layered 원칙만 조합한 **Next.js 공존 배치형 실용 계층 구조**를 선정했다.
- Stage 2 범위는 순수 도메인 20개 이동, 데이터 접근 4개 이동, 공유 Realtime 계약과 경계 테스트 추가, 직접 소비자 70개의 import·타입 소유권 정리로 고정했다.
- 새 패키지, feature/module 전면 구조, 추가 repository/interface, event bus와 route group은 도입하지 않는다.

## 검증 결과

실행 명령:

```powershell
Test-Path node_modules\next\dist\docs
rg --files node_modules/next/dist/docs
rg -n '^(import|export).*from [''"](@/|\./|\.\./)' src tests
git diff --check
```

결과:

- OK: `Test-Path`가 `True`를 반환했다.
- OK: Next.js 16.2.10 로컬 문서 423개를 확인했고 관련 가이드 4개를 조사 문서에 기록했다.
- OK: `src`, `tests`에서 로컬 import/export 343건을 확인했다.
- OK: `git diff --check`가 경고 없이 통과했다.
- OK: Next.js 원문, 참고 저장소 패턴 5개, 현재 의존 그래프와 후보 비교가 조사 문서에 모두 포함됐다.
- OK: Stage 2 목록의 제품 변경은 경계 혼합, 데이터 접근 배치, type-only 순환 제거 또는 해당 import 갱신에 직접 연결된다.

추가 분석:

- 값 import/export 그래프: 실행 시 순환 0건
- type-only 포함 그래프: 순환 2건
- `use server` 경계를 제외한 클라이언트 값 그래프의 `src/server` 도달: 순수 규칙 6개
- `server -> app/components`, `lib -> app/components/server` 역방향 import: 0건

## 잔여 위험

- Stage 2는 파일 이동 자체보다 70개 직접 소비자의 import 경로 변경에서 누락 위험이 크다. 경계 테스트, 관련 테스트, 전체 테스트와 lint를 순서대로 실행한다.
- 정적 경계 테스트는 현재 저장소가 사용하는 TypeScript 정적 import/export를 대상으로 한다. 새로운 로더나 코드 생성 방식은 이번 범위에 포함하지 않는다.
- type-only 순환 2건은 현재 실행 회귀를 만들지 않지만 Stage 2에서 타입 소유권을 한 방향으로 정리한다.

## 다음 단계 영향

- Stage 2는 [`task_32_architecture.md`](../tech/task_32_architecture.md)의 "Stage 2 정확한 변경 목록"에 적힌 파일만 변경한다.
- `src/domain/**`은 클라이언트와 서버가 함께 쓰는 순수 규칙, `src/server/data/**`는 서버 전용 Supabase 접근으로 구분한다.
- `RoomDocumentStore` 포트와 현재 주입 방식은 유지하고 새 추상화나 의존성을 추가하지 않는다.
- 목록 밖 제품 변경이 필요하면 구현을 멈추고 구현계획서 변경 승인을 요청한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 구조 경계 적용으로 진행한다.
