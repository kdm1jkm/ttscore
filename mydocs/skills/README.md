# 공유 스킬

저장소의 디자인·UI·보안 일반 스킬과 OpenSpec이 생성한 작업 스킬을 보관한다.

- [banner-design](banner-design/SKILL.md)
- [brand](brand/SKILL.md)
- [design](design/SKILL.md)
- [design-system](design-system/SKILL.md)
- [frontend-design](frontend-design/SKILL.md)
- [security-review](security-review/SKILL.md)
- [slides](slides/SKILL.md)
- [ui-styling](ui-styling/SKILL.md)
- [ui-ux-pro-max](ui-ux-pro-max/SKILL.md)

본문 위치는 `mydocs/skills/{skill-name}/SKILL.md`이다. Codex는 `.agents/skills`, Claude Code는 `.claude/skills`의 기존 심볼릭 링크로 같은 본문을 인식한다.

## OpenSpec 스킬

- [변경 제안](openspec-propose/SKILL.md)
- [탐색](openspec-explore/SKILL.md)
- [구현](openspec-apply-change/SKILL.md)
- [변경 갱신](openspec-update-change/SKILL.md)
- [명세 동기화](openspec-sync-specs/SKILL.md)
- [변경 보관](openspec-archive-change/SKILL.md)

`openspec-*` 본문은 OpenSpec CLI가 관리한다. 직접 번역하거나 수정하지 않고
`pnpm exec openspec update`로 갱신한다. 프로젝트별 안내와 한국어 작성 규칙은
[OpenSpec 설정](../../openspec/config.yaml)에 둔다. Oh My Pi의 스킬·명령은 `.omp/`에 생성된다.
