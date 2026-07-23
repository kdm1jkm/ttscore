# 수행계획서 — pnpm workspace script 호환성과 hosted Realtime 계측 보강

GitHub Issue: [#157](https://github.com/kdm1jkm/ttscore/issues/157)

## 목적

표준 검증 진입점인 `pnpm lint`와 `pnpm build`가 pnpm v11 환경에서 실행 전 단계부터 실패하지 않도록 복구한다. 표준 명령을 유지할 수 없고 direct binary equivalent가 필요한 경우에는 그 사유와 공식 equivalent command를 작업 산출물에 명확히 남긴다.

hosted 환경에서 경기방 Realtime의 지연과 Broadcast 실패 여부를 관측 가능한 형태로 기록한다. 결과는 OK/MISS 또는 접근 권한·환경 제약으로 인한 계측 한계로 분리해 이후 release gate에서 같은 위험이 반복되지 않게 한다.

## 배경

Task #145 최종 보고서는 `pnpm lint`와 `pnpm build`가 `pnpm-workspace.yaml`의 `packages` 필드 문제로 실행 전 실패했고, direct binary로만 lint/build 본문을 검증했다고 기록했다. 같은 보고서는 hosted 운영 latency와 Broadcast 실패율이 별도 관측 필요 항목으로 남았고, partitionless Supabase 검증 뒤 같은 인스턴스로 browser Realtime smoke를 이어서 수행하려면 partition 복구 또는 Supabase 재기동 판단이 필요하다고 남겼다.

Task #148 전수 조사도 Task #145 계열을 잠복 위험으로 분류했고, 후속 Issue #157의 범위를 pnpm workspace 호환성, 운영 latency/Broadcast 계측, partitionless 검증 후 smoke 연계 판단으로 확정했다.

현재 기준 파일에는 `package.json`의 `packageManager`가 `pnpm@11.7.0`으로 고정돼 있고, `pnpm-workspace.yaml`에는 `packages: ['.']`가 존재한다. 이번 task는 현재 origin/main 기준 실제 명령 동작을 재확인하고, 실패가 남아 있으면 원인을 configuration 또는 script 경계에서 고친다.

## 범위

### 포함

- pnpm v11 기준 `pnpm lint`·`pnpm build` 실행 전 실패 재현과 원인 분리
- `pnpm-workspace.yaml`, package script, lockfile/configuration의 최소 수정
- 표준 `pnpm lint`·`pnpm build` 정상 실행 검증 또는 승인된 equivalent command 문서화
- hosted Realtime latency와 Broadcast 결과를 OK/MISS/계측 한계로 기록하는 smoke 또는 계측 절차 수행
- partitionless Supabase 검증 뒤 Realtime smoke를 이어서 수행할 때 partition 복구·Supabase 재기동·검증 순서 분리 중 어떤 방식이 필요한지 판단
- 필요한 경우 기존 deployment/Realtime 운영 문서의 최소 갱신

### 제외

- package manager 교체 또는 pnpm major version 변경
- unrelated build system rewrite
- 운영 Supabase destructive reset
- 대규모 성능 계측 플랫폼 도입
- 제품 Realtime 아키텍처 재설계, DB SOT 정책 변경, private channel 권한 모델 변경
- Issue #153~#156의 별도 운영 Realtime/CSP/create/LLM paste 검증 범위 대체 수행

## 설계 방향

- 표준 경로 우선: `pnpm lint`와 `pnpm build`를 release gate의 기본 명령으로 유지한다. direct `pnpm exec biome ...` 또는 `pnpm exec next build`는 표준 명령 자체가 현재 pnpm/Next.js 조합에서 지원 불가능하다는 근거가 있을 때만 equivalent로 남긴다.
- 원인 수정은 가장 좁은 경계에서 처리한다. workspace 인식 문제는 `pnpm-workspace.yaml`과 pnpm configuration에서, script 해석 문제는 `package.json` scripts에서 고치며 Next.js 애플리케이션 코드는 증상 억제를 위해 건드리지 않는다.
- `packageManager: pnpm@11.7.0`과 기존 lockfile 생태계를 유지한다. dependency update는 pnpm script 호환성 또는 build 실행에 직접 필요한 경우로 제한한다.
- Next.js 파일이나 build 설정을 수정해야 하는 경우에는 수정 전 `node_modules/next/dist/docs/`의 관련 문서를 읽고 deprecation 안내를 따른다.
- Realtime 계측은 secret과 access code를 로그에 노출하지 않는다. 결과는 origin 입력 후 local paint, remote 열린 화면 no-refresh 반영, Broadcast authoritative/rejected 또는 실패 한계를 분리해 기록한다.
- hosted smoke는 기존 `docs/deployment.md`의 Supabase Auth·Realtime·배포 후 검증 순서를 기준으로 수행한다. hosted 접근 정보가 없거나 비공개 콘솔 확인이 필요한 항목은 임의 추정하지 않고 계측 한계로 기록한다.
- local Supabase `verify-local-supabase.mjs`가 current-day `realtime.messages` partition을 제거하는 경로와 browser smoke는 같은 인스턴스에서 연속 실행하지 않는다. 연속 실행이 필요하면 partition 복구 절차를 명시하거나 Supabase 재기동을 stage 검증에 포함한다.
- 이 task의 에이전트용 Next.js 검증 포트는 `10000 + 157 = 10157`로 고정한다. `pnpm dev -p 10157`와 `pnpm start -p 10157`를 사용할 때 같은 계산 포트를 기록한다.

## 문서 위치 판단

이번 task는 제품 사용자 기능 문서 변경이 아니라 검증 진입점과 운영 Realtime 계측 신뢰도 보강이다. task 고유의 재현·계측 결과는 `mydocs/working/`과 `mydocs/report/`에 둔다. 배포 후 운영자가 반복 사용할 Realtime smoke 절차나 pnpm equivalent command 정책이 새로 확정되면 기존 공식 운영 문서인 `docs/deployment.md` 또는 저장소 실행 진입점인 `README.md`의 해당 섹션만 최소 수정한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_157.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | Hyper-Waterfall 수행계획서 위치 규칙과 일치한다. |
| `mydocs/plans/task_157_impl.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | 승인 후 단계별 구현·검증 계획을 고정하는 위치다. |
| `mydocs/working/task_157_stage{N}.md` | 작업 산출물 | 내부 작업자 | `mydocs/working/` | 해당 없음 | 단계별 재현·검증 결과 기록 위치다. |
| `mydocs/report/task_157_report.md` | 작업 산출물 | 내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 OK/MISS/계측 한계와 PR 근거를 남기는 위치다. |
| `docs/deployment.md` | 공식 운영 문서 | 운영자·기여자 | 조건부 수정 | `mydocs/report/task_157_report.md` | hosted Realtime smoke 절차가 반복 운영 지침으로 확정될 때만 기존 배포 문서에 최소 반영한다. |
| `README.md` | 공식 실행 문서 | 사용자·기여자 | 조건부 수정 | `docs/deployment.md` | 표준 pnpm 검증 명령 또는 equivalent command 안내가 사용자 실행 진입점에 필요할 때만 수정한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_157.md`
- `mydocs/plans/task_157_impl.md`
- `mydocs/working/task_157_stage{N}.md`
- `mydocs/report/task_157_report.md`

수정 가능:

- `pnpm-workspace.yaml`
- `package.json`
- `pnpm-lock.yaml`
- `.npmrc` 또는 pnpm 관련 설정 파일이 이미 존재하고 원인 수정에 필요한 경우
- `scripts/verify-local-supabase.mjs`
- Realtime smoke 또는 계측에 사용하는 기존 `scripts/**` 파일
- 관련 기존 테스트 파일
- `docs/deployment.md`
- `README.md`

## 잠정 단계

- **Stage 1 — pnpm 표준 명령 재현과 호환성 복구**
  - `pnpm lint`·`pnpm build` 실행 전 실패 여부를 origin/main 기준으로 재현하고 pnpm workspace/script 원인을 분리한다.
  - 필요한 최소 설정 또는 script 수정으로 표준 명령을 복구한다.
  - 검증 관점: 실행 전 실패 제거, lockfile/config 변경 최소화, direct equivalent 필요 여부 근거 확보.
- **Stage 2 — lint/build release gate 검증 정착**
  - 표준 명령 또는 승인된 equivalent를 단계 산출물에 고정하고 관련 테스트·문서 필요 여부를 처리한다.
  - Next.js build 설정을 건드리면 관련 Next.js 문서를 확인한 뒤 적용한다.
  - 검증 관점: `pnpm lint`, `pnpm build`, 필요한 targeted tests, `git diff --check` 통과.
- **Stage 3 — Realtime smoke·계측 절차 보강**
  - hosted Realtime latency와 Broadcast 결과를 기록할 수 있는 smoke 또는 절차를 수행한다.
  - partitionless 검증과 browser smoke의 순서·복구 필요성을 확인한다.
  - 검증 관점: hosted 결과 OK/MISS/계측 한계 분리, secret 비노출, partition 복구 또는 재기동 판단 기록.
- **Stage 4 — 통합 검증과 보고 정리**
  - 표준 검증 명령, Realtime/browser smoke 결과, 문서 위치 판단, 잔여 위험을 최종 보고서에 정리한다.
  - 검증 관점: Issue #157 수용 기준 전체 충족, PR 준비 전 작업 트리 정리.

## 검증 계획

### 단계별 검증

- Stage 1
  - `pnpm --version`
  - `pnpm lint`
  - `pnpm build`
  - 필요한 경우 pnpm config/workspace 원인 확인 명령
  - `git diff --check`
- Stage 2
  - `pnpm lint`
  - `pnpm build`
  - 변경 파일에 대응하는 targeted test
  - `git diff --check`
- Stage 3
  - 관련 Realtime/browser smoke
  - hosted 환경에서 origin 입력 후 remote 화면 no-refresh 반영 latency 기록
  - Broadcast 성공·실패 또는 계측 한계 기록
  - partitionless local Supabase 검증을 수행한 경우 partition 복구 또는 Supabase 재기동 결과 기록
- Stage 4
  - `pnpm lint` 또는 승인된 equivalent
  - `pnpm build` 또는 승인된 equivalent
  - 관련 Realtime/browser smoke 결과 재확인
  - `git diff --check`
  - `git status --short`

### 통합 검증

- 표준 pnpm 검증 명령이 실행 전 실패하지 않는다.
- direct binary equivalent가 필요하면 공식 equivalent command와 사유가 단계 보고서·최종 보고서에 기록된다.
- hosted Realtime latency와 Broadcast 결과가 OK/MISS 또는 계측 한계로 기록된다.
- Issue #157 범위 밖의 package manager 교체, destructive reset, 대규모 계측 플랫폼 도입이 없다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 통과한다.

## 리스크

- **현상 이미 해소됨**: origin/main 기준 `pnpm-workspace.yaml`에 이미 `packages: ['.']`가 존재한다. 실패가 재현되지 않으면 불필요한 설정 변경을 하지 않고 재현 결과와 현재 release gate 상태를 기록한다.
- **hosted 접근 정보 부족**: 운영 URL, Supabase Dashboard 설정, secret 상태가 도구로 확인되지 않으면 결과를 임의로 OK 처리하지 않고 계측 한계로 분리한다.
- **secret·access code 노출**: hosted smoke는 링크, room UUID, JWT, service key, access code를 보고서에 원문으로 남기지 않는다.
- **partitionless 검증 부작용**: `realtime.messages` partition 제거 뒤 같은 Supabase 인스턴스로 browser smoke를 이어서 수행하면 false MISS가 날 수 있다. 검증 순서를 분리하거나 복구·재기동을 명시한다.
- **Next.js 버전 차이**: build 실패가 Next.js 16.2.10 동작과 관련되면 기존 지식으로 수정하지 않고 저장소의 Next.js 문서를 먼저 확인한다.

## 승인 요청 사항

- 표준 `pnpm lint`·`pnpm build` 복구를 우선하고, direct equivalent는 공식 근거가 있을 때만 문서화하는 방향
- hosted Realtime 결과를 OK/MISS/계측 한계로 분리하고 secret·access code 원문을 남기지 않는 방향
- partitionless local Supabase 검증과 browser Realtime smoke를 같은 인스턴스에서 연속 수행하지 않거나, 필요 시 partition 복구·Supabase 재기동을 검증 절차에 포함하는 방향
- 운영 반복 절차가 새로 확정될 때만 `docs/deployment.md` 또는 `README.md`를 최소 수정하는 문서 위치 판단
- 에이전트용 Next.js 검증 포트를 `10157`로 사용하는 계획

수행계획 승인 후 `task_157_impl.md`에서 단계별 파일, 검증 명령, 커밋 메시지를 구체화한다.
