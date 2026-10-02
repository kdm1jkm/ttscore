# Task #210 최종 보고서
GitHub Issue: [#210](https://github.com/kdm1jkm/ttscore/issues/210)

## 작업 요약
- 대상 이슈: #210, 단계 수: 3.
- Supabase 전용 GitHub Actions를 제거하고 Docker named volume 및 전용 env를 사용하는 별도 운영 경로를 구현했다.
- 기존 일회성 명령과 앱/Supabase client 계약은 유지했다. Cloud 데이터 이관 및 원격 자원 변경은 하지 않았다.
- 사용자 승인 범위인 로컬 커밋까지만 수행한다. 원격 push/PR/merge는 하지 않는다.

## 변경 파일 목록과 영향 범위
| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| docker-compose.selfhost.yml | db-data volume, snapshot profile, Kong dependency override | 명시적 self-host 실행만 |
| scripts/selfhost-supabase.mjs | init/up/down, 비밀값 보호, canonical migration, 실패 보존 | 신규 운영 CLI |
| package.json | selfhost 3개 명령 | 기존 script 유지 |
| tests/integration/local/selfhost-supabase.test.ts | 실제 파일/subprocess 보호 경계 | Docker 불필요 회귀 |
| .github/workflows/deploy-supabase.yml, keep-supabase-active.yml | 삭제 | Supabase 자동 운영 중단 |
| workflow 원문 테스트 2개, tests/deployment/deployment-docs.test.ts | 삭제 | obsolete 텍스트 계약 제거 |
| README.md, docs/deployment.md, docs/testing.md | 새 운영 경로/백업/실행 명령 | 공식 문서 |
| mydocs/plans/working/report의 task_210 산출물 | 수행·구현·검증 근거 | 내부 작업 이력 |

## 문서 위치 검증
| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| README.md | README.md | README.md | OK | 빠른 실행 진입점 |
| docs/deployment.md | docs/deployment.md | docs/deployment.md | OK | 기존 공식 운영 계약 |
| docs/testing.md | docs/testing.md | docs/testing.md | OK | 기존 테스트 안내 |

## 변경 전·후 정량 비교
| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| Supabase 전용 Actions | 2 | 0 |
| 별도 영속 운영 명령 | 0 | 3 |
| 보호 경계 테스트 신규 | 0 | 3 |
| 검증용 DB 실제 데이터 경로 | base tmpfs | override named volume |

## 검증 결과
| 수용 기준 | 결과 |
|---|---|
| 별도 volume 및 기존 일회성 유지 | OK — merged/base JSON과 실제 Docker mount 대조 |
| init 비밀값 보호 | OK — 기존 파일 byte 동일, existing-volume/new-env 거부 |
| migration 초기화/재실행 | OK — 실제 11개 이력과 파일 집합 대조, 재실행 데이터/env 보존 |
| down/up 방 데이터/Auth 보존 | OK — service client 전체 row/data/metadata/revision 및 Auth ID 비교 |
| private Realtime | OK — 실제 앱 두 탭에서 재생성 후 점수 변경 수렴, binary provisional/authoritative frame 수신 |
| 실패 보존/복구 | OK — secret 누락 사전 실패, wrong-password gateway 중지, 원본 env 복구 후 row 보존 |
| Actions 제거/CI 유지 | OK — 활성 obsolete 참조 없음, verify.yml 및 관련 회귀 테스트 유지 |
| 자동 검증 | OK — pnpm test 559/559, 87 suites; lint 332개 파일 |
| 앱 build/실행/종료 | OK — 문서의 build 명령 성공, production start 10210 실제 사용 후 port 닫힘 |
| 검증 컨테이너 종료 | OK — project 컨테이너 없음, env와 volume 보존 |

### 단계별 검증 결과
- [Stage 1](../working/task_210_stage1.md): init/down 및 Compose 병합.
- [Stage 2](../working/task_210_stage2.md): 실제 DB/App/Auth/Realtime·재생성·실패 복구.
- [Stage 3](../working/task_210_stage3.md): workflow/문서 통합, 전체 회귀.

Node 24에서 계획의 --env-file/--run 조합이 실제 동작하지 않아 부모 Node가 env를 읽고 옵션 없는 자식 Node로 Next를 실행하는 검증된 명령을 공식 문서에 반영했다. 비밀값/실제 사용자 식별값/접근 링크 원문은 저장소 보고서에 포함하지 않았다.

## 잔여 위험과 후속 작업
### 잔여 위험
- volume은 백업이 아니다. 운영자는 matching env와 DB의 외부 보호 백업 및 복원 절차를 준비해야 한다.
- 원격 호스트/TLS/Cloud 이관은 범위 밖이다.
- GitHub CI/원격 workflow 실행은 하지 않았다. workflow 제거는 향후 승인된 PR merge 후 원격에 반영된다.
- 검증 project ttscore-selfhost-test-210의 env/volume은 의도적으로 보존했다.
### 후속 작업 후보
없음. 운영 환경 준비는 문서의 사전 조건을 따른다.

## 작업지시자 승인 요청
로컬 구현·검증·커밋까지 승인된 범위를 완료했다. PR 게시/merge는 수행하지 않았으며 별도 명시 승인 시 진행한다. Issue는 PR merge의 자동 종료 전까지 OPEN으로 유지한다.
