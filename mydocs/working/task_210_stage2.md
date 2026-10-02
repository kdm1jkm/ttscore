# Task #210 Stage 2 완료 보고서
GitHub Issue: [#210](https://github.com/kdm1jkm/ttscore/issues/210)
구현계획서: [task_210_impl.md](../plans/task_210_impl.md)
Stage: 2

## 단계 목적
canonical migration을 적용하고 실제 앱의 방/Auth/Realtime이 컨테이너 재생성 후 유지됨을 검증한다.

## 산출물
| 파일 | 변경 요약 |
|---|---|
| scripts/selfhost-supabase.mjs | up, env 검증/우선순위, CLI migration, 이력 대조, secret redaction |
| package.json | selfhost up |
| selfhost-supabase.test.ts | missing-env up 보호 |
| task_210_impl.md | 실제 Node/Next 환경 전달 호환성 대응 |

## 본문 변경 정도 / 본문 무손실 여부
앱 코드 및 기존 local 실행기 변경 없음. 영속 환경에 destructive verifier를 실행하지 않았다.

## 검증 결과
- 보호 테스트 10/10 통과. biome 신규 파일 점검 성공.
- project ttscore-selfhost-test-210 실제 db/auth/rest/realtime 부팅 후 canonical migration 11개 적용, 실제 DB 이력과 파일 timestamp 집합 정확히 일치. 이후 up은 기존 이력 재사용.
- 실제 DB mount Type=volume, Name=ttscore-selfhost-test-210_db-data 확인.
- 앱 production build 성공. start HTTP 10210에서 합성 방, A/B 참가자, 단판 대진, 11:0 점수 저장.
- service client로 room 전체 row/data/typed metadata/revision 및 Auth ID를 메모리에 보관해 down/up 이후 동일함을 확인. 환경파일 byte 동일.
- 동일 편집/조회 링크 재개 후 11:1~11:4 변경이 새로고침 없이 조회 탭에 수렴. CDP WebSocket binary frame에서 provisional·authoritative 실제 수신을 확인.
- 기존 env init 거부 및 byte 보존, volume-only init 거부 및 새 env 미생성, JWT_SECRET 누락의 사전 실패 확인.
- 검증용 비밀번호 불일치 up 실패에서 gateway exited, 진단에 비밀번호 미노출 확인. 원본 env로 복구 후 전체 room row와 migration 이력 유지.
- Node --run의 env 전달 실패 및 직접 Next worker의 ERR_WORKER_INVALID_EXEC_ARGV를 관측했다. 부모 Node에서 환경을 로드하고 옵션 없는 자식 Node로 Next를 실행해 해결했다.
- 브라우저 두 탭 종료, 앱 서버 종료, selfhost down 완료. env와 volume은 보존했다. 임시 invalid/wrong env 사본은 제거했다.

## 잔여 위험
volume은 백업이 아니다. 운영자는 데이터와 matching env를 한 쌍으로 별도 백업해야 한다.

## 다음 단계 영향
Stage 3 공식 문서는 실측된 부모/자식 Node 실행 명령을 사용한다.

## 승인 요청
로컬 커밋까지 사용자 일괄 승인에 따라 Stage 3를 진행한다.
