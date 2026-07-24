# 최종 보고서 — 배포 환경 `/create` Supabase 생성 상태 smoke

GitHub Issue: [#154](https://github.com/kdm1jkm/ttscore/issues/154)

## 작업 요약

- 대상 이슈: #154
- 단계 수: 4
- 작업 목적: 배포 환경에서 `/create` pending/error/success 상태, 성공 후 `/r/[roomCode]` 진입, 배포 브라우저 theme/확대/reduced motion 기본 회귀를 smoke로 확인한다.

Task #148에서 Task #120 계열 잠복 위험으로 남은 `/create` 실제 Supabase 생성 흐름을 운영 URL `https://ttscore.kro.kr`에서 확인했다. 제품 코드와 운영 DB schema는 변경하지 않았고, smoke 결과와 검증 한계만 내부 작업 산출물로 기록했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/plans/task_154.md` | 수행계획서 | Task #154 범위, 문서 위치, 단계·검증 계획 |
| `mydocs/plans/task_154_impl.md` | 구현계획서 | Stage 1~4 산출물, 검증, 커밋 계획 |
| `mydocs/working/task_154_stage1.md` | 배포 smoke 기준 확정 | 운영 URL, deployment status, 상태별 판정 기준, 민감값 비노출 기준 |
| `mydocs/working/task_154_stage2.md` | `/create` 상태 smoke 기록 | pending/success/room 진입 OK, error MISS 원인 분리 |
| `mydocs/working/task_154_stage3.md` | 브라우저 회귀 smoke 기록 | theme token, 200% 확대, reduced motion 조건 확인 |
| `mydocs/working/task_154_stage4.md` | 원인 분리와 최종 보고 준비 | 수용 기준 통합 판정, targeted 검증 불필요 판단 |
| `mydocs/report/task_154_report.md` | 최종 보고서 | Task #154 최종 OK/MISS, 잔여 위험, PR 게시 승인 요청 |

## 문서 위치 검증

제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성·이동·수정하지 않았다. 수행계획서에서 승인된 내부 작업 산출물 경로인 `mydocs/`에만 문서를 작성했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/plans/task_154.md` | `mydocs/plans/` | `mydocs/plans/task_154.md` | OK | 수행계획서 |
| `mydocs/plans/task_154_impl.md` | `mydocs/plans/` | `mydocs/plans/task_154_impl.md` | OK | 구현계획서 |
| `mydocs/working/task_154_stage{1,2,3,4}.md` | `mydocs/working/` | `mydocs/working/` | OK | 단계별 완료보고서 |
| `mydocs/report/task_154_report.md` | `mydocs/report/` | `mydocs/report/task_154_report.md` | OK | 최종 결과보고서 |
| 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서 | 변경 없음 | 해당 없음 | OK | 이번 task는 배포 smoke 기록 작업 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| `/create` 실제 Supabase pending 관찰 | 0건 | 1건 OK |
| `/create` 실제 Supabase success 관찰 | 0건 | 1건 OK |
| `/r/[roomCode]` 진입 관찰 | 0건 | 1건 OK |
| app-level Supabase-backed error 관찰 | 0건 | 0건 MISS |
| 브라우저 theme token smoke | 0조건 | 4조건 OK: 기본, blue, mono, dark |
| 브라우저 확대 smoke | 0조건 | 1조건 OK: 200% |
| reduced motion smoke | 0조건 | 2조건 OK: `/create` 렌더링, 제출 후 room 진입 |
| 제품 코드 변경 | 0파일 | 0파일 |
| 생성된 내부 산출물 | 0파일 | 7파일 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| `/create` pending 상태가 관찰 가능한 기준으로 기록된다. | OK — 운영 브라우저에서 제출 직후 `경기 만드는 중` 문구를 관찰했다. |
| `/create` error 상태가 관찰 가능한 기준으로 기록된다. | MISS — production을 훼손하지 않는 실제 Supabase-backed failure 환경이 없어 configured failure message를 직접 관찰하지 못했다. POST abort는 browser error 화면으로 끝나 server action catch 경로 검증으로 인정하지 않았다. |
| `/create` success 상태가 관찰 가능한 기준으로 기록된다. | OK — 운영 브라우저에서 참가자 2명 입력 후 `/r/[roomCode]` shape redirect를 관찰했다. |
| success 후 `/r/[roomCode]` 진입이 가능하거나 실패 원인이 분리된다. | OK — `/r/[roomCode]` 기본 읽기 화면이 열렸고 room heading, 합성 참가자 2명, room controls를 관찰했다. |
| 배포 브라우저 기본 접근성 회귀가 OK/MISS로 정리된다. | OK — 기본/blue/mono/dark theme token, 200% 확대, reduced motion 조건에서 핵심 UI와 submit/read path를 확인했다. |
| 운영 secret 원문을 문서화하지 않는다. | OK — secret, JWT, access code, room UUID, 전체 URL query, response body 원문을 기록하지 않았다. |
| destructive DB cleanup을 수행하지 않는다. | OK — 운영 DB cleanup, SQL Editor/Table Editor 조작, migration 적용을 수행하지 않았다. |
| `git diff --check` | OK — Stage별 및 최종 커밋 전 검증에서 출력 없이 통과했다. |
| `git status --short` | OK — 최종 커밋 전 확인 대상. Stage 4 작성 전에는 빈 출력이었다. |

### 단계별 검증 결과

- Stage 1: [task_154_stage1.md](../working/task_154_stage1.md) — Issue, 최신 production deployment success, `https://ttscore.kro.kr/create` HTML 응답, 상태별 판정 기준, 민감값 비노출 기준을 확정했다.
- Stage 2: [task_154_stage2.md](../working/task_154_stage2.md) — 운영 `/create` pending과 success, `/r/[roomCode]` 진입은 OK. error는 안전한 Supabase-backed 실패 환경 부재로 MISS 처리했다.
- Stage 3: [task_154_stage3.md](../working/task_154_stage3.md) — 기본/blue/mono/dark theme token, 200% 확대, reduced motion 렌더링과 reduced motion 제출을 OK로 확인했다.
- Stage 4: [task_154_stage4.md](../working/task_154_stage4.md) — MISS 원인을 승인된 실패 환경 부재로 분리했고 제품 코드 결함 재현이 없어 targeted test를 실행하지 않았다.

### 실행한 주요 smoke

- `read https://ttscore.kro.kr/create`: title `경기방 설정 | TTScore`와 `/create` HTML 본문 확인.
- Browser smoke: `/create`에서 합성 방 이름과 참가자 2명 입력, submit, pending 문구, `/r/[roomCode]` redirect, 기본 읽기 화면 확인.
- Browser error probe: 첫 POST를 request interception으로 abort해 비파괴 오류 주입 가능성을 확인. 결과는 app-level configured failure message가 아니라 browser error 화면이므로 MISS로 분리.
- Browser regression smoke: theme token 변형, page scale factor 2, `prefers-reduced-motion: reduce` 조건 확인.

## 잔여 위험과 후속 작업

### 잔여 위험

- app-level Supabase-backed error message는 배포 브라우저에서 직접 확인하지 못했다. 안전한 실패 배포 환경이나 서버 측 실패 주입 장치가 없으면 production을 훼손하지 않고 해당 경로를 재현하기 어렵다.
- 검증 중 생성한 합성 방은 destructive DB cleanup 제외 원칙에 따라 운영 데이터에 남을 수 있다. 식별값은 문서화하지 않았다.
- GitHub deployment API의 `environment_url`이 비어 있어 앱 URL은 기존 운영 보고서와 직접 `/create` 응답으로 확정했다.

### 후속 작업 후보

- 승인된 preview/staging 배포에서 Supabase secret 또는 DB endpoint를 의도적으로 실패시키는 안전한 환경을 만든 뒤 `/create` configured failure message를 재-smoke한다.
- production에서 server action 내부 Supabase failure를 비파괴로 주입할 수 있는 테스트 전용 안전 장치가 필요하면 별도 Issue로 설계한다. 운영 사용자 경로에는 테스트용 failure toggle을 넣지 않는다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
