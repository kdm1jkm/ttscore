# Task #41 기술 조사 — JSONB 문서 지향 목표 구조

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)

## 조사 배경

TTScore는 한 경기방을 Supabase `rooms` 테이블의 JSONB 한 행으로 저장한다. 그러나 현재 v1 JSONB는 관계형 테이블 시절의 행 식별자, 외래 키식 참가자 참조, 명시적 순서와 상태 필드를 문서 안에 그대로 유지한다. 한 행을 읽고도 참가자 ID 맵을 만든 뒤 대진과 다시 조합해야 하며, 대진·참가자 UUID가 문서 크기의 큰 부분을 차지한다.

이 조사는 사용자에게 보이는 경기방 기능과 revision CAS를 유지하면서, 실제 생명주기와 접근 패턴에 맞는 자기완결적 문서 구조를 확정하기 위해 수행했다.

## 조사 질문

- 각 v1 키는 어떤 생성·읽기·갱신 경로에서 사용되는가?
- 참가자 UUID와 대진 UUID가 JSONB의 독립적인 데이터 의미인가, 기존 내부 계약의 식별 수단인가?
- 배열 위치, 참가자 이름과 제한된 중복으로 ID 맵 조합을 제거할 수 있는가?
- 대진 진행·확정·교정 상태와 순서는 저장하지 않고 문서 모양과 배열 순서에서 파생할 수 있는가?
- 기존 v1 문서를 읽으면서 신규·갱신 저장만 최신 형식으로 전환할 수 있는가?

## 조사 대상

| 대상 | 이유 | 위치 |
|---|---|---|
| v1 스키마·무결성 검사 | 현재 저장 키와 허용 상태 확인 | `src/domain/room-document.ts` |
| 방 생성·mutation·CAS | 키 생성과 동시 수정 재시도 의미 확인 | `src/server/room-application-service.ts` |
| 저장 문서 → 화면 모델 투영 | ID 맵 조합과 파생 필드 확인 | `src/server/room-snapshot-projector.ts` |
| 화면·Realtime·Server Action 계약 | 참가자·대진 ID의 실제 소비 경로 확인 | `src/app/**`, `src/domain/room-events.ts`, `src/server/room-mutation-publisher.ts` |
| 대진 생성·순위·핸디 규칙 | 배열 순서, 참가자 참조와 계산 입력 확인 | `src/domain/tournament-*.ts`, `src/domain/room-standings.ts`, `src/domain/room-handicap.ts` |
| 저장·도메인 회귀 테스트 | 기존 동작 계약과 교정 상태의 외부 의미 확인 | `tests/room-application-service.test.ts`, `tests/room-*.test.ts` |
| Supabase 저장 경계 | DB 스키마 변경 필요 여부 확인 | `src/server/data/supabase.ts`, `supabase/schema.sql` |

## 현재 구조

현재 문서는 다음 네 층으로 구성된다.

```text
rooms 행
└─ data JSONB
   ├─ schemaVersion
   ├─ room
   │  ├─ 설정
   │  └─ phase
   ├─ members[]
   │  └─ UUID + 표시값
   └─ matches[]
      ├─ UUID + 순서 + 상태
      ├─ 참가자 UUID 2개
      ├─ 확정 sets[]
      └─ nullable draft
```

`room-snapshot-projector.ts`는 `members[].id`로 이름 맵을 만든 뒤 각 대진의 `playerAMemberId`, `playerBMemberId`를 다시 조회한다. 핸디 계산도 참가자 ID → 부수 맵과 대진 참가자 ID를 조합한다. 순위 계산은 같은 ID를 참가자·대진·순위 결과 전체에 전달한다.

대표 3인·3경기 진행 문서를 compact JSON으로 직렬화한 측정값은 다음과 같다. 바이트 수는 UTF-8, 키 수는 중첩 객체에서 발생한 속성 이름의 총 출현 횟수다.

| 구조 | UTF-8 바이트 | 키 출현 횟수 | 비고 |
|---|---:|---:|---|
| 현재 v1 | 1,434 | 60 | 참가자 UUID 3개, 대진 UUID 3개, 참가자 참조 UUID 6개 포함 |
| 배열 인덱스 참조안 | 374 | 25 | 가장 작지만 표시·핸디에 참가자 배열 조합 필요 |
| 참가자 이름 참조안 | 416 | 25 | 표시는 지역적이나 핸디에 참가자 부수 조합 필요 |
| 선택한 자기완결 대진안 | 467 | 28 | 이름과 경기별 핸디를 대진에 함께 저장 |

선택안은 v1보다 967바이트(67.4%)와 키 32회(53.3%)가 줄었다. 이 수치는 대표 표본의 상대 비교이며 실제 감소율은 참가자 수, 이름 길이와 경기 진행 상태에 따라 달라진다.

## 접근 패턴과 생명주기

### 방과 참가자

- 방 전체는 항상 `rooms` 한 행으로 읽고 문서 전체를 revision CAS로 교체한다. 참가자나 대진을 독립 조회·저장하는 경로는 없다.
- 참가자 이름은 방 안에서 중복 금지이며 이름 변경 기능이 없다.
- 참가자 추가·삭제·이동·부수 변경·셔플은 대진 생성 전 `setup`에서만 가능하다.
- 대진이 하나라도 생기면 참가자 목록과 경기 설정은 잠긴다.
- 현재 CAS 재시도는 참가자 UUID로 사용자의 대상을 다시 찾지만, 사용자에게 보이는 유일한 정체성은 중복 금지된 이름이다. 같은 이름을 삭제 후 다시 추가한 경우도 화면에서 구분할 별도 정체성이 없으므로 최신 문서의 같은 이름을 같은 논리 참가자로 취급할 수 있다.

### 대진

- 대진은 참가자 잠금과 동시에 한 번 생성된다.
- 생성 후 `matches` 배열의 길이와 순서를 바꾸거나 대진을 삭제·재생성하는 mutation은 없다.
- 대진 URL `/r/{roomCode}/m/{matchIndex}`는 이미 1부터 시작하는 배열 위치를 사용한다.
- 현재 대진 UUID는 Server Action, rate limit, Realtime 초안과 클라이언트 임시 맵에서 대상을 전달하기 위해 사용될 뿐, 저장소에서 독립 조회되지 않는다.
- 따라서 1부터 시작하는 `matchIndex`는 생성 후 안정적이며 UUID를 대신해 CAS 재시도·Realtime·rate limit 대상을 표현할 수 있다.

### 순서와 상태

- `sequenceIndex`는 생성 시 최종 `matches` 배열 위치와 같다. 상태순 정렬 뒤 원래 순서를 복구할 때도 배열 인덱스를 화면 모델에 투영하면 된다.
- `roundIndex`는 대진 생성 최적화의 tie-break에 쓰인 뒤 저장 문서에서 다시 소비되지 않는다.
- `scheduled`는 `draft`와 `result`가 모두 없는 모양, `in_progress`는 `draft`가 있는 모양, `completed`는 `result`가 있는 모양으로 표현할 수 있다.
- `corrected`는 확정 결과를 다시 저장했음을 나타내지만 UI 정렬·표시·순위에서 `completed`와 동일하게 취급된다. 사용자 기능에 별도 교정 이력은 노출되지 않으므로 최신 결과만 저장한다.
- 방 `setup`과 `league`는 `matches` 존재 여부로 구분할 수 있다. 명시적으로 종료된 상태만 별도 `closed: true`가 필요하다.

### 점수와 시간

- 상세 점수 모드의 `playerAScore`, `playerBScore`는 각 세트마다 반복되므로 `[A점수, B점수]` tuple로 저장할 수 있다.
- 승자만 기록하는 모드는 0점 두 개와 `winner` 키 대신 세트별 `"A"` 또는 `"B"` 값으로 저장할 수 있다.
- 진행 초안의 `activeSetIndex`는 사용자가 선택한 편집 위치라서 점수만으로 항상 파생할 수 없으므로 유지한다.
- `draft.updatedAt`은 현재 클라이언트와 서버에서 최신성 비교에 사용되지 않는다. Realtime·CAS 최신성은 행 `revision`이 결정하고 행 자체에는 `updated_at`도 있으므로 JSONB에서는 제거할 수 있다.

## 후보 비교

| 후보 | 저장 표현 | 장점 | 단점 | 판단 |
|---|---|---|---|---|
| UUID 참조 유지 | 참가자·대진 UUID와 외래 키식 참조 | 삭제 후 같은 이름 재생성도 별도 개체로 구분 | 가장 크고 ID 맵 조합이 계속 필요 | 제외 |
| 참가자 배열 인덱스 | `players: [0, 1]` | 표본 374바이트로 가장 작음 | 표시 이름·부수·순위에 참가자 배열 조합 필요, 문서 일부만 보면 의미 불완전 | 제외 |
| 참가자 이름 참조 | `players: ["민수", "영희"]` | 표시가 자기완결적이고 자연 키가 사용자 의미와 일치 | 핸디 시작 점수 계산에 참가자 부수 맵 필요 | 보완 후 채택 |
| 참가자 이름 + 경기별 핸디 | 이름 tuple과 `handicap: [A, B]` | 표시·점수 입력·핸디가 대진 하위 문서에서 완성 | 참가자 이름과 계산된 핸디가 중복됨 | 선택 |
| 참가자 객체 전체 중복 | 각 대진에 이름·부수 객체 2개 저장 | 대진만으로 원본 부수까지 모두 확인 가능 | 계산에 필요 없는 원본 부수까지 반복되어 선택안보다 큼 | 제외 |

선택안은 대진에 참가자 이름과 계산이 끝난 시작 핸디만 넣는다. 참가자 부수는 참가자 목록 표시와 대진 생성 전 설정을 위해 `members`에 유지하지만, 경기 시작 뒤 점수 계산은 대진의 확정 핸디를 직접 사용한다.

## 키별 판단

| v1 경로 | 현재 역할 | 최신 표현 | 분류 | 판단 근거 |
|---|---|---|---|---|
| `schemaVersion` | v1 판별 | `version: 2` | 필수 | 호환 파서 분기와 혼합 구조 거부에 필요 |
| `room` | 방 필드 묶음 | 루트로 평탄화 | 제거 | 행과 문서 자체가 이미 방 aggregate |
| `room.name` | 방 표시 이름 | `name` | 필수 | 사용자 표시값 |
| `room.matchFormat` | FT1~FT4 | 제거 | 파생 | `bestOfSets` 1·3·5·7과 일대일 대응하며 결과 검증은 scoring rule을 사용 |
| `room.phase` | setup/league/completed | optional `closed: true` | 파생·축소 | setup/league는 `matches` 존재로 파생, 종료만 명시 필요 |
| `room.scoringRule.targetPoints` | 세트 목표 점수 | `scoring.targetPoints` | 필수 | 사용자 설정·점수 검증 |
| `room.scoringRule.winBy` | 듀스 차이 | `scoring.winBy` | 필수 | 사용자 설정·점수 검증 |
| `room.scoringRule.bestOfSets` | 최대 세트 수 | `scoring.bestOfSets` | 필수 | 경기 종료·FT 형식 파생 |
| `room.detailedScoreEnabled` | 점수 기록 방식 | `scoring.mode` | 필수·병합 | `points` 또는 `winner`로 세트 인코딩과 함께 사용 |
| `room.handicap.enabled` | 핸디 사용 여부 | `handicap.mode` | 필수·병합 | `none`, `1+1`, `2+1` 중 하나로 formula와 통합 |
| `room.handicap.formula` | 핸디 공식 | `handicap.mode` | 필수·병합 | enabled와 중복 상태 제거 |
| `room.handicap.maxHandicap` | 최대 핸디 | `handicap.max` | 필수 | 비활성화 뒤 재설정에도 기존 값을 유지 |
| `members` | 참가자 순서·설정 | `members` | 필수 | setup 편집과 순위 기본 순서 |
| `members[].id` | mutation·대진 참조 | 제거 | 제거 | 중복 금지·변경 불가 이름을 자연 키로 사용 |
| `members[].displayName` | 사용자 이름 | `members[].name` | 필수 | 자연 키이자 표시값 |
| `members[].skillLevel` | 부수 | `members[].skill` | 필수 | 대진 생성 전 설정·목록 표시·핸디 산출 |
| `matches` | 대진 순서 | optional `matches` | 필수·기본값 생략 | setup에서는 생략하고 생성 뒤 배열 순서가 경기 순서 |
| `matches[].id` | 경기 mutation·Realtime 대상 | 배열의 1-based `matchIndex` | 제거 | 생성 뒤 배열 불변, URL도 동일 인덱스 사용 |
| `matches[].roundIndex` | 생성 라운드 | 제거 | 제거 | 생성 최적화 이후 소비 없음 |
| `matches[].sequenceIndex` | 전체 경기 순서 | 배열 위치 | 파생 | 저장 배열 순서와 동일 |
| `matches[].playerAMemberId` | A 참가자 참조 | `players[0]` 이름 | 중복 | 대진 표시와 순위 입력이 하위 문서에서 완성 |
| `matches[].playerBMemberId` | B 참가자 참조 | `players[1]` 이름 | 중복 | 대진 표시와 순위 입력이 하위 문서에서 완성 |
| 신규 `matches[].handicap` | 없음 | `[A시작점수, B시작점수]` | 중복 | 설정·부수 잠금 뒤 한 번 산출, 점수 입력 시 ID 맵 조합 제거 |
| `matches[].status` | 예정·진행·완료·교정 | `draft`/`result` 존재로 파생 | 제거 | 상태와 점수 모양의 중복 제거, 교정은 최신 결과로 통합 |
| `matches[].sets` | 확정 결과 또는 빈 배열 | optional `result` | 필수·기본값 생략 | 확정일 때만 저장 |
| `matches[].draft` | 진행 초안 또는 null | optional `draft` | 필수·기본값 생략 | 진행 중일 때만 저장 |
| `draft.activeSetIndex` | 편집 중 세트 위치 | `draft.activeSet` | 필수 | 점수만으로 항상 파생 불가 |
| `draft.updatedAt` | 초안 저장 시각 | 제거 | 제거 | 최신성은 revision, 행 시간은 `rooms.updated_at` 사용 |
| `set.playerAScore` | A 점수 | points 모드 tuple `[0]` | 필수·인코딩 | 반복 키 제거 |
| `set.playerBScore` | B 점수 | points 모드 tuple `[1]` | 필수·인코딩 | 반복 키 제거 |
| `set.winner` | 승자 전용 모드 | winner 모드 `"A"`/`"B"` | 필수·인코딩 | 0점 두 개와 winner 키를 한 값으로 통합 |

## 목표 JSONB 표본

### 새 방·setup

빈 대진 배열과 `closed: false`는 저장하지 않는다.

```json
{
  "version": 2,
  "name": "저녁 리그",
  "scoring": {
    "targetPoints": 11,
    "winBy": 2,
    "bestOfSets": 3,
    "mode": "points"
  },
  "handicap": {
    "mode": "1+1",
    "max": 5
  },
  "members": []
}
```

### 진행 중 방

대진 순서는 배열 위치이며 아래 첫 경기는 `matchIndex = 1`이다. `handicap`은 시작 점수가 둘 다 0이면 생략할 수 있다. 예정 경기는 `draft`와 `result`가 모두 없다.

```json
{
  "version": 2,
  "name": "저녁 리그",
  "scoring": {
    "targetPoints": 11,
    "winBy": 2,
    "bestOfSets": 3,
    "mode": "points"
  },
  "handicap": {
    "mode": "1+1",
    "max": 5
  },
  "members": [
    { "name": "민수", "skill": 7 },
    { "name": "영희", "skill": 9 },
    { "name": "준호", "skill": 5 }
  ],
  "matches": [
    {
      "players": ["민수", "영희"],
      "handicap": [0, 2],
      "draft": {
        "activeSet": 1,
        "sets": [[11, 7], [3, 4]]
      }
    },
    {
      "players": ["민수", "준호"],
      "handicap": [2, 0],
      "result": [[11, 8], [11, 9]]
    },
    {
      "players": ["영희", "준호"],
      "handicap": [4, 0]
    }
  ]
}
```

### 승자 전용 점수와 종료

`scoring.mode`가 `winner`이면 세트는 점수 객체가 아니라 승자 side 배열이다. 종료는 기존 문서에 `closed: true`만 추가한다. 확정 결과를 교정하면 `result`를 교체하며 별도 교정 상태나 이력을 저장하지 않는다.

```json
{
  "version": 2,
  "name": "승자 기록 리그",
  "scoring": {
    "targetPoints": 11,
    "winBy": 2,
    "bestOfSets": 5,
    "mode": "winner"
  },
  "handicap": {
    "mode": "none",
    "max": 5
  },
  "members": [
    { "name": "민수", "skill": 10 },
    { "name": "영희", "skill": 10 }
  ],
  "matches": [
    {
      "players": ["민수", "영희"],
      "result": ["A", "B", "A", "A"]
    }
  ],
  "closed": true
}
```

## v1 호환 변환

호환 정책은 dual-read/single-write다. 읽기만으로 DB를 수정하지 않고, v1 방에서 최초 실제 mutation이 성공할 때 문서 전체를 v2로 저장한다.

| v1 입력 | v2 변환 |
|---|---|
| `schemaVersion: 1` | v1 strict schema로 먼저 검증한 뒤 `version: 2` 내부 문서 생성 |
| `room.name` | 루트 `name` |
| `room.scoringRule` | `scoring`의 세 숫자 |
| `room.matchFormat` | `bestOfSets`와 일치하는지 검증 후 저장하지 않음 |
| `room.detailedScoreEnabled` | `scoring.mode = points/winner` |
| `room.handicap.enabled/formula/maxHandicap` | `handicap.mode/max` |
| `room.phase = completed` | `closed: true` |
| `room.phase = setup/league` | `closed` 생략, `matches` 존재로 상태 파생 |
| `members[].id` | 이름 변환 맵에서만 사용하고 v2에는 저장하지 않음 |
| `members[].displayName/skillLevel` | `members[].name/skill` |
| 대진 참가자 UUID | v1 참가자 맵으로 이름 tuple 생성 |
| 대진 참가자 부수 + 방 핸디 설정 | 대진 생성 시점과 같은 규칙으로 `[A, B]` 시작 점수 산출, 둘 다 0이면 생략 |
| `matches` 순서 | 배열 순서를 그대로 v2 `matchIndex` 의미로 사용 |
| `roundIndex/sequenceIndex/id` | v1 검증·변환에만 사용하고 폐기 |
| final status(`completed`, `corrected`) | `sets`를 `result`로 변환 |
| non-final + `draft` 존재 | `draft.activeSet/sets`로 변환 |
| non-final + `draft` 없음 | 예정 경기로 변환, `draft`·`result` 생략 |
| `updatedAt` | 폐기 |
| 상세 점수 `SetScore` | `[playerAScore, playerBScore]` |
| 승자 점수 `SetScore` | `winner` side 문자열 |

v1 상태와 데이터 모양이 충돌하면 final status의 `sets`를 우선하고, non-final은 `draft` 존재 여부를 우선한다. 다만 앱이 생성할 수 없는 빈 final 결과, 혼합 점수 모드, 누락 참가자 참조와 중복 이름은 호환이라는 이유로 추정 복구하지 않고 오류로 처리한다.

v2 문서에 v1 키가 섞이거나 `draft`와 `result`가 동시에 존재하는 경우도 거부한다. 한 문서 안에서 부분 변환을 허용하지 않는다.

## 선택 근거

- 방·참가자·대진은 독립 저장 단위가 아니라 한 CAS 문서로 함께 읽고 쓰는 aggregate다.
- 참가자 이름은 중복 금지·변경 불가이며 사용자가 인식하는 자연 키다.
- 대진 배열은 생성 후 불변이고 URL이 이미 같은 배열 위치를 사용하므로 대진 UUID가 별도 의미를 갖지 않는다.
- 참가자 이름과 계산된 핸디를 대진에 중복하면 대진 하나만으로 표시, 점수 입력, 순위 입력이 완성된다.
- 계산된 핸디는 참가자·설정이 잠긴 뒤 생성되므로 이후 원본과 불일치할 변경 경로가 없다.
- `draft`와 `result`의 상호 배타적 존재가 상태를 표현하므로 별도 status가 필요 없다.
- 저장 문서는 작아지면서도 배열 인덱스 최저 용량안보다 93바이트만 늘어 대표 대진의 읽기 지역성을 확보한다.
- Supabase 테이블은 이미 임의 object JSONB를 저장하며 RLS·RPC·revision은 문서 내부 키를 해석하지 않으므로 DB schema 변경이 필요 없다.

## 발견 내용

- UUID와 관계형 참조는 저장소 요구가 아니라 현재 내부 API·UI 계약이 만든 요구다.
- `matchFormat`, `roundIndex`, `sequenceIndex`, `status`, `draft.updatedAt`은 현재 다른 저장값·배열 위치·행 revision에서 파생되거나 사용자 동작에 구별 효과가 없다.
- 세트 점수 객체는 경기당 최대 7회 반복되므로 tuple 또는 side 값으로 바꿀 때 키 감소 효과가 크다.
- 완전한 참가자 객체 중복은 필요하지 않다. 이름과 계산된 핸디만 대진에 두면 핵심 조합을 제거하면서 원본 부수의 과도한 반복을 피할 수 있다.

## 결정

- 최신 저장 형식은 위 `version: 2` 구조로 확정한다.
- 참가자 자연 키는 `members[].name`, 대진 안정 식별자는 1-based 배열 `matchIndex`로 한다.
- 대진은 참가자 이름 tuple과 optional 시작 핸디를 포함하는 자기완결 하위 문서로 저장한다.
- setup의 빈 `matches`, false인 `closed`, 예정 경기의 빈 `draft`·`result`, 0:0 경기 핸디는 생략한다.
- final·corrected 구분과 draft 시각은 v2에 저장하지 않는다.
- detailed/winner 점수는 room-level mode에 따라 tuple 또는 side 배열로 저장한다.
- v1은 호환 읽기하고 신규·갱신 저장은 v2만 사용한다.
- `RoomDocumentStore`, `rooms` 테이블, CAS RPC와 Supabase schema는 변경하지 않는다.

## 비결정 / 보류

- 내부 도메인 `SetScore` 객체를 저장 tuple과 동일하게 바꿀지는 Stage 2·3에서 변경량과 가독성을 비교한다. 저장 인코딩만 tuple로 두어도 이번 결정은 충족한다.
- 화면 모델의 snake_case 필드를 한 번에 모두 camelCase로 바꾸는 정리는 이번 이슈의 관계형 키 제거에 직접 필요한 범위만 수행한다.
- 기존 클라이언트와 신규 배포 사이의 짧은 Realtime 이벤트 호환은 Stage 3에서 배포 경계를 확인한다. 실시간 구독 방식 자체는 #42 범위로 남긴다.
- 운영 데이터 일괄 migration은 하지 않는다. 읽기 호환과 최초 mutation 시 변환으로 부족하다는 근거가 생기면 별도 승인 대상으로 올린다.

## 적용 영향

- Stage 2는 v1 strict schema, v2 strict schema, v1→v2 변환과 v2 저장 직렬화를 `room-document.ts`에 구현한다.
- Stage 2 테스트는 위 세 표본, 제거 키 재유입, 혼합 버전, final/draft 상호 배타성과 두 점수 모드를 고정한다.
- Stage 3은 참가자 action 대상을 이름으로, 경기 action·Realtime·rate limit 대상을 `matchIndex`로 전환한다.
- Stage 3 프로젝터는 ID 맵 없이 대진 이름·핸디를 직접 사용하고, 화면용 status·sequence를 문서 모양과 배열 위치에서 파생한다.
- Stage 4 Supabase 검증은 v1 삽입 → 읽기 → mutation → v2 저장과 실제 JSONB 키·크기 비교를 포함한다.
- Stage 4 공식 아키텍처 문서에는 최종 v2 계약과 호환 정책만 반영한다.

## 남은 리스크

- **자연 키 재생성 의미**: 같은 이름을 삭제 후 다시 추가하면 v2는 같은 논리 참가자로 본다. 현재 UI에도 별도 사용자 정체성이 없다는 전제이며, 향후 이름 변경·계정 연동이 생기면 식별 정책을 재검토해야 한다.
- **배열 불변 전제**: 대진 삭제·재정렬·재생성 기능이 추가되면 `matchIndex`가 안정 식별자가 아니게 된다. 그런 기능은 저장 버전과 Realtime 계약을 함께 변경해야 한다.
- **구버전 롤백**: v2가 한 번 저장된 방은 v1만 아는 이전 애플리케이션이 읽지 못한다. 배포 뒤 애플리케이션 롤백에는 v2 read 지원이 포함된 버전을 사용해야 한다.
- **교정 이력 부재**: v2는 현재와 마찬가지로 별도 이력 저장소를 제공하지 않으며 최종 결과만 남긴다. 향후 감사 이력이 필요하면 이벤트 로그를 별도 설계해야 한다.
- **중복 이름·핸디**: 대진 생성 후 참가자와 설정을 잠그는 현재 규칙이 완화되면 대진 스냅샷 갱신 정책이 필요하다.

## 참고 링크

- [수행계획서](../plans/task_41.md)
- [구현계획서](../plans/task_41_impl.md)
- [공식 아키텍처 문서](../../docs/architecture.md)
- [이전 NoSQL화 이슈 #25](https://github.com/kdm1jkm/ttscore/issues/25)
