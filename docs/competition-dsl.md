# TTScore Competition DSL v1

Competition DSL은 하나의 대회 안에서 같은 대회에 소속된 경기방들의 포함 위계와 결과 흐름을 정의하는 JSON 계약이다.

행사·대회·경기방의 소유 관계를 정의하는 메타 트리와는 별개다. 메타 트리는 최대 행사 → 대회 → 경기방 깊이 3을 유지하며 생성 뒤 바뀌지 않는다. Competition DSL의 모든 경기방 node도 같은 대회를 owner로 가진다.

## 기본 형식

- 인코딩: UTF-8
- 문법: JSON object
- 현재 버전: dslVersion 1
- unknown field: 허용하지 않음
- 실행 코드와 표현식: 허용하지 않음

최상위 구조:

~~~json
{
  "dslVersion": 1,
  "name": "여름 대회",
  "entryLimit": 16,
  "root": {}
}
~~~

| 필드 | 의미 |
|---|---|
| dslVersion | DSL 계약 버전. v1은 숫자 1만 허용한다. |
| name | 대회 표시 이름. 1~120자다. |
| entryLimit | 등록 가능한 참가 엔트리 상한. 2~512다. |
| root | 대회 내부 진행 트리의 최상위 경기방 node다. |

## 경기방 node

~~~json
{
  "key": "finals",
  "name": "본선",
  "room": {
    "kind": "single_elimination",
    "matchFormat": "FT2",
    "detailedScoreEnabled": true,
    "handicap": {
      "enabled": false,
      "formula": "1+1",
      "maxHandicap": 0
    }
  },
  "participants": [],
  "children": []
}
~~~

| 필드 | 의미 |
|---|---|
| key | DSL 안에서 고유한 node 식별자. 소문자로 시작하고 소문자·숫자·하이픈만 사용하며 최대 40자다. |
| name | 경기방 표시 이름. 1~120자다. |
| room.kind | round_robin 또는 single_elimination이다. |
| room.matchFormat | FT1, FT2, FT3, FT4 중 하나다. |
| room.detailedScoreEnabled | 세트 상세 점수 사용 여부다. |
| room.handicap | 핸디 사용, 1+1/2+1 공식과 최대 핸디 0~10을 정의한다. |
| participants | 이 Room에 참가자를 공급하는 구조화된 source 목록이다. |
| children | 이 node 아래에 포함되는 Room node다. |

children은 화면과 구조의 포함 방향이다. 실제 실행은 child가 먼저 진행되고, child 결과가 parent의 room_result source로 올라간다.

## 참가 source와 selector

### 전체 대회 참가자

~~~json
{
  "source": { "kind": "competition_entries" },
  "selector": { "kind": "all" }
}
~~~

### 균등 분할

~~~json
{
  "source": { "kind": "competition_entries" },
  "selector": {
    "kind": "balanced_partition",
    "partitionIndex": 0,
    "partitionCount": 2
  }
}
~~~

partitionIndex는 0부터 시작하며 partitionCount보다 작아야 한다.

### 하위 Room 순위

~~~json
{
  "source": {
    "kind": "room_result",
    "roomKey": "group-a"
  },
  "selector": {
    "kind": "rank",
    "positions": [1, 2]
  }
}
~~~

### 하위 Room 승자

~~~json
{
  "source": {
    "kind": "room_result",
    "roomKey": "semifinal-a"
  },
  "selector": { "kind": "winner" }
}
~~~

room_result.roomKey는 현재 node의 descendant만 참조할 수 있다. 자기 자신, ancestor와 sibling은 참조할 수 없다. rank.positions는 1부터 시작하고 중복될 수 없다.

## 조별리그에서 본선으로 진행하는 예

~~~json
{
  "dslVersion": 1,
  "name": "여름 대회",
  "entryLimit": 16,
  "root": {
    "key": "finals",
    "name": "본선",
    "room": {
      "kind": "single_elimination",
      "matchFormat": "FT2",
      "detailedScoreEnabled": true,
      "handicap": {
        "enabled": false,
        "formula": "1+1",
        "maxHandicap": 0
      }
    },
    "participants": [
      {
        "source": {
          "kind": "room_result",
          "roomKey": "group-a"
        },
        "selector": {
          "kind": "rank",
          "positions": [1, 2]
        }
      },
      {
        "source": {
          "kind": "room_result",
          "roomKey": "group-b"
        },
        "selector": {
          "kind": "rank",
          "positions": [1, 2]
        }
      }
    ],
    "children": [
      {
        "key": "group-a",
        "name": "A조",
        "room": {
          "kind": "round_robin",
          "matchFormat": "FT2",
          "detailedScoreEnabled": true,
          "handicap": {
            "enabled": false,
            "formula": "1+1",
            "maxHandicap": 0
          }
        },
        "participants": [
          {
            "source": {
              "kind": "competition_entries"
            },
            "selector": {
              "kind": "balanced_partition",
              "partitionIndex": 0,
              "partitionCount": 2
            }
          }
        ],
        "children": []
      },
      {
        "key": "group-b",
        "name": "B조",
        "room": {
          "kind": "round_robin",
          "matchFormat": "FT2",
          "detailedScoreEnabled": true,
          "handicap": {
            "enabled": false,
            "formula": "1+1",
            "maxHandicap": 0
          }
        },
        "participants": [
          {
            "source": {
              "kind": "competition_entries"
            },
            "selector": {
              "kind": "balanced_partition",
              "partitionIndex": 1,
              "partitionCount": 2
            }
          }
        ],
        "children": []
      }
    ]
  }
}
~~~

compiler는 위 구조를 group-a, group-b, finals 순서의 child-first 실행 계획으로 정규화한다. 이 단계에서는 DB ID, 경기방 공유 코드와 URL을 만들지 않는다.

## Draft와 Executable

빈 템플릿은 Draft schema를 따른다.

- 구조를 연결하는 key, room.kind, source와 selector 종류는 들어 있다.
- 사용자가 채워야 하는 이름은 빈 문자열, 수량·경기 설정은 null, 진출 순위는 빈 배열일 수 있다.
- Draft는 저장·편집할 수 있지만 경기방을 생성할 수 없다.

Executable schema는 다음을 모두 요구한다.

- 비어 있지 않은 대회·Room 이름
- 2~512의 entryLimit
- 완전한 경기 설정
- 비어 있지 않고 중복 없는 진출 순위
- 유효한 descendant 결과 참조와 partition 범위
- 고유한 node key

## 제공 템플릿

| 템플릿 | 구조 |
|---|---|
| round_robin_only | 단일 풀리그 |
| single_elimination_only | 단일 탈락 토너먼트 |
| groups_to_knockout | 2개 조별리그 결과를 본선 토너먼트로 전달 |
| multi_stage_groups_to_finals | 4개 조별리그, 2개 준결승 토너먼트, 결승 토너먼트 |

템플릿 생성기는 매번 독립된 Draft JSON을 반환한다.

## 외부 LLM용 프롬프트

TTScore는 선택한 템플릿, DSL v1 규칙과 사용자의 자연어 요구를 합쳐 복사 가능한 plain text 프롬프트를 만든다.

- 앱이 LLM API를 호출하지 않는다.
- API key를 입력받거나 저장하지 않는다.
- LLM 출력은 신뢰하지 않는다.
- 사용자가 붙여 넣은 결과는 같은 byte limit, strict schema와 의미 검증을 서버에서 다시 통과해야 한다.

## Compiler와 재현성

검증 순서:

1. UTF-8 byte 상한 확인
2. JSON parse
3. Draft 또는 Executable strict schema
4. node 수·깊이, key, tree와 source 의미 검증
5. object key가 정렬된 canonical JSON 생성
6. child-first canonical IR 생성
7. 서버에서 canonical JSON의 SHA-256 hash 생성

실행된 대회는 dslVersion, canonical JSON, IR과 hash를 보존한다. 실행 시작 뒤 DSL과 진행 tree를 암묵적으로 다시 컴파일하거나 기존 Room을 재작성하지 않는다.

## 제한과 보안

| 제한 | 값 |
|---|---|
| JSON 크기 | UTF-8 64 KiB |
| Room node | 최대 64개 |
| 내부 tree 깊이 | 최대 8 |
| node key | 최대 40자 |
| 일반 문자열 | 최대 120자 |
| 참가 엔트리 | 최대 512명 |
| 보고 오류 | 최대 20개 |

DSL에는 다음 값을 넣을 수 없다.

- DB ID, UUID, revision
- 편집·읽기 access code와 URL
- JavaScript, SQL, 동적 import와 실행 표현식
- 사용자 정의 정규식
- 다중 부모 DAG와 순환 edge

parser와 compiler는 eval이나 Function을 사용하지 않는다. runtime ID와 링크는 검증이 끝난 뒤 서버가 생성한다.

## 버전 호환

v1 문서는 항상 dslVersion 1을 가진다. 기존 v1 입력의 의미를 깨는 변경은 v1에 추가하지 않는다. 새 표현력이 필요하면 새 버전과 명시적 변환 정책을 별도 task에서 정의한다.
