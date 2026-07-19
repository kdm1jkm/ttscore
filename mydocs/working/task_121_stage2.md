# Task #121 Stage 2 단계 보고서

GitHub Issue: #121 (https://github.com/kdm1jkm/ttscore/issues/121)
구현계획서: ../plans/task_121_impl.md
Stage: 2

## 단계 목적

upstream UUPM v2.11.0이 Codex용으로 생성하는 보조 Skill 묶음을 저장소 로컬 Skill 진실 원천에 반영한다. UUPM CLI는 임시 staging directory에서만 실행하고, 생성 결과는 mydocs/skills/ 아래에만 보존하며 userspace·.codex·전역 설정은 변경하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| mydocs/skills/banner-design/** | upstream 생성 Skill과 references를 저장소 로컬에 반영, 2 files / 13,319 bytes |
| mydocs/skills/brand/** | upstream 생성 Skill·references·scripts·templates를 저장소 로컬에 반영, 18 files / 88,892 bytes |
| mydocs/skills/design/** | upstream 생성 Skill·data·references·scripts를 저장소 로컬에 반영, 35 files / 241,945 bytes |
| mydocs/skills/design-system/** | upstream 생성 Skill·data·references·scripts·templates를 저장소 로컬에 반영, 27 files / 179,018 bytes |
| mydocs/skills/slides/** | upstream 생성 Skill·references를 저장소 로컬에 반영, 6 files / 19,304 bytes |
| mydocs/skills/ui-styling/** | upstream 생성 Skill·references·scripts·tests·LICENSE.txt를 저장소 로컬에 반영, 16 files / 170,926 bytes |
| mydocs/skills/ui-ux-pro-max/** | UUPM Skill·data·stacks·scripts를 저장소 로컬에 반영, 39 files / 1,734,716 bytes |
| mydocs/plans/task_121_impl.md | PATH Python 부재 시 Codex bundled Python을 사용하는 Stage 2·3 검증 fallback 반영 |
| mydocs/working/task_121_stage2.md | 본 단계의 도입·검증·잔여 위험·다음 단계 승인 기록 |

## 본문 변경 정도 / 본문 무손실 여부

upstream CLI의 임시 생성 결과를 수동 재작성하지 않고 7개 top-level Skill 디렉터리 그대로 복사했다. 저장소 diff 검사를 위해 `ui-ux-pro-max/scripts/design_system.py`와 `ui-ux-pro-max/scripts/search.py`의 trailing whitespace만 정규화했으며, 기능·내용은 재작성하지 않았다. 실행 중 생성된 `__pycache__` 산출물은 저장소에 포함하지 않았다. 대상 디렉터리는 사전에 존재하지 않음을 확인했으며 기존 frontend-design, security-review와 기존 Hyper-Waterfall Skill 본문은 변경하지 않았다. 제품 코드·skills-lock.json·.codex 디렉터리는 변경하지 않았다.

## 검증 결과

실행 명령:

    pnpx --yes ui-ux-pro-max-cli@2.11.0 init --ai codex
    git status --short --branch
    Get-ChildItem -Recurse mydocs/skills
    Get-Item -Force .agents/skills,.claude/skills | Format-List FullName,LinkType,Target
    git diff -- skills-lock.json
    python .agents/skills/ui-ux-pro-max/scripts/search.py --help
    Codex bundled Python 3.12.13 .agents/skills/ui-ux-pro-max/scripts/search.py --help
    git diff --check

결과:

- OK: pnpx는 저장소 밖 임시 staging directory에서만 실행했고 registry package ui-ux-pro-max-cli@2.11.0을 사용했다.
- OK: 생성된 7개 디렉터리만 mydocs/skills/로 복사했고, staging directory는 작업 종료 후 제거했다.
- OK: 총 7개 Skill, 143 files, 2,448,120 bytes가 추가됐다.
- OK: 7개 디렉터리 모두 SKILL.md를 포함하고, 각 frontmatter의 name·description이 확인됐다.
- OK: .codex가 저장소에 생성되지 않았다.
- OK: .agents/skills와 .claude/skills가 기존대로 ../mydocs/skills 심볼릭 링크를 가리킨다.
- OK: git diff -- skills-lock.json 출력이 비어 있어 lock 파일은 변경되지 않았다.
- MISS 후 대체 성공: 기본 python 명령은 PATH에 없어 실행되지 않았다. 새 Python은 설치하지 않고 Codex bundled Python 3.12.13을 사용해 search.py --help를 성공시켰다.
- OK: bundled Python 실행으로 생성된 `__pycache__` 산출물을 확인 후 제거해 커밋 대상에서 제외했다.
- OK: git diff --check가 경고 없이 통과했다.

## 잔여 위험

- 7개 Skill 묶음은 약 2.45 MB로 단일 ui-ux-pro-max보다 크다. 사용자가 보조 Skill을 허용했으므로 현재 범위에는 포함하되, 이후 유지보수 시 upstream update와 파일 hash를 함께 검토해야 한다.
- upstream registry package와 GitHub source tag의 CLI metadata version 표기가 다르다. local adoption 기준은 pnpx로 실행한 ui-ux-pro-max-cli@2.11.0과 현재 커밋의 파일 hash로 고정한다.
- 일부 보조 Skill은 TTScore의 UI 작업 범위를 넘어 브랜드·배너·슬라이드 생성 기능을 포함한다. 이번 Stage에서는 파일을 보존했지만, 실제 적용은 task 요구와 Skill trigger에 맞춰 제한한다.

## 다음 단계 영향

- Stage 3에서는 mydocs/skills/ui-ux-pro-max/scripts/search.py를 Codex bundled Python으로 실행해 TTScore 대표 UI를 평가한다.
- Next.js stack key가 실제 help 출력에서 지원됨을 확인했으므로 nextjs 검색을 사용한다. 필요 시 react와 html-tailwind를 보조 검색으로 사용한다.
- 파일럿 평가에서는 기존 frontend-design, TTScore 디자인 토큰, 접근성 계약과 UUPM 보조 Skill의 제안을 함께 비교하되 제품 소스는 수정하지 않는다.
- .agents/skills와 .claude/skills는 계속 같은 mydocs/skills를 공유하며 userspace 설치는 사용하지 않는다.

## 승인 요청

- Stage 2의 7개 보조 Skill 저장소 로컬 도입과 검증 결과를 승인해 주십시오.
- Stage 3에서 UUPM search.py의 design-system·nextjs·UX 검색으로 홈 화면과 공통 UI를 평가하는 단계 진입을 승인해 주십시오.
