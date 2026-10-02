# Task #210 구현계획서

수행계획서: [task_210.md](task_210.md)
GitHub Issue: [#210](https://github.com/kdm1jkm/ttscore/issues/210)

## 단계 개요
| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 영속 volume 및 비밀값 보호 | override, init/down, 테스트 | 보호 테스트, 실제 Compose 렌더링 및 init/down |
| 2 | canonical migration과 앱 | up, 테스트 확장 | 실제 DB/Auth/Realtime 및 재생성/실패 복구 |
| 3 | Actions 제거 및 통합 | workflow 삭제, 공식 문서 | 전체 pnpm test 및 활성 참조 검색 |

## 문서 위치 확인
README.md, docs/deployment.md, docs/testing.md는 수행계획서와 같은 기존 공식 위치다. 계획/보고는 mydocs에 둔다.

## Stage 1 — 영속 volume 및 비밀값 보호
### 산출물
- docker-compose.selfhost.yml: db-data, snapshot profile, Kong dependency override
- scripts/selfhost-supabase.mjs: init/down, 옵션 whitelist, 기존 파일/volume 보호
- package.json: init/down scripts
- tests/integration/local/selfhost-supabase.test.ts: 실제 subprocess 보호 경계
### 변경 내용
기존 base/local 경로는 바꾸지 않는다. init은 volume 조회 성공 후 새 env만 생성한다. down은 volume/env를 삭제하지 않는다.
### 검증
node --test tests/integration/local/selfhost-supabase.test.ts tests/integration/local/create-local-env.test.ts
Node 24.21.0은 script 뒤의 --env-file도 선처리하여 missing env에서 CLI 진입 전 exit 9가 발생했다. 따라서 package script와 subprocess 호출은 node -- scripts/selfhost-supabase.mjs 형식으로 Node 옵션 해석을 종료한다. 사용자 CLI 계약은 동일하다.
실제 CLI init/down 및 merged/base Compose model 대조. git diff --check.
### 커밋
Task #210 Stage 1: 별도 영속 Compose와 비밀값 보호 도입

## Stage 2 — canonical migration과 앱
### 산출물
같은 CLI의 up, package script, missing-env up 테스트.
### 변경 내용
env parser 재사용, 파일 우선 환경, 필수값/port 검증, config/CLI 확인, Kong stop, db/auth/rest/realtime healthy, CLI list/dry-run/push, 파일 이력 대조, Kong 시작. 출력 secret redaction. reset/repair 없음.
### 검증
보호 테스트; project ttscore-selfhost-test-210와 env .env.selfhost-test-210으로 실제 부팅/재실행/down-up. migration 집합, room row, Auth ID 보존. 앱 build/start 포트 10210에서 두 탭 Realtime. 기존 env 재init/volume-only init/누락 secret/잘못된 DB 비밀번호 실패 후 원본 env 복구. 종료 후 서버/컨테이너 중지, env/volume 보존. git diff --check.
실측한 Node 24의 --run 환경 전달 및 Next worker execArgv 문제 때문에 앱은 env를 읽은 부모 Node가 옵션 없는 자식 Node의 Next bin을 실행한다. 검증된 명령: node --env-file=.env.selfhost-test-210 -e "process.exitCode = require('node:child_process').spawnSync(process.execPath, ['node_modules/next/dist/bin/next', ...process.argv.slice(1)], {stdio:'inherit'}).status ?? 1" -- start -p 10210. build/dev도 같은 wrapper에서 action만 바꾼다.
### 커밋
Task #210 Stage 2: 영속 migration과 앱 연결 검증

## Stage 3 — Actions 제거 및 통합
### 산출물
두 Supabase workflow, 두 workflow 테스트, deployment-docs 테스트 삭제. README/deployment/testing 갱신.
### 변경 내용
verify.yml 유지, canonical migration과 env/data 백업 및 일회성 경로 구분 문서화. 과거 mydocs 이력/Cloud 자원 변경 없음.
### 검증
pnpm test. .github/tests/scripts/docs/README/package의 retired workflow/variable 검색. git diff --check.
### 커밋
Task #210 Stage 3 + 최종 보고서: Supabase Actions 제거 및 영속 운영 문서화

## 검증 및 커밋
각 단계 smoke와 테스트 성공 후 단계 소스/보고서를 같은 커밋으로 묶는다. 실패하면 같은 단계에서 원인을 해결한다.

## 단계 의존성
Stage 1 검증 후 2, Stage 2 검증 후 3.

## 위험과 대응
비밀값과 volume 대응을 보존한다. 검증용 project만 실패 시나리오에 사용하며 기존 supabase:verify는 사용하지 않는다.

## 승인 요청 사항
사용자의 로컬 커밋까지 전체 승인에 따라 실행한다. PR 게시/merge는 하지 않는다.
