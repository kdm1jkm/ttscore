# Task #93 구현계획서 — README를 사용자 중심 안내와 간단한 실행 가이드로 재구성

수행계획서: [`task_93.md`](task_93.md)
GitHub Issue: [#93](https://github.com/kdm1jkm/ttscore/issues/93)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 공식 문서로 기술 세부사항 정리 | `docs/architecture.md`, `docs/deployment.md`, Stage 1 보고서 | README 내용별 책임 매핑, 명령·환경변수·아키텍처 설명 대조 |
| 2 | 사용자 중심 README 재구성 | `README.md`, Stage 2 보고서 | 사용자 흐름·세 실행 경로·기술 스택 순서와 문서 링크 확인 |
| 3 | 문서 일관성·회귀 검증 | README 및 공식 문서 보정, Stage 3 보고서 | 링크·명령 중복 검사, lint·test·build·diff 검증 |

## 문서 위치 확인

수행계획서에서 승인한 공식 문서 위치와 Stage 산출물 경로를 동일하게 사용한다. README는 짧은 사용자·기여자 진입점으로 유지하고, 기술 세부사항은 기존 `docs/` 공식 문서에 귀속한다. Hyper-Waterfall 단계 보고서는 `mydocs/working/`에 남긴다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `README.md` | `README.md` | `README.md` | OK | 사용자 설명, 세 가지 실행 경로, 기술 스택과 상세 문서 링크를 둔다. |
| `docs/architecture.md` | `docs/architecture.md` | `docs/architecture.md` | OK | 데이터 저장, JSONB, Realtime, 디렉터리 책임과 의존 경계를 공식 기준으로 유지·보완한다. |
| `docs/deployment.md` | `docs/deployment.md` | `docs/deployment.md` | OK | 로컬·운영 Supabase, 환경변수, migration, 실행·복구 세부사항을 공식 기준으로 유지·보완한다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_93_stage{N}.md` | OK | 해당 Stage의 소스 변경과 같은 커밋에 포함한다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_93_report.md` | OK | 모든 Stage 완료 후 별도 `task-final-report` 절차에서 작성한다. |

## Stage 1 — 공식 문서로 기술 세부사항 정리

### 산출물

신규:

- `mydocs/working/task_93_stage1.md`

수정:

- `docs/architecture.md` (README에 남길 필요가 없는 데이터·Realtime·구조 세부사항 중 공식 문서에 없는 내용이 확인될 때)
- `docs/deployment.md` (README의 로컬·운영 Supabase·migration·실행 세부사항을 공식 문서에서 찾을 수 있도록 최소 보완)

### 변경 내용

- README의 각 섹션, 명령, 환경변수, 포트, 데이터·Realtime 설명을 표로 매핑해 `README 유지`, `공식 문서 이동`, `README 링크만 유지`로 분류한다.
- `docs/architecture.md`에 이미 존재하는 데이터 저장, JSONB aggregate, Realtime 일관성, 디렉터리 책임과 의존 방향을 README의 아키텍처 진실 원천으로 확인한다. 누락된 내용만 기존 구조에 맞춰 최소 보완한다.
- `docs/deployment.md`에 README에서 제거될 로컬 Supabase 준비·검증·종료, `local:final`, 운영 환경변수·migration·배포 순서 중 현재 공식 문서에서 찾기 어려운 내용을 기존 섹션 체계 안에서 보완한다.
- 공식 문서에 기술 세부사항을 추가할 때 기존 실행 명령과 secret 보호 정책을 그대로 유지하고, 비밀값·JWT·비밀번호를 기록하지 않는다.

### 검증

```powershell
rg -n '^#{1,3} |pnpm |SUPABASE|Realtime|JSONB|포트|migration' README.md docs/architecture.md docs/deployment.md package.json
git diff --check
```

- README의 모든 기술 세부사항이 유지·이동·링크 중 하나로 매핑되어야 한다.
- `package.json`의 `dev`, `build`, `start`, `local:final`, `env:local`, `supabase:*` 계약과 공식 문서 설명이 일치해야 한다.
- 아키텍처·배포 문서의 기존 내용과 새 보완 내용이 서로 모순되지 않아야 한다.

### 커밋

```text
Task #93 Stage 1: 기술 세부사항의 공식 문서 위치 정리
```

## Stage 2 — 사용자 중심 README 재구성

### 산출물

신규:

- `mydocs/working/task_93_stage2.md`

수정:

- `README.md`

### 변경 내용

- README 첫 부분에 TTScore의 목적, 경기방 생성·공유·참가·점수 입력·현황 확인의 사용자 흐름을 배치한다.
- `간단한 실행 방법`을 다음 세 경로로 구성한다.
  1. 개발 실행: 현재 `pnpm dev`와 로컬 Supabase 전제조건을 가장 짧은 형태로 안내하고 상세 설정은 `docs/deployment.md`로 연결한다.
  2. 로컬 최종 확인: `pnpm local:final -- {task번호}`의 사용 목적과 필요한 최소 주의사항을 안내한다.
  3. 실제 Supabase 운영 실행: 운영 환경변수 설정 후 `pnpm build`, `pnpm start` 또는 배포 플랫폼 실행의 진입점을 안내하고 운영 절차는 `docs/deployment.md`로 연결한다.
- 실행 안내 뒤에 기술 스택을 배치한다.
- 상세 아키텍처·배포·Supabase 운영·검증 내용은 반복하지 않고 `docs/architecture.md`, `docs/deployment.md`의 링크와 짧은 설명으로 대체한다.
- 기존 사용자 흐름에서 의미 있는 내용을 삭제하지 않고 초반으로 이동하거나 간결하게 다시 표현한다.

### 검증

```powershell
rg -n '^#{1,3} |pnpm (dev|build|start|local:final)|Supabase|Stack|사용 흐름|architecture|deployment' README.md
git diff --check
```

- 문서 순서가 사용자 설명 → 세 가지 실행 방법 → 기술 스택 → 상세 문서 링크인지 확인한다.
- 세 실행 경로의 명령과 전제조건이 Stage 1에서 정리한 공식 문서와 일치해야 한다.
- README에 남은 설명만으로도 처음 실행을 선택할 수 있고, 세부 운영 절차는 링크로 이어져야 한다.

### 커밋

```text
Task #93 Stage 2: 사용자 중심 README와 간단한 실행 안내 구성
```

## Stage 3 — 문서 일관성·회귀 검증

### 산출물

신규:

- `mydocs/working/task_93_stage3.md`

수정:

- `README.md` (검증에서 확인된 링크·중복·표현 보정)
- `docs/architecture.md` (검증에서 확인된 공식 설명 보정이 필요한 경우)
- `docs/deployment.md` (검증에서 확인된 공식 설명 보정이 필요한 경우)

### 변경 내용

- README와 두 공식 문서에서 같은 명령·환경변수·포트·Supabase 정책이 다르게 설명되는지 검색하고 하나의 진실 원천으로 정리한다.
- README의 상대 링크 대상이 실제 파일과 일치하는지 확인하고, 링크가 깨졌거나 문서 책임이 모호하면 최소 수정한다.
- 문서에서 제거된 기술 세부사항이 공식 문서에 있거나 명시적인 링크로 연결되는지 다시 확인한다.
- 코드·실행 계약 변경이 없는지 diff를 검토하고 저장소 회귀 검증을 수행한다.

### 검증

```powershell
rg -n 'pnpm (dev|build|start|local:final|env:local|supabase:)|SUPABASE_|Realtime|JSONB|migration|포트' README.md docs/architecture.md docs/deployment.md
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

- 로컬 Markdown 링크 대상 존재 여부를 수동 확인한다.
- `pnpm lint`, `pnpm test`, `pnpm build`가 통과해야 한다.
- 실제 Next.js 서버 기동이 필요할 경우 Issue #93의 포트 `10000 + 93 = 10093`을 사용해 `pnpm dev -p 10093` 또는 `pnpm start -p 10093`을 실행하고 종료 결과를 기록한다. 문서만 검증할 수 있으면 서버 기동은 생략하고 그 사실을 보고서에 남긴다.
- 검증 후 working tree에는 의도한 단계 커밋 외 미커밋 변경이 없어야 한다.

### 커밋

```text
Task #93 Stage 3: README 문서 일관성과 회귀 검증 완료
```

## 검증

- 각 Stage의 검증 명령을 단계 보고서 작성 전에 실행하고, 실패한 검증은 완료로 기록하지 않는다.
- 단계 보고서는 해당 Stage 소스 변경과 같은 커밋에 포함한다.
- README에서 사라지는 기술 세부사항은 Stage 1 매핑과 Stage 3 대조로 무손실 여부를 확인한다.
- 비밀값, JWT, 비밀번호와 실제 운영 자격 증명은 문서·로그·보고서에 기록하지 않는다.
- 승인된 예상 변경 파일 밖의 수정이나 새 공식 문서 위치가 필요하면 구현을 멈추고 계획 변경 승인을 요청한다.

## 커밋

- 구현계획서: `Task #93: 구현계획서 작성`
- Stage 1: 공식 기술 문서 보완과 `mydocs/working/task_93_stage1.md`
- Stage 2: README 재구성과 `mydocs/working/task_93_stage2.md`
- Stage 3: 문서 보정·회귀 검증과 `mydocs/working/task_93_stage3.md`
- 각 Stage 커밋은 `Task #93 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 문서 책임 매핑, 공식 문서 보완과 Stage 1 보고서가 확정된 뒤 진행한다.
- Stage 3은 Stage 2의 README 재구성과 Stage 2 검증·보고서가 확정된 뒤 진행한다.
- Stage 3 보고서 확정 후에만 `task-final-report`로 최종 결과보고서와 PR 준비를 진행한다.

## 위험과 대응

- **기술 세부사항 유실**: Stage 1에서 문단·명령별 유지·이동·링크 매핑을 만들고 Stage 3에서 README와 공식 문서를 다시 대조한다.
- **간단한 실행법의 전제조건 누락**: 각 실행 경로의 최소 환경조건은 README에 남기고, 상세 초기화·migration·운영 정책은 `docs/deployment.md`에 연결한다.
- **문서 진실 원천 불일치**: 명령과 환경변수를 `package.json`, 관련 스크립트, 공식 문서와 함께 검색한다.
- **불필요한 제품 문서 확대**: 기존 `docs/` 섹션 구조를 유지하고 README에서 이동되는 내용에 필요한 최소 보완만 한다.
- **회귀 검증 비용**: 문서 task라도 lint·test·build를 Stage 3에서 실행하고, 서버 기동은 필요 여부를 판단해 포트 `10093` 규칙을 지킨다.

## 승인 요청 사항

- 수행계획서에서 승인한 3개 Stage의 산출물·검증 명령·커밋 순서
- 기술 세부사항은 기존 `docs/architecture.md`와 `docs/deployment.md`를 보완해 이동하고, README에는 요약과 링크만 남기는 방식
- Stage 2에서 사용자 설명 → 세 실행 경로 → 기술 스택 → 상세 문서 링크 순서로 README를 재구성하는 방식
- Stage 3에서 lint·test·build·diff·링크 검증을 수행하고, 실제 서버가 필요할 때만 포트 `10093`을 사용하는 방식

작업지시자가 승인한 범위에 따라 Stage 1부터 순서대로 수행한다.
