# 단계 보고서

GitHub Issue: [#125](https://github.com/kdm1jkm/ttscore/issues/125)
구현계획서: [`task_125_impl.md`](../plans/task_125_impl.md)
Stage: 2

## 단계 목적

활성 운영 매뉴얼의 `origin/main` 동기화 절차를 Stage 1의 merge 정책과 일치시키고, 작업 브랜치 merge와 최종 PR squash merge의 차이를 문서화한다. Task #121에서 발생한 정책 인식 회귀의 원인과 재발 방지를 troubleshooting 기록으로 남긴다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/git_workflow_guide.md` | merge 기반 동기화 표준과 작업 브랜치 merge·PR squash 구분을 추가했다. |
| `mydocs/manual/task_workflow_guide.md` | 타스크 절차 앞에 `origin/main` 동기화 정책을 추가했다. |
| `mydocs/manual/pr_command_guide.md` | 게시 전 작업 브랜치 merge와 최종 PR squash merge의 구분 및 rebase 대체 금지를 추가했다. |
| `mydocs/troubleshootings/task_125_merge_sync_policy.md` | 회귀의 증상·재현 조건·원인·해결·재발 방지·검증·참고를 기록했다. |
| `mydocs/working/task_125_stage2.md` | Stage 2 구현·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 매뉴얼은 재작성하지 않고 관련 용어와 절차에 12개 문장을 추가했다. 기존 브랜치 흐름, PR 게시·squash 명령, 승인 경계는 보존했다. 신규 troubleshooting 문서는 중앙 템플릿의 필수 섹션으로 작성했으며 제품 코드·테스트는 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
rg -n -i "origin/main|git fetch origin|git merge origin/main|rebase|--rebase|squash" AGENTS.md mydocs/manual mydocs/skills
rg -n "^## 증상|^## 재현 조건|^## 원인|^## 해결|^## 재발 방지|^## 검증|^## 참고" mydocs/troubleshootings/task_125_merge_sync_policy.md
git diff --check
```

결과:

- 전체 `rg`: OK. `AGENTS.md`, 활성 매뉴얼, 활성 Skill에 `git fetch origin` 후 `git merge origin/main` 절차가 확인되었다. rebase 문구는 금지·오류·회귀 원인 설명으로만 남았다.
- troubleshooting 섹션 검색: OK. `증상`, `재현 조건`, `원인`, `해결`, `재발 방지`, `검증`, `참고`가 모두 존재한다.
- `git diff --check`: OK. 경고가 출력되지 않았다.

## 잔여 위험

- 키워드 검색만으로 문장 의미를 완전히 판정할 수 없으므로 Stage 3의 좁은 정책 검증 스크립트와 수동 문맥 검토가 필요하다.
- `mydocs/troubleshootings/`의 회귀 설명은 자동 활성 절차 검사 대상에서 제외해야 한다.

## 다음 단계 영향

- Stage 3에서 활성 정책 검증 스크립트와 `pnpm verify:git-policy` 명령을 추가하고, 현재 문서 상태를 자동·수동으로 최종 감사한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다.
