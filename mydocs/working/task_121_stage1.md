# Task #121 Stage 1 단계 보고서

GitHub Issue: #121 (https://github.com/kdm1jkm/ttscore/issues/121)
구현계획서: ../plans/task_121_impl.md
Stage: 1

## 단계 목적

공식 UUPM v2.11.0과 pnpx Codex 설치 결과를 확인하고, upstream 생성 경로와 TTScore의 저장소 로컬 Skill 구조를 대조해 Stage 2에서 보존할 파일과 제외할 파일을 확정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| mydocs/tech/task_121_uupm_adoption.md | upstream release·CLI·Codex probe·저장소 구조 조사, local import 결정, 보류 사항 기록 |
| mydocs/plans/task_121_impl.md | upstream Codex 경로가 .codex/skills임을 반영하고 임시 staging 후 ui-ux-pro-max만 복사하는 Stage 2 절차로 보정 |
| mydocs/working/task_121_stage1.md | 본 단계의 조사·검증·잔여 위험·다음 단계 승인 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기술 조사 문서는 신규 작성했다. 구현계획서는 Stage 1에서 확인된 경로 차이와 CLI 생성 범위를 반영하는 최소 수정만 수행했으며, 기존 Stage 분할과 제품 코드 제외 범위는 유지했다. 제품 소스와 기존 Skill 본문은 변경하지 않았다.

## 검증 결과

실행 명령:

    git status --short --branch
    git log --oneline -3 --decorate
    Get-Item -Force .agents/skills,.claude/skills | Format-List FullName,LinkType,Target
    gh api repos/nextlevelbuilder/ui-ux-pro-max-skill --jq '{full_name,default_branch,html_url,license:.license.spdx_id}'
    gh api repos/nextlevelbuilder/ui-ux-pro-max-skill/contents/skill.json --jq '{path,sha,size,download_url}'
    gh api repos/nextlevelbuilder/ui-ux-pro-max-skill/releases/latest --jq '{tag_name,name,published_at,html_url,assets:[.assets[]|{name,size,browser_download_url}]}'
    pnpm view ui-ux-pro-max-cli version license dist-tags --json
    pnpx --yes ui-ux-pro-max-cli@2.11.0 init --ai codex
    git diff --check

결과:

- OK: local/task121 상태가 clean이었고, 계획 커밋 f74392d가 기준점이었다.
- OK: .agents/skills와 .claude/skills가 모두 ../mydocs/skills 심볼릭 링크였다.
- OK: upstream 저장소는 nextlevelbuilder/ui-ux-pro-max-skill, default branch main, license MIT로 확인됐다.
- OK: latest release는 v2.11.0이며 2026-07-13에 게시됐다.
- OK: skill.json은 name ui-ux-pro-max, version 2.11.0, license MIT, codex 플랫폼 지원을 확인했다.
- OK: pnpm view ui-ux-pro-max-cli 결과 latest/version 2.11.0, license MIT를 확인했다.
- OK: 승인된 pnpx probe는 저장소 밖 임시 디렉터리에서 실행되었고, .codex/skills 아래 banner-design, brand, design, design-system, slides, ui-styling, ui-ux-pro-max를 생성했다.
- OK: probe 종료 후 임시 디렉터리를 제거했으며 저장소에 .codex 디렉터리나 UUPM 파일이 생성되지 않았다.
- OK: upstream Codex template은 root .codex, skillPath skills/ui-ux-pro-max, scriptPath skills/ui-ux-pro-max/scripts/search.py를 사용한다.
- OK: 단계 산출물은 기술 조사·계획서·단계 보고서 경로에 한정된다.

## 잔여 위험

- GitHub v2.11.0 tag의 cli/package.json version 2.5.0과 registry package ui-ux-pro-max-cli version 2.11.0 사이에 버전 표기 차이가 있다. Stage 2에서는 registry package 2.11.0과 생성 파일 hash를 기준으로 기록한다.
- UUPM CLI는 여러 보조 Skill을 함께 생성하므로, Stage 2에서 ui-ux-pro-max 외 디렉터리가 저장소에 유입되지 않도록 staging copy 범위를 제한해야 한다.
- UUPM의 upstream data와 scripts 규모가 크므로, Stage 2에서 생성 파일 목록·라이선스·hash를 확인한 뒤 커밋해야 한다.

## 다음 단계 영향

- Stage 2는 저장소 루트에서 CLI를 실행하지 않고 임시 staging directory에서 pnpx --yes ui-ux-pro-max-cli@2.11.0 init --ai codex를 실행한다.
- .codex/skills/ui-ux-pro-max/**만 mydocs/skills/ui-ux-pro-max/**로 복사한다.
- banner-design, brand, design, design-system, slides, ui-styling, .codex, skills-lock.json은 Stage 2 산출물에서 제외한다.
- 기존 .agents/skills·.claude/skills 심볼릭 링크와 frontend-design Skill은 수정하지 않는다.

## 승인 요청

- Stage 1 조사 결과와 mydocs/plans/task_121_impl.md의 Stage 2 경로 보정을 승인해 주십시오.
- 저장소 범위를 ui-ux-pro-max Skill 단일 디렉터리로 제한하고 보조 Skill·.codex·skills-lock.json을 제외하는 Stage 2 진입을 승인해 주십시오.

## 후속 작업지시자 지시 반영

Stage 1 보고 이후 작업지시자는 userspace Skill 설치만 제외하고 UUPM CLI가 생성하는 보조 Skill을 저장소 범위에 포함하도록 승인했다. 저장소 루트의 .codex가 심볼릭 링크라는 가정은 현재 worktree에서 확인되지 않았으므로, .codex를 생성하거나 변경하지 않고 임시 staging 결과의 승인된 7개 Skill 디렉터리를 mydocs/skills/로 복사하는 방식으로 구현계획서를 보정한다.
