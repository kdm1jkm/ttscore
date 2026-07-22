# TTScore Competition DSL v1

Competition DSL은 하나의 대회 안에서 같은 대회에 소속된 경기방들의 포함 위계와 결과 흐름만 정의하는 JSON 계약이다.

이름, 참가 정원, 세트 형식, 상세 점수, 핸디캡과 공유 링크는 DSL 범위가 아니다. 이런 값은 별도 대회·경기방 설정에서 정한다.

행사·대회·경기방의 소유 관계를 정의하는 메타 트리와도 별개다. 메타 트리는 최대 행사 → 대회 → 경기방 깊이 3을 유지하며 생성 뒤 바뀌지 않는다. Competition DSL의 모든 경기방 node도 같은 대회를 owner로 가진다.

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
  "root": {}
}
~~~

| 필드 | 의미 |
|---|---|
| dslVersion | DSL 계약 버전. v1은 숫자 1만 허용한다. |
| root | 대회 내부 진행 트리의 최상위 경기방 node다. |

## 경기방 node

~~~json
{
  "key": "finals",
  "kind": "single_elimination",
  "slots": 4,
  "participants": [],
  "children": []
}
~~~

| 필드 | 의미 |
|---|---|
| key | DSL 안에서 고유한 구조 식별자. 소문자로 시작하고 소문자·숫자·하이픈만 사용하며 최대 40자다. |
| kind | round_robin 또는 single_elimination이다. |
| slots | 이 node가 받아 실행할 참가 자리 수다. 2 이상 512 이하이며 single_elimination은 2의 거듭제곱이어야 한다. |
| repeat | 같은 형태의 node를 2~64회 확장한다. root에는 사용할 수 없고 확장 key는 `key-01`부터 생성된다. |
| participants | 이 node에 참가자를 공급하는 구조화된 source 목록이다. |
| children | 이 node 아래에 포함되는 Room node다. |

key는 결과 참조를 위한 구조 식별자이며 사용자 표시 이름이 아니다.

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
    "partitionCount": 2,
    "partitionSize": 3,
    "emptyPolicy": "allow"
  }
}
~~~

partitionIndex는 0부터 시작하며 partitionCount보다 작아야 한다. `partitionSize`는 각 partition의 최대 참가 수다. `emptyPolicy`가 `allow`이면 빈자리를 허용하고 `reject`이면 실행 시 정원을 채워야 한다. 반복 node 안에서는 partitionIndex에 `{ "kind": "repeat_index" }`를 사용해 반복 번호와 partition을 대응시킬 수 있다.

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

### 반복 Room의 동일 순위

~~~json
{
  "source": { "kind": "room_result", "roomKey": "group" },
  "selector": { "kind": "rank_per_repeat", "positions": [1, 2] }
}
~~~

`roomKey`가 `repeat` node를 가리키면 `rank_per_repeat`는 각 concrete Room에서 같은 순위를 선택한다. 예를 들어 `repeat: 16`, `slots: 3`인 조별리그에서 `[1, 2]`를 선택하면 parent에는 최대 32명이 공급된다. 반복 Room에는 일반 `rank`를 사용할 수 없다.

## 조별리그에서 본선으로 진행하는 예

~~~json
{
  "dslVersion": 1,
  "root": {
    "key": "finals",
    "kind": "single_elimination",
    "slots": 4,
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
        "kind": "round_robin",
        "slots": 2,
        "participants": [
          {
            "source": {
              "kind": "competition_entries"
            },
            "selector": {
              "kind": "balanced_partition",
              "partitionIndex": 0,
              "partitionCount": 2,
              "partitionSize": 2,
              "emptyPolicy": "allow"
            }
          }
        ],
        "children": []
      },
      {
        "key": "group-b",
        "kind": "round_robin",
        "slots": 2,
        "participants": [
          {
            "source": {
              "kind": "competition_entries"
            },
            "selector": {
              "kind": "balanced_partition",
              "partitionIndex": 1,
              "partitionCount": 2,
              "partitionSize": 2,
              "emptyPolicy": "allow"
            }
          }
        ],
        "children": []
      }
    ]
  }
}
~~~

compiler는 위 구조를 group-a, group-b, finals 순서의 child-first 실행 계획으로 정규화한다. DB ID, 경기방 이름, 경기 설정, 공유 코드와 URL은 만들지 않는다.

## Draft와 Executable

빈 템플릿은 Draft schema를 따른다.

- key, kind, source와 selector 종류처럼 구조를 결정하는 값만 들어 있다.
- 진출 순위와 partition 수처럼 아직 정하지 않은 구조값은 빈 배열이나 null일 수 있다.
- slots와 partitionSize, emptyPolicy처럼 실행 capacity를 결정하는 값도 null일 수 있다.
- 구조값이 모두 확정된 단일 풀리그·단일 탈락 템플릿은 생성 즉시 Executable일 수 있다.

Executable schema는 다음을 요구한다.

- 완전한 partition index/count, partitionSize와 emptyPolicy
- node slots와 participant source capacity의 일치
- 비어 있지 않고 중복 없는 진출 순위
- 유효한 descendant 결과 참조
- 고유한 node key

## 제공 템플릿

| 템플릿 | 구조 |
|---|---|
| round_robin_only | 단일 풀리그 |
| single_elimination_only | 단일 탈락 토너먼트 |
| groups_to_knockout | 2개 조별리그 결과를 본선 토너먼트로 전달 |
| multi_stage_groups_to_finals | 4개 조별리그, 2개 준결승 토너먼트, 결승 토너먼트 |

템플릿 생성기는 매번 독립된 구조 JSON을 반환한다.

## 외부 LLM용 프롬프트

TTScore는 선택한 템플릿, DSL v1 구조 규칙과 사용자의 자연어 요구를 합쳐 복사 가능한 plain text 프롬프트를 만든다.

- 이름과 경기 설정 등 비구조 값을 생성하지 않도록 지시한다.
- 앱이 LLM API를 호출하지 않는다.
- API key를 입력받거나 저장하지 않는다.
- LLM 출력은 신뢰하지 않는다.
- 붙여 넣은 결과는 같은 strict schema와 의미 검증을 서버에서 다시 통과해야 한다.

대회 화면은 네 가지 빈 구조 템플릿을 제공한다. 사용자는 템플릿을 고른 뒤 자연어 요구를 입력하고 프롬프트를 복사해 외부 LLM에서 결과 JSON을 만든다. 결과는 JSON textarea에 붙여 넣고 먼저 브라우저 편의 검사를 할 수 있지만, 저장·적용 Server Action이 64KiB, schema, graph, source cardinality와 의미 compiler를 다시 실행한다. 오류는 `path`, code와 안전한 설명으로만 표시한다.

`초안 저장`은 Draft document만 갱신한다. `실행 구조 적용`은 Executable document, canonical JSON, IR과 hash를 저장한다. 실행된 runtime이 만들어진 뒤에는 DSL과 참가자 목록을 다시 바꿀 수 없고, 준비된 node만 경기방으로 생성된다. 경기방 결과가 완료되면 대회 운영자가 결과 취합을 호출해 다음 준비 node를 생성한다.

## Compiler와 재현성

검증 순서:

1. UTF-8 byte 상한 확인
2. JSON parse
3. Draft 또는 Executable strict schema
4. repeat 확장과 graph invariant, source cardinality·slot capacity 의미 검증
5. object key가 정렬된 canonical JSON 생성
6. child-first canonical IR 생성
7. 서버에서 canonical JSON의 SHA-256 hash 생성

canonical IR도 key, kind, parentKey, depth와 participant source만 가진다. 실행된 대회는 dslVersion, canonical JSON, IR과 hash를 보존한다.

## 제한과 보안

| 제한 | 값 |
|---|---|
| JSON 크기 | UTF-8 64 KiB |
| Room node | 최대 64개 |
| 내부 tree 깊이 | 최대 8 |
| 확장 repeat | 최대 64회 |
| node slots | 최대 512 |
| node key | 최대 40자 |
| rank 값 | 최대 512 |
| 보고 오류 | 최대 20개 |

DSL에는 다음 값을 넣을 수 없다.

- 이름과 설명
- 참가 정원과 실제 참가자 데이터
- 세트 형식, 상세 점수와 핸디캡
- DB ID, UUID, revision
- 편집·읽기 access code와 URL
- JavaScript, SQL, 동적 import와 실행 표현식
- 사용자 정의 정규식
- 다중 부모 DAG와 순환 edge
- repeat_index 외의 임의 표현식과 계산식

parser와 compiler는 eval이나 Function을 사용하지 않는다. runtime ID와 링크는 검증이 끝난 뒤 서버가 생성한다.

서버와 브라우저의 편의 거부 목록에는 `javascript:`, script 태그, `__proto__`, SQL select/from 형태도 포함한다. 이는 schema 검증을 대체하지 않으며, 입력을 구조 JSON으로 제한한 뒤에도 방어적으로 적용하는 추가 경계다.

## 버전 호환

v1 문서는 항상 dslVersion 1을 가진다. 기존 v1 입력의 의미를 깨는 변경은 v1에 추가하지 않는다. 새 표현력이 필요하면 새 버전과 명시적 변환 정책을 별도 task에서 정의한다.
