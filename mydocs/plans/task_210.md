# Task #210 수행계획서

GitHub Issue: [#210](https://github.com/kdm1jkm/ttscore/issues/210)

## 목적
Supabase 전용 GitHub Actions를 제거하고 별도 Docker Compose named volume 운영 경로를 제공한다. 컨테이너 재생성 후 방과 Auth 데이터 및 private Realtime을 유지한다.

## 배경
기존 DB는 tmpfs이고 local 실행기는 환경값을 재생성한다. volume만 추가하면 저장된 DB와 비밀값이 불일치한다. Cloud 데이터는 이관하지 않는다.

## 범위
### 포함
별도 Compose override, selfhost init/up/down, canonical migration, 보호 테스트, Supabase workflow 제거, 운영 문서 갱신.
### 제외
Cloud 데이터/secret 변경, 기존 일회성 명령 변경, 원격 호스트/TLS/DNS, PR 게시와 merge.

## 설계 방향
- base Compose는 유지하며 명시적 selfhost override만 db-data volume을 선택한다.
- init은 기존 env 및 env 없는 기존 volume을 거부한다. down은 env와 volume을 보존한다.
- Realtime healthy 이후 CLI migration을 적용하고 이력 일치 후 Kong을 시작한다.
- 실패 시 reset/repair/snapshot 재실행 없이 중지한다. 비밀값은 출력하지 않는다.

## 문서 위치 판단
| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| README.md | 공식 안내 | 사용자 | README.md | mydocs/manual | 기존 빠른 실행 진입점 |
| docs/deployment.md | 공식 운영 계약 | 운영자 | docs/deployment.md | mydocs/manual | 기존 제품 배포 문서 |
| docs/testing.md | 공식 검증 안내 | 기여자 | docs/testing.md | mydocs/manual | 기존 테스트 참조 |

## 예상 변경 파일
신규: docker-compose.selfhost.yml, scripts/selfhost-supabase.mjs, tests/integration/local/selfhost-supabase.test.ts.
수정: package.json, README.md, docs/deployment.md, docs/testing.md.
삭제: Supabase deploy/keep-alive workflows와 해당 source-text 테스트 및 deployment-docs.test.ts.
산출물: task_210_impl.md, task_210_stage1/2/3.md, task_210_report.md.

## 잠정 단계
1. 별도 volume과 init/down 및 보호 경계 검증.
2. migration/up 및 실제 영속성/Auth/Realtime 검증.
3. Actions/obsolete 테스트 제거, 문서 통합 및 전체 회귀.

## 검증 계획
- frozen dependency 설치, CLI/Compose 확인.
- node --test tests/integration/local/selfhost-supabase.test.ts tests/integration/local/create-local-env.test.ts.
- 실제 Compose 렌더링/volume/이력, 재실행 및 down/up 데이터 유지, 실패 복구.
- 실제 앱 build/start 포트 10210, 두 브라우저 탭 Realtime 수렴. 종료 후 서버와 컨테이너 중지, env/volume 보존.
- pnpm test 및 활성 obsolete 참조 검색, git diff --check.

## 리스크
비밀값 재생성은 기존 DB 접근을 깨뜨린다. env/data를 한 쌍으로 백업하고 자동 재생성을 금지한다. 기존 supabase:verify는 DB 제약을 변경하므로 영속 환경에서 사용하지 않는다.

## 승인 요청 사항
사용자는 계획 및 로컬 커밋까지 모든 단계를 명시 승인했다. PR 게시와 merge는 별도 승인 대상이다.
