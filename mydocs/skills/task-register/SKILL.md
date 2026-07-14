---
name: task-register
description: |
  하이퍼-워터폴 작업에서 아직 GitHub Issue가 없는 신규 타스크를 등록한다.
  중복 이슈와 기존 label을 조회해 후보를 고르고,
  이슈 생성 전 작업지시자 확인을 받은 뒤 GitHub Issue 번호를 만든다.
  이슈 생성 후 브랜치/오늘할일/수행계획서는 task-start 절차로 넘긴다.
---

# 하이퍼-워터폴 이슈 등록

## 트리거

- 작업지시자가 GitHub Issue 생성을 명시한 경우
- 작업지시자가 본 SKILL을 직접 호출한 경우

## 사전 조건

- 아직 이슈 번호가 없는 작업
- 작업 목적, 배경, 범위가 최소한 초안 수준으로 정리됨
- 현재 사용자 자격 증명으로 `gh` CLI 인증 완료
- 가능하면 `.github/ISSUE_TEMPLATE/task.yml`을 읽을 수 있음

## 절차

1. 중복 이슈 확인
   ```bash
   gh issue list --repo kdm1jkm/ttscore --state all \
     --search "{작업 키워드}" \
     --limit 20 \
     --json number,title,state,labels,url
   ```
   - 실질적으로 같은 열린 이슈가 있으면 새 이슈를 만들지 말고 기존 이슈 사용 여부를 확인한다.
   - 닫힌 이슈가 같은 주제를 다뤘다면 새 이슈 본문 참고 항목에 링크한다.
2. 기존 label 목록 확인
   ```bash
   gh api repos/kdm1jkm/ttscore/labels --paginate \
     --jq '.[] | {name,description,color}'
   ```
   - 조회 결과의 `name`, `description`을 기준으로 판단한다.
   - 새 label은 만들지 않는다.
3. label 후보 선택
   - 조회된 기존 label만 후보로 사용한다.
   - 기본적으로 type label 1개, area label 1~2개, kind/status label 0~1개로 제한한다.
   - 일반 이슈는 2~4개 label을 권장한다.
   - 적합한 label이 없으면 label 없이 생성할 수 있다.
4. 이슈 초안 작성
   - 제목은 작업 단위가 드러나는 한 문장으로 작성한다.
   - 본문은 `.github/ISSUE_TEMPLATE/task.yml`을 우선 기준으로 한다.
   - 필수 섹션: 배경 / 목표 / 범위 - 포함 / 범위 - 제외 / 수용 기준 / 검증 기준
   - 선택 섹션: 참고 / label 후보와 선택 이유
5. 이슈 생성 전 승인 요청
   - 작업지시자에게 제목, 본문, label 초안과 선택 이유를 보여준다.
   - 같은 스레드에서 생성 승인을 받기 전에는 `gh issue create`를 실행하지 않는다.
6. 승인 후 이슈 생성
   ```bash
   gh issue create --repo kdm1jkm/ttscore \
     --title "{제목}" \
     --body "{본문}" \
     --label "{label}"
   ```
   - label이 여러 개면 `--label`을 반복하고, label이 없으면 옵션을 생략한다.
7. 생성 결과 확인
   ```bash
   gh issue view {N} --repo kdm1jkm/ttscore \
     --json number,title,state,labels,url
   ```
8. 생성된 이슈 번호와 URL을 보고하고 `task-start` 진입 승인을 요청한다.

## 검증

- 생성된 이슈가 `OPEN` 상태다.
- label은 초안에서 승인된 기존 label만 붙어 있다.
- 본문이 Issue Form의 필수 입력에 대응하는 섹션을 채운다.
- 결과 보고에 issue number, URL, label과 선택 이유가 포함된다.

## 절대 하지 말 것

- 작업지시자 승인 없이 `gh issue create` 실행
- 새 label 생성
- 이슈 생성 후 승인 없이 `task-start`까지 이어서 실행
- 이 Skill 안에서 브랜치 생성, 오늘할일 갱신, 수행계획서 작성

## 호출 방법

- Codex: `$task-register` 또는 `/skills` 메뉴에서 `task-register` 선택
- Claude Code: `/task-register`
