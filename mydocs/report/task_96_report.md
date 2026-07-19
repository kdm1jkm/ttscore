# Task #96 최종 보고서 — 사용자용 자동 랜덤 식별자 기반 devup·produp 및 단일 Docker Compose 통합

GitHub Issue: [#96](https://github.com/kdm1jkm/ttscore/issues/96)

## 작업 요약

- 대상 이슈: #96
- 단계 수: 4
- 작업 목적: 사용자가 식별자를 직접 입력하지 않고 `pnpm devup`·`pnpm produp`만으로
  매 실행마다 새로운 랜덤 식별자와 동적 port를 사용하는 로컬 개발·운영 환경을
  시작하도록 하고, 기존 에이전트 타스크 port·Compose project 정책은 보존한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `package.json` | `devup`·`produp` package script 추가 | 사용자 실행 진입점 |
| `scripts/local-up.mjs` | 랜덤 실행 식별자, app/API/DB port 선택, 임시 env, Compose·host lifecycle과 cleanup 구현 | 사용자 dev/prod 실행 |
| `scripts/local-port-selection.mjs` | 실행별 세 port를 충돌·예약 범위를 피해 선택하는 공통 로직 추가 | 사용자·기존 local env port 선택 |
| `docker-compose.yml` | host app port 기반 Auth URL을 base Compose에 통합하고 DB를 tmpfs로 유지 | 단일 Supabase Compose 구성 |
| `docker-compose.local-final.yml` | base Compose로 설정을 통합해 삭제 | Compose 구성 단일화 |
| `scripts/local-final.mjs` | overlay 없이 base Compose 하나를 사용하는 기존 타스크 final flow 유지 | 에이전트 타스크별 production 확인 |
| `README.md` | 사용자 실행법, 랜덤 식별자·동적 port·임시 env·cleanup과 에이전트 정책 문서화 | 제품 사용자 문서 |
| `tests/local-up.test.ts` | user runner의 mode·식별자·port·lifecycle·cleanup 회귀 테스트 추가 | 자동 회귀 검증 |
| `tests/local-port-selection.test.ts` | 세 port 독립 선택 검증 추가 | port 선택 회귀 검증 |
| `tests/local-final.test.ts`, `tests/docker-local-final.test.ts` | 단일 Compose와 기존 타스크 계약에 맞게 갱신 | 기존 final flow 회귀 검증 |
| `mydocs/plans/task_96.md`, `mydocs/plans/task_96_impl.md` | 수행계획·구현계획 기록 | 작업 추적 문서 |
| `mydocs/working/task_96_stage{1,2,3,4}.md` | Stage별 산출물·검증·승인 기준 기록 | 단계 증적 |

## 문서 위치 검증

제품 사용 문서는 공식 문서 루트인 `README.md`에 기록했고, 작업 절차·검증 증적은
`mydocs/plans`, `mydocs/working`, `mydocs/report`에 기록했다. 계획서에서 변경하지
않기로 승인한 `mydocs/manual`과 `mydocs/skills`는 수정하지 않았다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 사용자 로컬 실행 안내 | `README.md` | `README.md` | OK | 구현계획서의 Stage 4 문서 위치 판단과 일치 |
| 최종 작업 보고서 | `mydocs/report/task_96_report.md` | `mydocs/report/task_96_report.md` | OK | 중앙 최종 보고서 템플릿과 일치 |
| 단계 보고서 | `mydocs/working/task_96_stage{N}.md` | 동일 위치 | OK | Stage 보고서 템플릿·구현계획서와 일치 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 사용자 자동 실행 명령 | 0개 | `pnpm devup`, `pnpm produp` 2개 |
| 사용자 실행 runner | 없음 | `scripts/local-up.mjs` 1개 |
| 실행 flow의 Compose 파일 | base + local-final overlay 2개 | `docker-compose.yml` 1개 |
| Task #96 변경 규모 | - | 18개 파일, 1,548 insertions / 136 deletions |
| 최종 자동 테스트 | 기존 기준 | 285개 통과 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 사용자가 식별자나 타스크 번호를 입력하지 않고 `pnpm devup`·`pnpm produp`을 실행 | OK — mode 인자만 내부적으로 사용하고 사용자 CLI 인자는 거부하며, 실행마다 16자리 랜덤 식별자를 생성한다. |
| 실행별 app/API/DB port가 서로 다르고 사용 중·예약 port를 건너뜀 | OK — port 선택 회귀 테스트와 실제 dev/prod 기동에서 확인했다. |
| 사용자 실행이 임시 env와 단일 Compose project를 사용하고 종료·실패 시 정리 | OK — 정상·실패·Ctrl-C 경로의 자동 테스트와 실제 Compose project/env cleanup을 확인했다. |
| `produp`이 production build/start와 Supabase를 함께 실행 | OK — 실제 `pnpm produp`에서 production HTTP 200을 확인했다. |
| `docker-compose.local-final.yml` 없이 단일 `docker-compose.yml`로 동작 | OK — overlay 파일 삭제, source 참조 검색, `docker compose --env-file .env.local config --quiet` 통과를 확인했다. |
| 에이전트의 `10000 + N` app port와 타스크 번호 기반 Compose `-p` 정책 보존 | OK — `local:final` 및 관련 테스트가 기존 numeric project·port 계약을 유지한다. |
| 기존 `.env.local` 보호와 tmpfs 기반 비영속 DB 유지 | OK — env generator의 보호 테스트와 Compose snapshot 검증이 통과했다. |

### 단계별 검증 결과

- Stage 1: [`task_96_stage1.md`](../working/task_96_stage1.md) — 공통 runner 계약,
  실행별 port·식별자와 단일 Compose 기반을 구현하고 관련 테스트를 통과했다.
- Stage 2: [`task_96_stage2.md`](../working/task_96_stage2.md) — 실제 `pnpm devup`에서
  HTTP 200과 Compose·임시 env cleanup을 확인했다.
- Stage 3: [`task_96_stage3.md`](../working/task_96_stage3.md) — 실제 `pnpm produp`,
  `pnpm dev -p 10096`, `pnpm start -p 10096`의 응답과 기존 에이전트 계약을 확인했다.
- Stage 4: [`task_96_stage4.md`](../working/task_96_stage4.md) — README·overlay 제거와
  전체 통합 검증을 완료했으며, 후속으로 `join` import 누락을 수정하고 실제 dev/prod
  재기동 및 285개 테스트를 확인했다.

최종 통합 검증 명령:

```bash
pnpm verify
pnpm env:local -- --force
docker compose --env-file .env.local config --quiet
git diff --check
git status --short
docker compose ls
```

결과는 `pnpm verify` 통과, Compose config 통과, `.env.local` 삭제, 작업 트리 clean,
Task #96 project 미잔류였다. `docker compose ls`에는 다른 worktree가 소유한
`ttscore-supabase-1`만 남아 있어 이를 중지하지 않았다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Windows `cmd.exe`에서 사용자가 `pnpm`을 `pnpm.cmd` 배치 래퍼로 해석하는 경우,
  Ctrl-C 시 `Terminate batch job (Y/N)?` 프롬프트가 표시될 수 있다. 이는 사용자가
  추가 수정을 진행하지 않기로 한 환경 래퍼 동작이며, 이번 task에서는 변경하지 않았다.
- port probe 직후 다른 프로세스가 port를 선점하는 경쟁 가능성은 남아 있다. 실행 실패 시
  해당 Compose project와 임시 env를 cleanup하는 경계를 유지한다.

### 후속 작업 후보

- Windows `pnpm.cmd`를 거치지 않는 별도 cross-platform 실행 진입점이 필요하면 후속
  이슈로 분리한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 `publish/task96` push 및 main 대상
  Open PR 게시 절차로 진행한다.
