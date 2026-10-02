# Task #210 Stage 1 완료 보고서
GitHub Issue: [#210](https://github.com/kdm1jkm/ttscore/issues/210)
구현계획서: [task_210_impl.md](../plans/task_210_impl.md)
Stage: 1

## 단계 목적
기존 일회성 환경을 유지하고 별도 영속 volume 및 비밀값 보호 경계를 제공한다.

## 산출물
| 파일 | 변경 요약 |
|---|---|
| docker-compose.selfhost.yml | db-data, snapshot profile, Kong dependency override |
| scripts/selfhost-supabase.mjs | init/down 및 기존 env/volume 보호 |
| package.json | 전용 init/down 명령 |
| tests/integration/local/selfhost-supabase.test.ts | 실제 subprocess 보호 테스트 |
| task_210_impl.md | 관측된 Node 옵션 선처리 대응 기록 |

## 본문 변경 정도 / 본문 무손실 여부
base Compose와 기존 local 스크립트 및 exported API는 변경하지 않았다.

## 검증 결과
- frozen install 성공, Supabase CLI 2.109.1, Compose v5.5.1 확인.
- 보호 테스트 및 기존 create-local-env 테스트 9/9 통과.
- 실제 init/down 성공: project ttscore-selfhost-test-210. env는 보존됨.
- 메모리에서 merged/base Compose JSON 대조: base tmpfs, override volume, read-only SQL bind 3개, Kong snapshot 의존성 제거 확인.
- biome check --write: 신규 파일 2개 정리.
- Docker daemon 미실행은 docker desktop start로 해결했다.
- Node가 script 뒤 --env-file도 선처리하는 문제는 node -- script로 해결했다.

## 잔여 위험
up/migration 및 데이터 재생성 검증은 Stage 2 대상이다.

## 다음 단계 영향
같은 env/project로 Stage 2를 검증한다. env를 재생성하지 않는다.

## 승인 요청
로컬 커밋까지 사용자 일괄 승인에 따라 Stage 2를 진행한다.
