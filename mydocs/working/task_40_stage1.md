# Stage 1 완료 보고서 - 운영 진입점과 적용 메타데이터 구성

GitHub Issue: [#40](https://github.com/kdm1jkm/ttscore/issues/40)
구현계획서: [`task_40_impl.md`](../plans/task_40_impl.md)
Stage: 1

## 단계 목적

Hyper-Waterfall 작업 절차를 에이전트와 GitHub가 직접 인식하는 진입점에 적용하고, 설치 버전과 locale을 명시적으로 기록한다. 프로젝트별 Issue 기반 문서명 계약을 진입 규칙에 반영하며 기존 Next.js·로컬 서버 규칙을 보존한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `AGENTS.md` | Hyper-Waterfall 핵심 규칙, Issue 기반 명명, 필수 매뉴얼·스킬 인덱스와 채팅 내 Markdown 상대 링크 규칙 병합 |
| `CLAUDE.md` | `AGENTS.md`를 Claude Code의 단일 운영 규칙 원본으로 연결 |
| `.github/ISSUE_TEMPLATE/task.yml` | 배경, 목표, 범위, 수용·검증 기준과 label 후보를 받는 Issue Form 추가 |
| `.github/pull_request_template.md` | Stage, 작업 문서, 검증 근거와 위험을 구조화한 PR 템플릿 추가 |
| `.hyper-waterfall/version.json` | framework `0.3.0`, release `v0.3.0`, locale `ko` 설치 상태 기록 |
| `mydocs/orders/20260714.md` | Stage 1 완료와 승인 대기 상태 반영 |

파일 규모:

- `AGENTS.md`: 67줄
- `CLAUDE.md`: 5줄
- Issue Form: 112줄
- PR 템플릿: 108줄
- 버전 상태: 9줄

## 본문 변경 정도 / 본문 무손실 여부

`AGENTS.md`는 기존 파일에 Hyper-Waterfall 규칙을 병합하는 방식으로 재구성했다. 기존 Next.js 에이전트 경고와 로컬 개발 서버 종료 규칙은 유지했다. 작업지시자가 제거를 요청한 TTScore data consistency 규칙만 제외했다.

`CLAUDE.md`, GitHub 템플릿과 버전 상태는 신규 파일이다. 저장소 원격은 `kdm1jkm/ttscore`, 기준 브랜치는 실제 구성인 `main`, locale은 `ko`로 치환했다.

추가 피드백에 따라 채팅에서 저장소 Markdown 파일을 안내할 때 상대 경로 Markdown 링크를 사용하도록 `AGENTS.md`에 명시했다.

## 검증 결과

실행 명령:

```powershell
Get-Content .hyper-waterfall/version.json -Raw | ConvertFrom-Json
rg -n "\{PROJECT_|\{BASE_BRANCH\}|\{RELEASE_BRANCH\}|\{REPO_NAME\}|\{REPO_SLUG\}|\{PR_TEMPLATE_PATH\}" AGENTS.md CLAUDE.md .github
rg -n "TTScore data consistency|RoomSnapshot" AGENTS.md
rg -n "상대 경로를 사용하는 Markdown 링크" AGENTS.md
git diff --check
```

결과:

- OK: 버전 JSON 파싱 성공
- OK: `schemaVersion=0.1.0`, `frameworkVersion=0.3.0`, `releaseTag=v0.3.0`, `locale=ko`
- OK: 프로젝트별 치환이 필요한 placeholder 0건
- OK: 제거 대상 consistency 규칙 참조 0건
- OK: 채팅 내 Markdown 상대 링크 규칙 1건 확인
- OK: Stage 1 필수 경로 5개 모두 존재
- OK: `git diff --check` 경고 없음

## 잔여 위험

- GitHub Issue Form과 PR 템플릿은 저장소에 커밋된 후 GitHub UI에서 실제 노출 상태를 추가 확인해야 한다.
- `AGENTS.md`가 참조하는 매뉴얼과 스킬은 Stage 2와 Stage 3에서 각각 커밋해야 링크가 완성된다.

## 다음 단계 영향

- Stage 2는 `AGENTS.md`가 선언한 Issue 기반 파일명과 문서 위치 정책을 중앙 템플릿 및 운영 매뉴얼 전체에 적용한다.
- Stage 2 완료 전에는 매뉴얼 링크 일부가 아직 현재 커밋에 포함되지 않는다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 운영 매뉴얼·문서 템플릿 구성으로 진행한다.
