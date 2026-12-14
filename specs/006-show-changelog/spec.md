# Feature Specification: 사이트 변경 이력

2026-12-14 · docs/add-changelog · 승인됨

## User Scenarios & Testing
### User Story 1 - 변경 이력 열기 (Priority: P1)
경기 참가자가 홈이나 경기방 하단에서 변경 이력을 누르면 사이트 안에서 최신 버전부터 읽는다. 주소로 직접 방문해도 같은 내용이 보인다.

### User Story 2 - 한 번만 작성하기 (Priority: P1)
관리자가 원본 맨 위에 새 릴리스를 기록하고 배포하면 다른 곳에 입력하지 않아도 새 항목이 먼저 보인다.

### Edge Cases
좁은 화면에서 긴 문장과 연락처가 잘리지 않아야 한다. 이전 형식의 버전 번호도 그대로 표시한다.

## Requirements
### Functional Requirements
- FR-001: 공통 하단의 버전과 이메일 사이에 변경 이력 링크를 추가하고 기존 표시와 연락 기능을 유지한다.
- FR-002: /changelog에서 모든 릴리스의 제목과 변경 목록을 원본 순서대로 제공한다.
- FR-003: 직접 작성한 변경 이력 한 곳만 관리한다. 알림, 배지, 자동 작성은 제외한다.

### Key Entities
릴리스는 버전 번호와 변경 사항 목록으로 구성된다.

## Success Criteria
### Measurable Outcomes
- SC-001: 하단에서 한 번의 선택으로 열리고 320px 너비에서도 가로 스크롤 없이 읽을 수 있다.
- SC-002: 배포된 문서의 모든 버전과 항목이 누락과 중복 없이 일치한다.

## Assumptions
원본은 최신 릴리스부터 수동으로 정리한다.
