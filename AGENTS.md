# AGENTS.md

본 저장소에서 작업하는 모든 코딩 에이전트(Codex, Claude Code 등)가 따르는 프로젝트 운영 규칙이다.

## 프로젝트 개요

TTScore는 탁구 경기방을 만들고 참가자들이 각자 결과를 입력하면 현황표와 순위를 실시간으로 공유하는 Next.js 애플리케이션이다.

## 작업 안전 규칙

- 범위가 불명확하거나 기존 작업과 충돌할 가능성이 있으면 먼저 확인한다.
- 사용자나 다른 작업자가 만든 변경은 되돌리지 않는다.
- 문서 수정은 기존 내용을 먼저 읽고 필요한 부분만 수정하며, 불가피할 때만 내용을 추가한다.
- 모든 문서의 본문은 한국어로 작성한다. OpenSpec 검증용 구조 헤딩과 SHALL/MUST 키워드는 영어로 유지한다.
- 원격 push, PR 게시·merge 및 파괴적 작업은 작업지시자의 명시 지시 없이 수행하지 않는다.
- 충돌은 양쪽 의도와 관련 계약을 확인해 해결하고 영향 경로를 검증한다.

## OpenSpec 기반 작업

- 기능 추가·버그 수정·구조 변경 요청을 받으면 사용자가 OpenSpec을 언급하거나 명령을 입력하지 않아도 OpenSpec의 `spec-driven` 흐름을 자동으로 적용한다. 변경 제안·명세·설계·구현 항목은 `openspec/changes/`, 반영된 명세는 `openspec/specs/`에서 관리한다.
- 프로젝트 맥락과 작성 언어는 [`openspec/config.yaml`](openspec/config.yaml)를 따른다. CLI는 저장소 루트에서 `pnpm exec openspec`으로 실행한다.
- 공유 스킬 본문의 명령 예시는 사용하는 도구의 호출 방식으로 해석한다. Codex는 `$openspec-*`, Claude Code는 `/opsx:*`, Oh My Pi는 `/opsx-*`를 사용하며 구체적인 대응은 [실행 안내](README.md)의 표를 따른다.
- 작업 시작 시 `pnpm exec openspec list --json`으로 진행 중인 변경을 확인하고 요청과 관련된 변경을 이어간다. 새 요구가 불명확하면 `openspec-explore`, 새 변경을 구체화할 때는 `openspec-propose`, 기존 계획을 수정할 때는 `openspec-update-change` 스킬을 자동 선택해 읽고 따른다. 관련 변경이 여러 개이고 요청만으로 대상을 구분할 수 없을 때만 확인한다.
- 탐색·제안·구현·명세 동기화·보관은 생성된 OpenSpec 스킬과 명령을 사용한다. 제안은 계획만 작성하며, 제안을 제시한 뒤 사용자가 구현·적용을 명시적으로 요청하면 별도 명령 입력 없이 `openspec-apply-change`를 선택한다. 명세 동기화·보관 요청에도 해당 스킬을 선택한다. 산출물은 필요에 따라 수정할 수 있으며 별도 Issue·task 브랜치·단계 보고서를 요구하지 않는다.
- 기존 제품 문서와 과거 기록을 초기화 과정에서 일괄 명세로 옮기거나 재작성하지 않는다.
- 단순 질문·조사·오탈자·안내 문구 수정에는 불필요한 변경 제안이나 명세를 만들지 않는다. 사용자가 해당 작업에도 OpenSpec 적용을 명시하면 그 요청을 따른다.

## Next.js 규칙

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

### Local server workflow

- 검증 중 로컬 개발 서버를 시작해도 되지만 작업 완료 후 실행 상태로 남겨 두지 않는다.

## 문서와 스킬

- [실행 안내](README.md) - 프로젝트 개요, 초기 설정, 빌드
- 제품 문서는 기존 `docs/`를 사용한다.
- `mydocs/`의 과거 산출물은 기록이며 현행 운영 규칙이 아니다.
- 공유 스킬 본문은 `mydocs/skills/`에 보관한다. Codex(`.agents/skills`)와 Claude Code(`.claude/skills`)는 심볼릭 링크로 같은 본문을 인식한다. OpenSpec이 생성한 `openspec-*` 스킬도 이 경로에 보관하며 Oh My Pi 연동은 `.omp/`를 사용한다.

## 작업 규칙

- 작업 시간의 시작과 종료는 작업지시자가 결정한다. 에이전트가 임의로 작업 종료를 제안하거나 시간을 한정하지 않는다.
- 채팅에서 이 저장소의 Markdown 파일을 안내할 때는 상대 경로를 사용하는 Markdown 링크로 제공한다. 예: `[운영 규칙](AGENTS.md)`, `[실행 안내](README.md)`.
