# Task #41 기술 조사 — 의미를 보존한 JSONB 목표 구조

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)

## 조사 배경

TTScore는 경기방 한 건을 Supabase `rooms.data` JSONB 한 문서로 저장한다. 현재 v1 문서는 참가자와 대진을 UUID로 연결해 한 행을 읽은 뒤에도 참가자 ID 맵과 대진을 조합해야 한다. 처음 조사에서는 이를 제거하기 위해 참가자 이름과 대진 배열 위치를 식별자로 쓰고 상태·순서 필드까지 파생하는 공격적인 구조를 제안했다.

작업지시자 피드백에 따라 그 안을 폐기한다. 참가자 이름은 식별 키로 사용하지 않고 안정 UUID를 유지하며, 대진 ID·라운드·순서·상태와 점수 객체처럼 도메인 의미를 설명하는 필드도 보존한다. 이번 목표는 최소 바이트 구조가 아니라, 의미를 잃지 않는 범위에서 foreign-key식 조합과 무의미한 빈 placeholder를 줄이는 것이다.

## 조사 질문

- 참가자와 대진의 안정 식별자를 유지하면서 대진 표시·핸디 계산의 ID 맵 조합을 줄일 수 있는가?
- 저장 문서에서 독립적인 도메인 의미를 갖는 키와 단순 placeholder를 어떻게 구분할 것인가?
- 대진에 참가자 스냅샷을 넣을 때 원본 참가자와의 일관성을 어떤 생명주기로 보장할 것인가?
- 기존 v1 문서를 의미 손실 없이 최신 형식으로 변환할 수 있는가?

## 조사 대상

| 대상 | 이유 | 위치 |
|---|---|---|
| v1 스키마·무결성 검사 | 현재 저장 키와 의미 확인 | `src/domain/room-document.ts` |
| 방 생성·mutation·CAS | 안정 ID와 동시 수정 대상 확인 | `src/server/room-application-service.ts` |
| 저장 문서 투영 | 참가자 ID 맵 조합 확인 | `src/server/room-snapshot-projector.ts` |
| UI·Server Action·Realtime | ID가 연결하는 내부 계약 범위 확인 | `src/app/**`, `src/domain/room-events.ts`, `src/server/room-mutation-publisher.ts` |
| 대진·순위·핸디 규칙 | 라운드·순서·상태와 참가자 정보의 도메인 의미 확인 | `src/domain/tournament-*.ts`, `src/domain/room-standings.ts`, `src/domain/room-handicap.ts` |
| Supabase 저장 경계 | DB schema 변경 필요 여부 확인 | `src/server/data/supabase.ts`, `supabase/schema.sql` |

## 현재 구조

```text
rooms 행
└─ data JSONB
   ├─ schemaVersion
   ├─ room
   │  ├─ 이름·형식·상태
   │  └─ 점수·핸디 설정
   ├─ members[]
   │  └─ 안정 UUID + 이름 + 부수
   └─ matches[]
      ├─ 안정 UUID + 라운드 + 순서 + 상태
      ├─ 참가자 UUID 2개
      ├─ 확정 sets[] 또는 빈 배열
      └─ draft 또는 null
```

v1의 안정 ID와 명시적 상태는 단순 관계형 잔재로만 볼 수 없다.

- 참가자 ID는 동시 삭제·재추가와 같은 이름의 논리 개체를 구분한다.
- 대진 ID는 Server Action, rate limit, Realtime과 클라이언트 초안을 같은 경기에 연결한다.
- `roundIndex`와 `sequenceIndex`는 대진 생성 결과의 라운드·전체 진행 순서를 명시한다.
- `status`의 `completed`와 `corrected`는 결과 최초 확정과 이후 교정을 구분한다.
- `matchFormat`, `phase`, 점수·핸디 설정은 사용자가 선택한 방 규칙과 lifecycle을 직접 설명한다.
- `SetScore`의 필드 이름과 `draft.updatedAt`은 각각 점수 side와 초안 시각의 의미를 보존한다.

따라서 위 필드는 최신 형식에서도 유지한다.

## 접근 패턴과 생명주기

### 참가자

- 참가자 이름은 중복 금지지만 사용자 입력값이며 안정 식별자로 승격하지 않는다.
- 참가자 추가·삭제·정렬·부수 변경은 대진 생성 전까지만 가능하다.
- UUID는 CAS 재시도에서 사용자가 지정한 참가자를 최신 문서에서도 정확히 찾게 한다.
- 대진 생성 뒤 참가자 목록과 방 설정은 잠기므로, 그 시점의 참가자 ID·이름·부수를 대진에 복제해도 이후 원본과 달라지는 정상 mutation은 없다.

### 대진

- 대진은 참가자 잠금과 함께 한 번 생성되며 이후 배열을 재구성하지 않는다.
- 그럼에도 URL 배열 위치와 내부 대진 정체성은 다른 개념이다. URL은 화면 탐색 순서이고 대진 UUID는 비동기 mutation·Realtime 대상을 안정적으로 연결한다.
- 따라서 대진 UUID를 배열 위치로 대체하지 않는다.
- 라운드와 전체 순서는 현재 화면에서 모두 직접 노출되지 않더라도 대진 생성 결과의 의미 있는 메타데이터이므로 유지한다.

### 점수 상태

- `status`는 예정·진행·최초 확정·교정을 명시하므로 유지한다.
- 대신 상태에 맞지 않는 placeholder는 제거한다.
  - `scheduled`: `sets`, `draft` 없음
  - `in_progress`: `draft`만 존재
  - `completed`, `corrected`: `sets`만 존재
- 상태와 데이터 모양을 함께 strict 검증해 중복 표현을 오류 검출에 사용한다.
- 점수는 tuple이나 side 문자열로 축약하지 않고 `playerAScore`, `playerBScore`, optional `winner` 객체를 유지한다.
- `draft.updatedAt`도 초안 메타데이터의 의미를 보존하기 위해 유지한다.

## 후보 비교

대표 3인·3경기 진행 문서를 compact JSON, UTF-8 기준으로 비교했다.

| 후보 | 바이트 | 키 출현 | 장점 | 단점 | 판단 |
|---|---:|---:|---|---|---|
| 현재 v1 | 1,434 | 60 | 안정 ID와 명시적 의미 보존 | 대진마다 참가자 맵 조합, 빈 `sets`·null `draft` 반복 | 기준 |
| 의미 보존 최소 정리 | 1,388 | 56 | 상태 불일치 placeholder만 제거, 3.2% 축소 | 참가자 조합은 그대로 | 대안 |
| 이름·배열 식별 공격안 | 467 | 28 | 작고 조합이 적음 | 안정 식별·상태·순서·점수 의미를 과도하게 제거 | 폐기 |
| 안정 ID + 참가자 스냅샷 | 1,646 | 74 | 이름을 키로 쓰지 않고 대진 자체에서 표시·핸디 입력 완성 | v1보다 14.8% 크고 키 23.3% 증가 | 선택 |

선택안은 압축안이 아니다. NoSQL의 제한적 비정규화를 사용해 읽기 지역성을 얻되, ID와 semantic field를 유지하는 안이다. 데이터 크기 증가는 의도된 중복의 비용으로 문서와 Stage 4 검증에 명시한다.

## 키별 판단

| v1 경로 | 최신 표현 | 판단 | 근거 |
|---|---|---|---|
| `schemaVersion` | `schemaVersion: 2` | 유지 | 버전 호환과 혼합 구조 거부 |
| `room` 전체 | 동일 구조 | 유지 | 방 설정·lifecycle의 명시적 의미 |
| `room.matchFormat` | 동일 | 유지 | 사용자 선택 형식 의미 |
| `room.phase` | 동일 | 유지 | setup·league·completed lifecycle 의미 |
| `room.scoringRule` | 동일 | 유지 | 점수 검증 계약 |
| `room.handicap` | 동일 | 유지 | enabled·formula·max 설정 의미 |
| `room.detailedScoreEnabled` | 동일 | 유지 | 기록 모드 의미 |
| `members` | 동일 | 유지 | 참가자 원본 목록과 순서 |
| `members[].id` | 동일 UUID | 유지 | 이름과 분리된 안정 식별자 |
| `members[].displayName` | 동일 | 유지 | 사용자 표시값이며 키가 아님 |
| `members[].skillLevel` | 동일 | 유지 | 참가자 설정과 핸디 근거 |
| `matches[].id` | 동일 UUID | 유지 | mutation·Realtime·rate limit 안정 대상 |
| `matches[].roundIndex` | 동일 | 유지 | 대진 라운드 의미 |
| `matches[].sequenceIndex` | 동일 | 유지 | 전체 대진 진행 순서 의미 |
| `matches[].playerAMemberId` | `playerA.memberId` | 구조 변경 | 안정 ID를 유지한 참가자 스냅샷으로 이동 |
| `matches[].playerBMemberId` | `playerB.memberId` | 구조 변경 | 안정 ID를 유지한 참가자 스냅샷으로 이동 |
| 신규 `playerA/B.displayName` | 참가자 이름 값 | 의도적 중복 | 프로젝터의 ID→이름 조합 제거, 이름을 키로 사용하지 않음 |
| 신규 `playerA/B.skillLevel` | 대진 생성 시 부수 | 의도적 중복 | 점수 입력의 ID→부수 조합 제거 |
| `matches[].status` | 동일 | 유지 | scheduled·in_progress·completed·corrected 의미 |
| `matches[].sets` | final status에서만 존재 | 조건부 유지 | 빈 placeholder 제거, 확정 점수 의미 유지 |
| `matches[].draft` | in_progress에서만 존재 | 조건부 유지 | null placeholder 제거, 진행 초안 의미 유지 |
| `draft.activeSetIndex` | 동일 | 유지 | 편집 중 세트 위치 |
| `draft.updatedAt` | 동일 | 유지 | 초안 저장 시각 의미 |
| `SetScore` 필드 | 동일 객체 | 유지 | 점수 side와 winner 의미 |

실제로 제거하는 것은 안정 식별자나 도메인 필드가 아니라 다음 두 종류다.

- 평면 foreign-key 전용 키 `playerAMemberId`, `playerBMemberId`: 같은 ID를 포함하는 semantic player snapshot으로 대체
- 상태와 맞지 않는 값 없는 placeholder: 빈 `sets`, `draft: null`

## 목표 JSONB 표본

### 새 방·setup

루트와 방 구조를 유지한다.

```json
{
  "schemaVersion": 2,
  "room": {
    "name": "저녁 리그",
    "matchFormat": "FT2",
    "phase": "setup",
    "scoringRule": {
      "targetPoints": 11,
      "winBy": 2,
      "bestOfSets": 3
    },
    "handicap": {
      "enabled": true,
      "formula": "1+1",
      "maxHandicap": 5
    },
    "detailedScoreEnabled": true
  },
  "members": [],
  "matches": []
}
```

### 진행 중 방

참가자 이름은 `displayName` 값이며 키나 참조값으로 사용하지 않는다. 예정 대진은 `status`만으로 의미가 명확하므로 빈 `sets`와 null `draft`를 저장하지 않는다.

```json
{
  "schemaVersion": 2,
  "room": {
    "name": "저녁 리그",
    "matchFormat": "FT2",
    "phase": "league",
    "scoringRule": {
      "targetPoints": 11,
      "winBy": 2,
      "bestOfSets": 3
    },
    "handicap": {
      "enabled": true,
      "formula": "1+1",
      "maxHandicap": 5
    },
    "detailedScoreEnabled": true
  },
  "members": [
    {
      "id": "018f0000-0000-7000-8000-000000000001",
      "displayName": "민수",
      "skillLevel": 7
    },
    {
      "id": "018f0000-0000-7000-8000-000000000002",
      "displayName": "영희",
      "skillLevel": 9
    }
  ],
  "matches": [
    {
      "id": "018f0000-0000-7000-8000-000000000011",
      "roundIndex": 1,
      "sequenceIndex": 1,
      "playerA": {
        "memberId": "018f0000-0000-7000-8000-000000000001",
        "displayName": "민수",
        "skillLevel": 7
      },
      "playerB": {
        "memberId": "018f0000-0000-7000-8000-000000000002",
        "displayName": "영희",
        "skillLevel": 9
      },
      "status": "in_progress",
      "draft": {
        "activeSetIndex": 1,
        "sets": [
          { "playerAScore": 11, "playerBScore": 7 },
          { "playerAScore": 3, "playerBScore": 4 }
        ],
        "updatedAt": "2026-07-16T10:00:00.000Z"
      }
    },
    {
      "id": "018f0000-0000-7000-8000-000000000012",
      "roundIndex": 1,
      "sequenceIndex": 2,
      "playerA": {
        "memberId": "018f0000-0000-7000-8000-000000000001",
        "displayName": "민수",
        "skillLevel": 7
      },
      "playerB": {
        "memberId": "018f0000-0000-7000-8000-000000000002",
        "displayName": "영희",
        "skillLevel": 9
      },
      "status": "completed",
      "sets": [
        { "playerAScore": 11, "playerBScore": 8 },
        { "playerAScore": 11, "playerBScore": 9 }
      ]
    }
  ]
}
```

`corrected`도 `completed`와 같은 `sets` 모양을 사용하되 status 값은 그대로 유지한다. 승자 전용 모드도 기존 `SetScore` 객체와 `winner` 필드를 유지한다.

## v1 호환 변환

호환 정책은 dual-read/single-write다. 읽기만으로 DB를 수정하지 않고 v1 방의 최초 실제 mutation이 성공할 때 문서 전체를 v2로 저장한다.

| v1 입력 | v2 변환 |
|---|---|
| `schemaVersion: 1` | v1 strict schema 검증 후 `schemaVersion: 2` 생성 |
| `room` | 값과 구조를 그대로 유지 |
| `members` | UUID·이름·부수와 순서를 그대로 유지 |
| `playerAMemberId` | 해당 member를 찾아 `playerA.memberId/displayName/skillLevel` 스냅샷 생성 |
| `playerBMemberId` | 해당 member를 찾아 `playerB.memberId/displayName/skillLevel` 스냅샷 생성 |
| match `id/roundIndex/sequenceIndex/status` | 그대로 유지 |
| `scheduled` | v1의 빈 `sets`, null `draft`를 버리고 둘 다 생략 |
| `in_progress` | `draft`를 그대로 유지하고 빈 `sets` 생략 |
| `completed/corrected` | `sets`를 그대로 유지하고 null `draft` 생략 |
| `SetScore`, `activeSetIndex`, `updatedAt` | 값과 객체 의미를 그대로 유지 |

v2 strict schema는 다음 불일치를 거부한다.

- `playerA/B.memberId`가 `members[].id`에 없거나 이름·부수가 원본과 다른 경우
- A와 B의 `memberId`가 같은 경우
- `scheduled`에 `sets` 또는 `draft`가 있는 경우
- `in_progress`에 `draft`가 없거나 `sets`가 있는 경우
- `completed/corrected`에 확정 `sets`가 없거나 `draft`가 있는 경우
- v1의 평면 참가자 참조 키가 v2에 섞인 경우

## 선택 근거

- 이름과 ID는 다른 개념이다. 표시 이름이 같거나 재사용되더라도 안정 UUID가 논리 참가자를 구분한다.
- 대진 ID·라운드·순서·상태는 각각 비동기 대상, 대진 구조, 진행 순서와 lifecycle의 의미를 가진다.
- 참가자 스냅샷은 ID를 제거하지 않고 대진이 자주 읽는 이름·부수를 함께 둔다. 이것이 문서 지향 비정규화의 적용 범위다.
- 대진 생성 뒤 참가자와 설정이 잠기므로 스냅샷 중복은 정상 mutation에서 불일치하지 않는다.
- 명시적 status와 조건부 `sets`/`draft`를 함께 검증하면 의미를 보존하면서 빈 값만 제거할 수 있다.
- 저장 크기는 v1보다 늘지만 프로젝터와 핸디 계산에서 참가자 ID 맵 조합을 제거한다. 이번 선택은 압축보다 의미와 읽기 지역성을 우선한다.
- Supabase는 JSONB 내부 구조를 해석하지 않으므로 테이블·RLS·CAS RPC 변경이 필요 없다.

## 발견 내용

- 참가자와 대진 UUID는 관계형 잔재가 아니라 현재 동시 수정·Realtime 계약의 안정 식별자다.
- `roundIndex`, `sequenceIndex`, `status`, `matchFormat`, `phase`, `SetScore` 키도 도메인 의미가 있으므로 단순 파생 가능성만으로 제거하면 안 된다.
- 실제로 과도한 정규화인 부분은 대진이 ID만 가지고 있어 표시·핸디를 위해 참가자 원본을 다시 조합하는 경로다.
- 상태별 빈 배열·null placeholder는 의미가 없으며 strict discriminated shape로 제거할 수 있다.

## 결정

- 최신 저장 형식은 위 `schemaVersion: 2` 구조로 확정한다.
- 참가자 UUID와 대진 UUID를 유지하며 이름을 키로 사용하지 않는다.
- `room`, 방 설정, `roundIndex`, `sequenceIndex`, `status`, 점수 객체와 초안 시각을 유지한다.
- 대진의 참가자 참조를 `playerA`·`playerB` 스냅샷으로 바꾸고 각 스냅샷에 `memberId`, `displayName`, `skillLevel`을 저장한다.
- status에 맞지 않는 빈 `sets`와 null `draft`만 제거한다.
- v1은 호환 읽기하고 신규·갱신 저장은 v2만 사용한다.
- Supabase schema와 Realtime·Server Action 식별 계약은 변경하지 않는다.

## 비결정 / 보류

- 향후 참가자 이름 변경을 허용할 경우 기존 대진 스냅샷을 과거 표시값으로 유지할지 일괄 갱신할지는 별도 제품 정책이 필요하다.
- 저장 크기 자체를 줄이는 압축 인코딩, 짧은 키 이름과 tuple 점수는 semantic field 보존 원칙에 따라 이번 task에서 도입하지 않는다.
- 운영 데이터 일괄 migration은 하지 않는다. 최초 mutation 시 v2 전환으로 부족하다는 근거가 생기면 별도 승인 대상으로 올린다.

## 적용 영향

- Stage 2는 v1·v2 strict schema, v1→v2 player snapshot 변환과 status별 match union을 `room-document.ts`에 구현한다.
- Stage 2 테스트는 UUID 보존, 스냅샷-원본 일치, status별 `sets`/`draft` 모양과 winner score 객체를 고정한다.
- Stage 3은 대진 생성 시 player snapshot을 만들고 프로젝터·핸디·순위 입력이 이를 직접 사용하도록 바꾼다.
- 참가자·대진 UUID 기반 Server Action, rate limit, Realtime과 UI 계약은 유지한다.
- Stage 4는 크기 증가와 ID 맵 조합 감소를 모두 실제 Supabase 표본으로 기록한다.

## 남은 리스크

- **스냅샷 중복**: 대진 생성 뒤 참가자 수정 잠금이 완화되면 원본과 player snapshot의 갱신 정책이 필요하다.
- **문서 크기 증가**: 대표 표본에서 14.8% 증가했다. 참가자가 많을수록 이름·부수 중복이 늘 수 있으므로 Stage 4에서 실제 규모를 재측정한다.
- **구버전 롤백**: v2가 저장된 방은 v1 전용 애플리케이션이 읽지 못한다. 롤백에는 v2 read 지원 버전이 필요하다.
- **strict 변환 실패**: 기존 v1에 앱이 만들 수 없는 상태·점수 모순이 있으면 추정 복구하지 않고 오류로 처리한다.

## 참고 링크

- [수행계획서](../plans/task_41.md)
- [구현계획서](../plans/task_41_impl.md)
- [공식 아키텍처 문서](../../docs/architecture.md)
- [이전 NoSQL화 이슈 #25](https://github.com/kdm1jkm/ttscore/issues/25)
