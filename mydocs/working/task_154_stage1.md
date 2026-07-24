# Task #154 Stage 1 보고서 — 배포 smoke 기준 확정

GitHub Issue: [#154](https://github.com/kdm1jkm/ttscore/issues/154)
구현계획서: [`task_154_impl.md`](../plans/task_154_impl.md)
Stage: 1

## 단계 목적

배포 환경 `/create` smoke를 실행하기 전에 Issue #154, 승인된 수행·구현계획, Task #148/Task #120 잔여 위험을 대조하고 smoke 대상 URL, 배포 상태, 민감값 비노출 기준, pending/error/success 판정 기준을 고정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_154_stage1.md` | 배포 smoke 대상과 상태별 판정 기준, 민감값 비노출 기준, Stage 2 인계 조건 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 없음. 승인된 수행계획서와 구현계획서의 범위를 축소하지 않고 Stage 1 기준만 별도 보고서로 정리했다. 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성·수정하지 않았다.

## 확정 기준

### 배포 대상

| 항목 | 값 | 근거 |
|---|---|---|
| 앱 smoke URL | `https://ttscore.kro.kr` | 기존 운영 보고서의 운영 URL 기록과 `https://ttscore.kro.kr/create` HTML 응답 확인 |
| `/create` 접근 | OK | `read https://ttscore.kro.kr/create`가 title `경기방 설정 | TTScore`와 `/create` 본문을 반환 |
| GitHub production deployment 최신 상태 | OK — success | deployment `5574277698`, sha `b6ac1f545f27380f36fd159b3baeb4bd613de8fb`, run `30016333287` status `success` |
| 작업 브랜치 기준 | OK | `local/task154`는 Task #154 계획 문서 커밋만 포함하며 배포 smoke는 운영 URL 기준으로 수행 |

GitHub deployment status의 `environment_url`은 빈 값이었다. 따라서 GitHub deployment API는 migration workflow success 기준으로만 사용하고, 실제 앱 smoke URL은 기존 운영 보고서와 직접 `/create` 응답으로 확정했다.

### 상태별 판정 기준

| 상태 | OK 기준 | MISS 기준 |
|---|---|---|
| pending | `/create` 제출 직후 버튼 또는 live UI가 `경기 만드는 중`을 노출한다. | 제출 request는 시작됐지만 해당 상태를 관찰하지 못하거나 UI가 비활성/대기 상태를 노출하지 않는다. |
| error | production 훼손 없는 실패 주입 또는 승인된 실패 배포 환경에서 `경기방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.` 같은 사용자 오류 상태를 관찰한다. | production 훼손 없이 실제 Supabase-backed 실패 상태를 만들 수 없거나, 실패가 브라우저/네트워크 abort로만 끝나 app UI 오류 상태를 검증하지 못한다. |
| success | 생성 후 `/r/[roomCode]`로 redirect되고 기본 읽기 화면이 load된다. room code는 원문 대신 형식 유효성만 기록한다. | redirect가 없거나 `/r/[roomCode]`가 load되지 않거나 생성 성공과 읽기 진입 실패 원인을 분리하지 못한다. |
| 브라우저 회귀 | 기본/확대/reduced motion 조건에서 `/create`와 생성 후 읽기 화면 핵심 UI가 보이고 조작 가능하다. | 핵심 UI 접근 불가, 레이아웃 파손, 설정 조건에서 제출 또는 읽기 화면 load가 막힌다. |

### 민감값 비노출 기준

보고서와 커밋에 다음 원문을 남기지 않는다.

- 운영 secret, 사용자 JWT, Supabase project ref, API key
- access code, room UUID
- 전체 URL query, full redirect URL, response body 원문
- 생성된 방의 전체 식별자

허용 기록은 상태, HTTP class, 화면 문구, room code 형식 판정, 축약 식별자뿐이다.

## 검증 결과

실행 명령:

```bash
gh issue view 154 --json number,title,state,body
gh api repos/:owner/:repo/deployments --paginate --jq '.[] | select(.environment == "production" or .environment == "Production") | [.id,.environment,.ref,.sha,.created_at,.statuses_url] | @tsv'
gh api repos/:owner/:repo/deployments/5574277698/statuses --jq '.[0] | {state,environment_url,log_url,target_url,created_at,description}'
read https://ttscore.kro.kr/create
git diff --check
```

결과:

- OK: Issue #154는 OPEN이고 목표·범위·수용 기준이 `/create` pending/error/success, room 진입, 브라우저 접근성 회귀 smoke임을 확인했다.
- OK: 최신 GitHub production deployment `5574277698`은 `success`이고 sha는 `b6ac1f545f27380f36fd159b3baeb4bd613de8fb`다.
- OK: `https://ttscore.kro.kr/create`는 HTML 응답으로 title `경기방 설정 | TTScore`, heading `경기방을 설정하세요`, 제출 버튼 `경기 시작`을 반환했다.
- OK: `git diff --check`는 출력 없이 통과했다.
- PARTIAL: GitHub deployment status의 `environment_url`은 빈 값이라 앱 URL은 deployment API가 아니라 기존 운영 보고서와 직접 응답으로 확정했다.

## 잔여 위험

- production을 훼손하지 않는 실제 Supabase-backed error 상태 주입 수단은 Stage 1에서 확정하지 못했다. Stage 2에서 브라우저/네트워크 수준 비파괴 주입이 app UI 오류 상태를 만들 수 있는지 확인하고, 불가능하면 MISS와 사유로 기록한다.
- GitHub production deployment는 migration workflow status이며 앱 hosting URL과 직접 연결된 `environment_url`을 제공하지 않는다.

## 다음 단계 영향

- Stage 2는 `https://ttscore.kro.kr/create`에서 진행한다.
- 생성 성공 시 `/r/[roomCode]` 원문은 보고서에 남기지 않고 형식 유효성과 load 여부만 기록한다.
- error 상태는 production 훼손 없는 방식만 시도하며, 실제 app UI 오류 상태 미관찰 시 MISS로 분리한다.

## 승인 요청

- 작업지시자가 `최종보고서 작성까지 승인`을 명시했으므로 Stage 1 산출물 커밋 후 Stage 2로 계속 진행한다.
