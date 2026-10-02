# Task #210 Stage 3 완료 보고서
GitHub Issue: [#210](https://github.com/kdm1jkm/ttscore/issues/210)
구현계획서: [task_210_impl.md](../plans/task_210_impl.md)
Stage: 3

## 단계 목적
Supabase 전용 Actions를 제거하고 별도 영속 운영 계약을 공식 문서에 통합한다.

## 산출물
| 파일 | 변경 요약 |
|---|---|
| Supabase deploy/keep-alive workflows | 삭제 |
| 해당 workflow 테스트 2개, deployment-docs.test.ts | obsolete source-text 테스트 삭제 |
| README.md | 일회성/영속 경로 구분, init/up/app/down 요약 |
| docs/deployment.md | 기존 일회성 안내 보존, hosted 자동 배포를 영속 운영/백업/복구 계약으로 교체 |
| docs/testing.md | 현행 verify.yml 참조 |

## 본문 변경 정도 / 본문 무손실 여부
deployment의 hosted baseline/Cloud Actions 절차는 새 활성 운영 계약으로 교체했다. 과거 mydocs 이력은 보존했다. 기존 앱 코드, base Compose, local 실행기, verify.yml, SQL과 Supabase dependency는 변경하지 않았다.

## 검증 결과
- pnpm test: 559 tests, 87 suites, 559 pass, 0 fail.
- pnpm lint: 332개 파일, 수정 없음, 통과.
- 문서의 부모/자식 Node production build 명령: compile/TypeScript/static generation 모두 성공.
- .github/tests/scripts/docs/README/package 대상 retired workflow 및 SUPABASE_MIGRATIONS_ENABLED 검색: no matches.
- 실제 영속성/Auth/Realtime 및 실패 복구는 [Stage 2](task_210_stage2.md)에서 입증했다.
- 최종 종료 검증: port 10210 닫힘, 검증 project 컨테이너 없음, matching env/volume 보존.

## 잔여 위험
백업/원격 호스트/TLS 구축은 하지 않았다. 실제 GitHub Actions 제거 효과는 PR merge 후 원격에 반영된다.

## 다음 단계 영향
로컬 최종 보고서와 묶음 커밋까지 수행한다. PR 게시와 merge는 이번 승인 밖이다.

## 승인 요청
로컬 커밋까지 일괄 승인에 따라 최종 보고를 기록한다.
