# Task #157 최종 보고서

GitHub Issue: [#157](https://github.com/kdm1jkm/ttscore/issues/157)

## 작업 요약

- 대상 이슈: #157 `Task: pnpm workspace script 호환성과 hosted Realtime 계측 보강`
- 단계 수: 4
- 작업 목적: pnpm v11 기준 표준 `pnpm lint`·`pnpm build` 실행 전 실패 여부를 복구·검증하고, hosted Realtime latency와 Broadcast 실패율을 실제 브라우저 smoke로 기록한다.

Task #145와 Task #148에서 잠복 위험으로 남았던 두 항목을 확인했다. 현재 브랜치에서는 `pnpm-workspace.yaml`의 `packages` 필드가 이미 존재하고, dependency 설치 후 표준 `pnpm lint`·`pnpm build`가 통과했다. hosted `https://ttscore.kro.kr`에서는 상세 점수와 `세트 점수만` 모두 열린 viewer 화면이 no-refresh로 수렴했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/plans/task_157.md` | 수행계획서 작성 | Task #157 범위, 문서 위치 판단, 검증 기준 |
| `mydocs/plans/task_157_impl.md` | 구현계획서 작성 | Stage 1~4 산출물, 검증 명령, 커밋 기준 |
| `mydocs/working/task_157_stage1.md` | pnpm 표준 명령 재현과 원인 확정 | dependency 미설치/global pnpm version 차이와 설치 후 통과 근거 |
| `mydocs/working/task_157_stage2.md` | pnpm v11 release gate 검증 | `corepack pnpm` v11.7.0 기준 lint/build 통과, source/config 변경 불필요 판단 |
| `mydocs/working/task_157_stage3.md` | hosted Realtime smoke 결과 | 상세 점수·세트 점수만 latency, Broadcast 실패율 0/5 기록 |
| `mydocs/working/task_157_stage4.md` | 통합 검증과 수용 기준 정리 | 최종 lint/build, 문서 위치, 잔여 위험 정리 |
| `mydocs/report/task_157_report.md` | 최종 보고서 | PR 게시 전 최종 근거와 승인 요청 |

제품 코드, package script, pnpm workspace 설정, lockfile, 공식 운영 문서는 수정하지 않았다.

## 문서 위치 검증

제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성·이동·수정하지 않았다. 기존 `docs/deployment.md`는 hosted Realtime smoke 절차와 민감정보 비노출 기준을 이미 포함하고 있어 추가 수정하지 않았다. Task 고유 검증 결과는 수행계획서에서 승인된 `mydocs/` 산출물 경로에만 기록했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/plans/task_157.md` | `mydocs/plans/` | `mydocs/plans/task_157.md` | OK | 수행계획서 위치 규칙과 일치 |
| `mydocs/plans/task_157_impl.md` | `mydocs/plans/` | `mydocs/plans/task_157_impl.md` | OK | 구현계획서 위치 규칙과 일치 |
| `mydocs/working/task_157_stage{1..4}.md` | `mydocs/working/` | `mydocs/working/` | OK | 단계별 보고서 위치 규칙과 일치 |
| `mydocs/report/task_157_report.md` | `mydocs/report/` | `mydocs/report/task_157_report.md` | OK | 최종 보고서 위치 규칙과 일치 |
| `docs/deployment.md` | 조건부 수정 | 변경 없음 | OK | 기존 배포 후 검증 섹션이 Realtime smoke와 secret 비노출 기준을 이미 포함 |
| `README.md` | 조건부 수정 | 변경 없음 | OK | direct binary equivalent가 필요 없어 사용자 실행 안내 변경 불필요 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 표준 `pnpm lint` 실행 전 실패 여부 | Task #145 보고서상 실패 | 현재 통과 |
| 표준 `pnpm build` 실행 전 실패 여부 | Task #145 보고서상 실패 | 현재 통과 |
| direct binary equivalent 필요 여부 | Task #145에서 direct binary 대체 | 불필요 |
| hosted 상세 점수 Realtime latency | 미계측 | 1421~2075ms, 4회 OK |
| hosted `세트 점수만` Realtime latency | Task #140에서 MISS | 1431ms, 1회 OK |
| hosted Broadcast 실패율 | 미계측 | 0/5 |
| 제품 코드 변경 파일 | 해당 없음 | 0개 |
| 공식 문서 변경 파일 | 해당 없음 | 0개 |
| 작업 산출물 커밋 | 0 | 계획 2개 + Stage 1~4 4개 + 최종 보고서 1개 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 표준 pnpm 검증 명령이 실행 전 실패하지 않는다. | OK — Stage 1 설치 후 bare `pnpm lint`·`pnpm build` 통과, Stage 2 `corepack pnpm` v11.7.0 lint/build 통과, Stage 4 bare `pnpm lint`·`pnpm build` 통과. |
| direct binary 대체가 필요하면 사유와 공식 equivalent command가 문서화된다. | OK/해당 없음 — direct binary equivalent가 필요하지 않았다. 표준 package script가 통과했다. |
| hosted Realtime latency/Broadcast 결과가 OK/MISS 또는 계측 한계로 기록된다. | OK — Stage 3에서 상세 점수 4회 1421~2075ms, `세트 점수만` 1회 1431ms, Broadcast 실패율 0/5로 기록했다. |
| pnpm workspace/script 실행 실패 원인 조사와 수정 | OK — 최초 실패 원인은 dependency 미설치와 global pnpm 9.15.3 상태였다. `corepack pnpm` v11.7.0 및 dependency 설치 후 표준 명령이 통과해 source/config 수정은 하지 않았다. |
| partitionless 검증 후 smoke 연계 시 partition 복구 필요 여부 판단 | OK — 이번 hosted smoke에서는 local partitionless 검증을 실행하지 않아 partition 복구가 필요하지 않았다. 같은 local Supabase 인스턴스에서 연속 수행하면 복구 또는 재기동이 필요하다는 기존 판단을 유지했다. |
| `git diff --check` | OK — Stage 1~4와 최종 보고서 검증에서 통과. |
| `git status --short` | OK — Stage 1~4 각 커밋 전 변경 범위를 확인했고, 최종 보고서 검증에서 보고서 외 미커밋 변경 없음. |

### 단계별 검증 결과

- Stage 1: [task_157_stage1.md](../working/task_157_stage1.md) — 최초 bare `pnpm lint`는 `node_modules` 부재로 `biome` binary를 찾지 못해 실패했다. `corepack pnpm install --frozen-lockfile` 후 bare `pnpm lint`·`pnpm build`가 통과했다.
- Stage 2: [task_157_stage2.md](../working/task_157_stage2.md) — `corepack pnpm --version`은 `11.7.0`, `corepack pnpm lint`·`corepack pnpm build`가 통과했다. source/config 변경은 불필요하다고 판단했다.
- Stage 3: [task_157_stage3.md](../working/task_157_stage3.md) — hosted 상세 점수 4회와 `세트 점수만` 1회가 열린 viewer 탭에서 no-refresh 수렴했다. Broadcast 실패율은 0/5였다.
- Stage 4: [task_157_stage4.md](../working/task_157_stage4.md) — `pnpm lint`, `pnpm build`, `git diff --check`, `git status --short` 통합 검증을 완료했다.

### 커밋 기록

- `a77791d5` — `Task #157: 수행 계획서 작성`
- `9469eb01` — `Task #157: 구현 계획서 작성`
- `07f8e742` — `Task #157 Stage 1: pnpm 표준 명령 재현과 원인 확정`
- `8724305c` — `Task #157 Stage 2: lint와 build release gate 복구`
- `dcadceb4` — `Task #157 Stage 3: hosted Realtime 계측 절차 보강`
- `e957d096` — `Task #157 Stage 4: 통합 검증과 결과 정리`

## 잔여 위험과 후속 작업

### 잔여 위험

- 현재 workstation의 bare `pnpm`은 `9.15.3`이고 `corepack pnpm`은 `11.7.0`이다. dependency 설치 후에는 두 경로 모두 lint/build가 통과했지만, pnpm v11 고정 실행은 corepack 사용을 전제로 한다.
- hosted Broadcast 실패율은 이번 smoke의 5회 mutation 관측 기준이다. 장시간 부하·다중 사용자 통계 계측 플랫폼은 Issue #157 제외 범위다.
- hosted smoke에서 합성 방 2개를 생성했다. 앱 UI에 삭제 흐름이 없어 운영 DB에 남을 수 있으며, access code·room UUID·전체 URL query는 문서화하지 않았다.
- Supabase Dashboard와 배포 플랫폼 secret 상태는 직접 확인하지 않았다. Stage 3 결과는 브라우저 사용자 경로의 observed OK다.

### 후속 작업 후보

- 없음. Issue #157 수용 기준은 충족했다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면, 별도 승인에 따라 PR 게시 절차로 진행한다.
