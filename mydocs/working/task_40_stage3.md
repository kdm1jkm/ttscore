# Stage 3 완료 보고서 - 스킬 통합과 전체 적용 검증

GitHub Issue: [#40](https://github.com/kdm1jkm/ttscore/issues/40)
구현계획서: [`task_40_impl.md`](../plans/task_40_impl.md)
Stage: 3

## 단계 목적

Hyper-Waterfall 절차 스킬과 기존 TTScore 프로젝트 스킬을 하나의 원본 디렉터리로 통합한다. Codex와 Claude Code가 각자의 기본 탐색 경로에서 동일한 스킬을 읽게 하고, 기존 스킬 내용 보존과 전체 적용 target을 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/skills/README.md` | 스킬 진실 원천과 에이전트별 링크 정책 설명 |
| `mydocs/skills/{external-pr-review,pr-merge-cleanup,task-final-report,task-register,task-stage-report,task-start,todo}/SKILL.md` | Issue 등록부터 정리까지의 Hyper-Waterfall 절차 스킬 |
| `mydocs/skills/frontend-design/**` | 기존 Codex 디자인 스킬을 내용 변경 없이 이전 |
| `mydocs/skills/security-review/**` | 기존 보안 검토 스킬을 내용 변경 없이 이전 |
| `.agents/skills` | `../mydocs/skills`를 가리키는 Codex 심볼릭 링크 |
| `.claude/skills` | `../mydocs/skills`를 가리키는 Claude Code 심볼릭 링크 |
| `mydocs/orders/20260714.md` | Stage 3 완료와 승인 대기 상태 반영 |

통합된 스킬 9개:

- `external-pr-review`
- `frontend-design`
- `pr-merge-cleanup`
- `security-review`
- `task-final-report`
- `task-register`
- `task-stage-report`
- `task-start`
- `todo`

## 본문 변경 정도 / 본문 무손실 여부

기존 `frontend-design`, `security-review` 스킬은 `origin/main`과 현재 브랜치의 공통 기준 커밋에 있는 Git blob을 `mydocs/skills` 이동본의 blob과 비교했다. 네 파일이 모두 동일해 본문 손실이나 재작성이 없다.

Hyper-Waterfall 절차 스킬은 v0.3.0 한국어 템플릿을 기준으로 적용했으며, TTScore 프로젝트 규칙에 따라 Issue 번호 전용 문서명과 단일 오늘할일 표를 사용하도록 조정했다.

## 검증 결과

실행 명령:

```powershell
git merge-base HEAD origin/main
git rev-parse "{base}:.agents/skills/{path}"
git hash-object mydocs/skills/{path}
Get-Item -Force .agents\skills,.claude\skills
Get-ChildItem mydocs\skills -Directory
rg -n "task_[m]" AGENTS.md .github mydocs
git diff --check
node {hyper-waterfall-release}/bin/hyper-waterfall.js doctor --repo .
```

결과:

- OK: 기존 프로젝트 스킬 4개 파일의 source/target Git blob 일치
  - `frontend-design/LICENSE.txt`: `f433b1a53f5b830a205fd2df78e2b34974656c7b`
  - `frontend-design/SKILL.md`: `decdff43d05908b4c1fc2cfd2d80fc5743440934`
  - `security-review/SKILL.md`: `0846d70a19224cc6cf81f75bda23a7c8f4265033`
  - `security-review/cloud-infrastructure-security.md`: `12634421765e25f961913dd380190ebfa970dd64`
- OK: 예상 스킬 9개와 실제 디렉터리 목록 일치
- OK: `.agents/skills`, `.claude/skills` 모두 `../mydocs/skills`를 가리키는 SymbolicLink
- OK: 제거된 이전 파일명 참조 0건
- OK: `git diff --check` 경고 없음
- OK: doctor version-state `0.3.0 / v0.3.0`
- OK: doctor manifest target 25개 모두 존재
- OK: doctor locale `ko`, fallback locale source와 두 symlink 확인

doctor 별도 진단:

- 외부 release 체크아웃에서 실행한 doctor가 locale 원본 대신 비지역화 `templates/**` 경로를 source로 검사해 8개 source 오류와 2개 placeholder 경고를 출력했다.
- 실제 locale source는 fallback 포함 존재하며 target 25개, version-state, locale과 symlink 검사는 통과했다.
- 이 source-path 진단은 적용 저장소 산출물 실패가 아니라 구현계획서에 사전 기록한 검사 도구 한계로 분류한다.

## 잔여 위험

- Windows 환경이나 Git 설정이 심볼릭 링크를 일반 파일로 checkout할 수 있다. clone 또는 checkout 후 링크 mode와 target을 다시 확인해야 한다.
- Hyper-Waterfall 업데이트 시 프로젝트별 Issue 전용 절차 스킬을 upstream 변경과 수동 병합해야 한다.
- doctor의 locale source-path 진단은 upstream에서 수정되기 전까지 target 검증과 분리해 해석해야 한다.

## 다음 단계 영향

- 세 Stage 산출물이 모두 커밋되면 최종 통합 검증과 최종 보고서 작성 단계로 이동한다.
- 최종 보고에서는 Git에 기록된 symlink mode, 전체 커밋 목록, 수용 기준과 doctor 진단 한계를 함께 정리한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 최종 통합 검증 및 최종 보고서 작성으로 진행한다.
