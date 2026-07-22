# 수행계획서 — Task #28

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)

## 목적

`/r`의 단일 경기방보다 상위에 독립적인 대회 운영 도메인을 도입한다. 대회에 등록한 참가 엔트리를 규칙에 따라 여러 경기방으로 자동 배정하고, 각 경기방의 진행 상태와 결과를 취합해 다음 경기방을 생성하는 트리형 진행 구조를 제공한다.
데이터상 직접 연관되지 않은 여러 대회도 같은 날짜·장소·주최 행사라는 외부 관계로 묶어 한 화면에서 운영할 수 있게 한다. 예를 들어 상위부, 하위부와 단체전은 서로 참가자·진출·결과를 공유하지 않아도 하나의 개최 행사 아래에서 동시에 현황을 확인할 수 있어야 한다.

경기방, 대회와 행사는 모두 독립 생성할 수 있다. 생성 시 독립 개체인지 상위 개체가 만든 소속 개체인지가 영구적으로 결정되며, 생성 후 기존 개체를 상위에 연결하거나 소속 개체를 분리·이동하지 못하게 한다.

대회 내부에서는 같은 대회에 소속된 경기방들이 별도의 진행 트리를 구성할 수 있다. 외부 메타 소유 트리의 최대 깊이는 `행사 -> 대회 -> 경기방` 3으로 유지하지만, CompetitionDocument가 소유하는 내부 구조에서는 토너먼트 노드 아래에 여러 조별리그 Room 노드가 배치되고 하위 결과가 상위 입력으로 전달되는 위계를 표현한다.

복잡한 대회 구조는 JSON 기반 `Competition DSL v1`으로 정의한다. 사용자는 빈 값이 있는 형태별 템플릿을 받아 편집하거나, 앱이 생성한 자연어 프롬프트를 복사해 자신이 선택한 외부 LLM으로 DSL 초안을 만든 뒤 앱에서 검증·적용할 수 있어야 한다.

DSL 검증은 JSON schema 통과 여부에서 끝나지 않는다. 확장된 tree가 실제 graph로서 유한·연결·단일 부모·비순환인지, 각 하위 경기방 결과에서 몇 명을 어떤 규칙으로 상위에 올리는지, slot 수와 source 결과 수가 맞는지, 반복 조의 빈자리와 진출 순위가 일관적인지를 semantic하게 확인해야 한다.

## 배경

현재 TTScore의 최상위 운영 단위는 `/r/[roomCode]` 경기방이다. 한 경기방 aggregate가 참가자, 단일 풀리그 대진, 점수와 순위를 `rooms.data` JSONB에 저장하고 revision 기반 CAS와 private Realtime으로 공유한다. 여러 경기방을 하나의 참가 명단과 진출 규칙으로 연결하거나, 별개의 여러 대회를 개최 단위로 묶는 상위 모델은 없다.

초기 수행계획서는 하나의 RoomDocument 안에 예선과 토너먼트를 넣는 방향이었으나 작업지시자 피드백과 다르다. 이번 task의 핵심은 경기방 내부 단계 확장이 아니라 `행사 -> 대회 -> 경기방`의 독립 aggregate 계층과, 대회가 소유하는 경기방 진행 트리다.

대회 내부 진행 트리는 메타 소유 트리와 다른 자료구조다. 모든 Room의 불변 owner는 동일 Competition이지만, CompetitionDocument 안에서 Room node끼리 포함 관계와 결과 공급 관계를 가질 수 있다. 이 구조를 UI 폼 조합으로 하드코딩하지 않고 versioned DSL을 해석해 생성해야 다양한 조별리그·토너먼트 조합을 수용할 수 있다.

## 용어와 계층

구현 전 승인받을 작업 용어는 다음과 같다.

| 계층 | 작업 용어 | 영문 모델명 | 책임 | 데이터 관계 |
|---|---|---|---|---|
| A | 행사 | `Event` | 같은 시각·장소·주최 맥락의 여러 대회를 묶고 전체 현황을 표시 | 하위 대회 사이의 참가자·진출·결과 연관을 요구하지 않음 |
| B | 대회 | `Competition` | 참가 엔트리, 경기방 생성 규칙과 경기방 진행 트리를 소유 | 하위 경기방의 배정·결과·진출을 연결 |
| C | 경기방 | `Room` | 실제 대진 생성, 점수 입력, 경기 진행과 결과 산출 | 하나의 대회 진행 노드로 연결되거나 기존처럼 독립 실행 |

`행사`는 “대회 묶음”, `대회`는 “부문”으로 표시할 수도 있다. 다만 내부 책임상 물리적 개최 단위와 결과가 연결되는 경쟁 단위를 구분해야 하므로, 수행계획서에서는 `Event = 행사`, `Competition = 대회`를 우선안으로 사용한다. 최종 사용자 표시 명칭은 구현계획서 승인 전에 확정한다.

## 범위

### 포함

- `/r`과 분리된 행사·대회 생성, 조회와 운영 라우트
- 행사, 대회와 경기방을 각각 상위 없이 독립 생성하는 기능
- 행사가 데이터 연관성이 없는 소속 대회를 새로 생성·정렬하고 전체 현황을 조회하는 기능
- 대회별 참가 엔트리 등록, 수정, 삭제와 안정 ID 관리
- 대회 설정을 기준으로 하위 경기방을 자동 생성하고 참가 엔트리를 배정하는 기능
- 외부 메타 소유 트리와 대회 내부 Room 진행 트리를 분리해 표현하는 기능
- 같은 Competition 소속 Room node 사이의 포함 위계와 결과 공급 관계
- JSON 기반 `Competition DSL v1`의 초안 parser, 실행 검증, 정규화와 compiler
- 조별리그만, 토너먼트만, 복수 조별리그→토너먼트 등 여러 형태의 빈 값 template 생성기
- 선택한 template과 사용자 요구를 포함해 외부 LLM에 복사할 자연어 프롬프트 생성기
- 외부 LLM이 만든 JSON DSL을 붙여 넣고 오류 위치·원인을 확인한 뒤 적용하는 기능
- `slots`, `repeat`, `partitionSize`, `partitionCount`, `emptyPolicy`를 통한 구조적 자리·반복·분할 규칙
- 반복된 각 조의 같은 순위를 진출시키는 `rank_per_repeat`과 반복 인덱스를 분할 인덱스로 쓰는 제한된 `repeat_index` 구조 토큰
- schema 이후 graph invariant, 반복 확장, source cardinality, slot capacity, 중복 진출과 빈자리 정책을 계산하는 semantic validator
- 경기방 속성에 풀리그와 단일 탈락 토너먼트 방식을 구분하는 형식 추가
- 예선 조별 풀리그 방, 토너먼트 방 등 역할이 다른 경기방을 대회 진행 트리의 노드로 연결
- 하위 경기방의 진행 상태, 순위와 결과를 대회에서 취합하는 기능
- 완료된 경기방 결과와 진출 규칙을 바탕으로 다음 경기방을 생성·배정하는 기능
- 대회별 전체 진행 트리, 각 경기방 현황, 진출 상태와 최종 결과 표시
- 행사 화면에서 독립적인 각 대회의 상태·진행률·주의 필요 항목을 한 번에 표시
- 기존 독립 경기방과 `/r/[roomCode]` URL, 저장 데이터와 공유 기능의 호환
- 생성 시 정해진 `독립 | 상위 소속` 상태와 상위 식별자의 영구 불변성
- 독립 대회·경기방의 사후 연결, 소속 대회·경기방의 분리와 다른 상위로의 이동 차단
- 하위 개체가 상위 전체 데이터에 접근하지 않고 링크와 최소 표시 메타데이터만 보유하는 단방향 참조
- 행사·대회·경기방별 편집/읽기 접근 경계, revision 저장과 Realtime 동기화
- 도메인, 저장 계약, 애플리케이션 서비스, UI와 통합 시나리오 검증

### 제외

- 참가비 결제와 환불
- 협회·외부 대회 시스템 연동
- 경기장, 테이블과 시간표 예약
- 라이브 영상 중계
- 서로 독립적인 대회 사이의 자동 참가자·결과 병합
- 이미 존재하는 독립 대회·경기방을 상위 개체로 가져오기
- 소속 대회·경기방을 독립 개체로 분리하거나 다른 상위 개체로 이동하기
- 자유 형식 그래프 편집기와 순환 진행 구조
- 앱에서 직접 LLM API를 호출하거나 API key를 저장하는 기능
- DSL 안에서 JavaScript, SQL, 템플릿 표현식이나 임의 코드를 실행하는 기능
- DSL v1에서 다중 부모 DAG, 순환 edge와 메타 소유 관계 변경을 표현하는 기능
- 실행 중인 대회에서 반복 횟수·slot·분할·진출 규칙을 바꾸는 기능
- 패자부활전, 더블 엘리미네이션과 임의 bracket 편집
- 계정, 조직별 권한과 별도 운영자 관리 기능
- 단체전 내부의 팀 구성·오더·팀 점수 규칙 자체
- 새 상태 관리, 메시지 브로커 또는 테스트 프레임워크 도입

상위 행사 모델은 향후 단체전처럼 참가 엔트리 구조가 다른 대회도 함께 묶을 수 있도록 하위 대회의 내부 데이터에 의존하지 않는다. 다만 이번 task에서 실제 경기방으로 자동 배정하는 엔트리는 현재 경기방이 지원하는 개인 참가자를 기준으로 한다.

## 설계 방향

- `Event`, `Competition`, `Room`을 별도 aggregate로 둔다. 행사가 대회 문서 전체를 중첩 저장하거나 대회가 경기방 문서 전체를 복제하지 않고 안정 ID와 필요한 운영 요약만 참조한다.
- 외부 메타 트리는 불변 소유 관계만 표현하며 최대 깊이 3이다. 대회 내부 진행 트리는 CompetitionDocument가 소유하는 별도 구조이고 모든 Room node의 DB owner는 같은 Competition이다. 내부 parent/child는 Room의 소유권을 바꾸지 않는다.
- 대회와 경기방에는 생성 기원을 판별 가능한 `standalone | owned` 계약으로 저장한다. `owned`는 생성 순간 확정된 상위 ID와 링크를 필수로 가지며, `standalone`은 상위 ID를 가질 수 없다. 이 판별값과 상위 ID를 바꾸는 mutation은 만들지 않는다.
- 모든 개체는 직접 독립 생성할 수 있다. 행사 아래의 대회와 대회 아래의 경기방은 기존 개체를 연결하는 방식이 아니라 상위 애플리케이션 서비스가 새 하위 개체를 생성하는 방식으로만 만든다.
- 하위 개체는 상위 페이지로 이동하기 위한 링크와 이름 같은 최소 표시 메타데이터만 자체 문서에 보유한다. 하위 도메인·Server Action·Realtime 구독은 상위 문서의 참가자, 설정, 결과나 접근 권한을 읽지 않으며 상위 상태에 동작 정확성을 의존하지 않는다.
- 상위 표시 메타데이터는 소유권 판단이나 권한 검증에 사용하지 않는다. 표시값의 생성 시점 스냅샷 여부와 이름 변경 시 갱신 정책은 구현계획서에서 정하되, 어떠한 경우에도 상위 ID와 연결 상태는 바꾸지 않는다.
- 행사는 하위 대회의 공통 진행 규칙이나 참가자 SOT가 아니다. 소속 대회의 안정 ID, 읽기 링크, 이름 스냅샷과 표시 순서만 소유한다. 현재 상태는 상위 조회 서비스가 하위 대회별 요약을 읽어 투영하며, 한 대회의 변경이 행사나 관련 없는 다른 대회의 revision과 결과를 바꾸지 않는다.
- 대회는 참가 엔트리와 경기방 진행 트리의 SOT다. 각 노드는 경기방 ID, 역할, 부모·자식 관계, 입력 엔트리, 진출 규칙과 집계 상태를 가지며 순환을 허용하지 않는다.
- 경기방은 기존처럼 독립적으로 실행 가능한 aggregate로 유지한다. 대회가 생성한 방에는 소유 대회와 트리 노드를 식별하는 연결 메타데이터를 추가하되, 경기 점수와 대진의 SOT는 해당 경기방에 둔다.
- 경기방의 경기 방식은 기존 풀리그와 신규 단일 탈락 토너먼트를 판별 가능한 값으로 구분한다. 세트 형식인 기존 `matchFormat`과 혼동하지 않도록 정확한 필드명은 구현계획서에서 정한다.
- 대회가 방을 생성할 때 참가 엔트리 스냅샷과 방 설정을 명시적으로 확정한다. 이 방의 소유 대회 연결은 영구 불변이며 독립 방으로 분리하거나 다른 대회로 옮길 수 없다. 이후 대회 참가 명단 변경이 이미 시작된 방을 암묵적으로 다시 쓰지 않으며, 재배정은 같은 대회 안의 새 방 생성 전이로 처리한다.
- 하위 방의 완료 결과를 수집하는 과정과 다음 방 생성은 멱등적인 대회 전이로 구현한다. 동일 완료 이벤트나 재시도가 중복 경기방·중복 진출자를 만들지 않아야 한다.
- 결과 연결은 “완료된 부모 노드 결과 -> 검증된 진출 엔트리 -> 자식 방 생성/배정” 순서로 처리한다. 부모 방이 미완료이거나 결과가 진출 규칙을 충족하지 않으면 자식 방 생성을 거부한다.
- 내부 진행 트리의 시각적 포함 방향은 최종 토너먼트 같은 상위 node가 조별리그 node를 children으로 갖는 방식으로 표현할 수 있다. 실제 데이터 흐름은 child 결과가 parent 입력으로 올라가므로 DSL compiler가 포함 edge와 결과 source를 구분해 검증한다.
- DSL의 canonical 형식은 JSON object인 `Competition DSL v1`으로 한다. `dslVersion`, 구조 참조용 node key, room kind, children, entry source와 advancement selector만 허용한다.
- 이름·설명, 참가 정원·실제 참가자, 세트 형식, 상세 점수와 핸디캡 등 구조가 아닌 값은 DSL에서 제외하고 별도 대회·경기방 설정이 소유한다.
- 빈 template은 구조 종류를 채우되 진출 순위와 partition 수처럼 아직 정하지 않은 구조값만 비워 둘 수 있는 draft schema를 따른다. 실제 Room 생성 전에는 executable schema와 의미 검증을 모두 통과해야 한다.
- node의 `slots`는 해당 경기방의 구조적 자리 수, `repeat`는 같은 node 형식의 반복 횟수다. 반복 node의 key는 template key이며 compiler가 `key-01`부터 확장된 실제 node key를 만든다.
- `balanced_partition`은 `partitionCount`, `partitionSize`, `partitionIndex`와 `emptyPolicy: allow | reject`를 가진다. `repeat_index`는 반복 node 내부에서만 허용하며 반복 index를 partition index로 치환한다.
- 반복 node를 참조하는 `room_result`에는 `rank_per_repeat`를 사용한다. 이는 각 반복 Room에서 같은 positions를 뽑으므로 반복 횟수×positions 수의 결과를 만든다.
- compiler는 확장 후 graph의 root 1개, 고유 key, 단일 parent, 연결성, 비순환, descendant source만 허용한다. 결과 source는 child-first 방향이어야 하며 sibling·ancestor·자기 참조를 거부한다.
- semantic validator는 각 node의 입력 cardinality와 slots를 symbolic하게 계산한다. 예를 들어 repeat 16·round_robin·slots 3·partitionSize 3은 최대 48명이고, parent의 rank_per_repeat positions [1,2]는 32명을 만든다. parent single_elimination slots 32와 일치하지 않으면 거부한다.
- `emptyPolicy: allow`는 각 반복 조가 0~partitionSize명을 받을 수 있게 하고, `reject`는 각 조가 정확히 partitionSize명을 받아야 하게 한다. 실제 등록 수와 결과 충족 여부는 runtime에서 다시 확인한다.
- source가 같은 child rank·winner를 중복 선택하거나 partition 범위가 겹치면 semantic 오류로 거부한다. 실제 참가자 ID 중복도 실행 시 결과 취합 단계에서 다시 거부한다.
- compiler는 JSON parse -> draft schema -> executable schema -> tree/참조/수량 검증 -> canonical IR 순서로 동작한다. node ID, Room ID, access code와 parent link는 검증 완료 뒤 서버가 생성하며 DSL 입력을 신뢰하지 않는다.
- DSL 입력은 크기, node 수, 내부 깊이, 문자열 길이와 참가 수 상한을 둔다. `eval`, 동적 import, 정규식/스크립트 실행과 사용자 표현식은 사용하지 않고 whitelist enum과 구조화된 selector만 허용한다.
- CompetitionDocument에는 적용한 `dslVersion`, canonical DSL snapshot, compiled plan과 hash를 저장해 재현성과 버전 호환을 확보한다. 실행 시작 뒤 DSL을 암묵적으로 다시 컴파일하거나 기존 Room tree를 재작성하지 않는다.
- prompt generator는 DSL 규칙, 선택한 빈 template, 사용자 요구 입력란과 “JSON만 출력” 제약을 자연어로 조립해 클립보드로 복사한다. 앱은 외부 LLM을 호출하거나 API key를 받지 않는다.
- 저장은 Supabase에 행사·대회용 별도 영속 경계를 추가하고, 기존 경기방 저장 경계를 재사용한다. aggregate마다 독립 revision CAS를 사용하며 여러 aggregate를 바꾸는 조정은 재시도 가능한 명령과 멱등 키로 보호한다.
- Realtime은 행사·대회·경기방별 채널을 분리한다. 행사 화면은 소속 대회의 최소 요약 event만 별도로 구독하고 전체 하위 문서를 받지 않으며, 한 대회 event를 행사 문서 변경으로 재발행하지 않는다. revision 공백 시 해당 aggregate snapshot으로 복구한다.
- 새 화면은 `/r`과 다른 route namespace에 둔다. 작업 경로는 `/e/[eventCode]`(행사), `/c/[competitionCode]`(대회)를 우선안으로 삼되 사용자 표시 명칭과 함께 구현계획서에서 확정한다.
- 편집 링크와 읽기 전용 링크는 행사·대회에도 분리한다. Server Action 입력, 상위-하위 ID 연결과 자동 방 생성 요청을 런타임 검증하고, 브라우저에는 서버 비밀값을 노출하지 않는다.
- attach, detach, reparent API와 UI는 제공하지 않는다. 삭제·보관이 연결을 우회하지 않도록 소속 하위 개체가 있는 상위 개체의 수명주기 정책을 구현계획서에서 명시한다.
- 새 런타임 의존성은 추가하지 않고 현재 Next.js, React, Zod, Supabase와 Node test 기반을 사용한다. 구현 전에 `node_modules/next/dist/docs/`의 관련 App Router, Server Action과 데이터 보안 문서를 확인한다.

## 문서 위치 판단

새 aggregate 계층, 저장 경계, route와 결과 전달 구조가 프로젝트의 장기 아키텍처 계약을 바꾸므로 기존 공식 문서 루트의 `docs/architecture.md`를 갱신한다. 이 task의 계획, 단계별 결과와 최종 결과는 Hyper-Waterfall 작업 산출물이므로 `mydocs/`의 정해진 폴더에 둔다. 사용자용 대회 운영 가이드는 실제 UI와 용어가 확정된 뒤 별도 task 필요성을 판단한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자·에이전트 | `docs/architecture.md` | `mydocs/tech/` | Event·Competition·Room aggregate와 저장·의존 경계를 공식 구조에 반영해야 한다. |
| `docs/competition-dsl.md` | 공식 DSL 계약 | 사용자·기여자·외부 도구 작성자 | `docs/competition-dsl.md` | `mydocs/tech/` | version, schema, template, compiler 의미와 예시를 외부에서 재현 가능한 공식 계약으로 제공해야 한다. |
| `mydocs/plans/task_28*.md` 및 단계·최종 보고서 | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/`의 표준 산출물 폴더 | `docs/` | 승인 근거와 수행 기록은 제품 공식 문서가 아니라 task 작업 기억이다. |
| 사용자용 대회 운영 가이드 | 공식 사용자 문서 후보 | 대회 운영자 | 이번 task에서는 생성하지 않음 | 별도 공식 문서 루트 | 사용자 표시 용어와 실제 운영 흐름이 확정된 뒤 별도 task에서 위치를 승인받아야 한다. |

## 예상 변경 파일

신규:

- `src/domain/event-types.ts`
- `src/domain/event-document.ts`
- `src/domain/competition-types.ts`
- `src/domain/competition-document.ts`
- `src/domain/competition-dsl-types.ts`
- `src/domain/competition-dsl-schema.ts`
- `src/domain/competition-dsl-compiler.ts`
- `src/domain/competition-dsl-templates.ts`
- `src/domain/competition-dsl-prompt.ts`
- `src/server/competition-dsl-hash.ts`
- `src/domain/competition-tree.ts`
- `src/domain/competition-advancement.ts`
- `src/domain/room-tournament.ts`
- `src/server/event-application-service.ts`
- `src/server/competition-application-service.ts`
- `src/server/event-document-store.ts`
- `src/server/competition-document-store.ts`
- `src/app/actions/events.ts`
- `src/app/actions/competitions.ts`
- `src/app/e/[eventCode]/page.tsx`
- `src/app/c/[competitionCode]/page.tsx`
- `tests/event-document.test.ts`
- `tests/aggregate-ownership.test.ts`
- `tests/competition-document.test.ts`
- `tests/competition-dsl-schema.test.ts`
- `tests/competition-dsl-compiler.test.ts`
- `tests/competition-dsl-semantic.test.ts`
- `tests/competition-dsl-templates.test.ts`
- `tests/competition-dsl-prompt.test.ts`
- `tests/competition-dsl-hash.test.ts`
- `tests/competition-tree.test.ts`
- `tests/competition-advancement.test.ts`
- `tests/room-tournament.test.ts`
- `tests/event-application-service.test.ts`
- `tests/competition-application-service.test.ts`
- `tests/event-competition-ui.test.ts`
- `docs/competition-dsl.md`

수정:

- `src/domain/room-types.ts`
- `src/domain/room-document.ts`
- `src/domain/room-events.ts`
- `src/domain/room-model.ts`
- `src/server/rooms.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/room-application-service.ts`
- `src/server/data/supabase.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/room-client.tsx`
- `src/app/r/[roomCode]/room-view-sections.tsx`
- `tests/room-document.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `tests/supabase-schema.test.ts`
- `supabase/schema.sql`
- `docs/architecture.md`

구현계획서 작성 과정에서 aggregate별 실제 저장 포트와 화면 책임을 조사해 파일 분할을 확정한다. 새 route와 Server Action을 구현하는 단계에서는 `security-review` 체크리스트를 함께 적용한다.

이번 task 산출물:

- `mydocs/orders/20260717.md`
- `mydocs/plans/task_28.md`
- `mydocs/plans/task_28_impl.md`
- `mydocs/working/task_28_stage{N}.md`
- `mydocs/report/task_28_report.md`

## 잠정 단계

- **Stage 1 — Competition DSL 계약·compiler·template 확정**
  - JSON DSL v1의 draft/executable schema, canonical IR, tree·source 의미 검증
  - 형태별 빈 template과 외부 LLM용 복사 프롬프트, 악성·과대 입력 거부 검증
- **Stage 2 — 행사·대회·경기방 계약과 저장 경계 확정**
  - 용어, aggregate 책임, `standalone | owned` 생성 기원, 불변 상위 참조와 별도 문서 schema·Supabase 저장 계약
  - 하위의 상위 데이터 접근 금지, 기존 독립 경기방 호환, attach·detach·reparent와 권한 없는 접근 거부 검증
- **Stage 3 — 경기방 방식과 DSL 구조 생성 도입**
  - 기존 풀리그와 구분되는 단일 탈락 토너먼트 대진, 부전승, 라운드 진행과 결과 모델
  - compiled DSL에서 동일 Competition 소속 Room 내부 트리를 결정적으로 생성
  - 기존 점수 입력·공유·Realtime 흐름과 독립 경기방 회귀 검증
- **Stage 4 — 대회 참가 배정과 경기방 진행 트리 구현**
  - 참가 엔트리 등록, 방 설정 생성, 자동 배정, 트리 노드 상태와 결과 취합
  - 부모 결과에서 자식 방 생성·진출자 배정, 멱등성, 동시 요청과 잘못된 전이 검증
- **Stage 5 — 행사 묶음과 상위 현황 집계 구현**
  - 관련 없는 소속 대회의 신규 생성·정렬, 독립 revision과 행사 수준 상태 요약
  - 한 대회 변경이 다른 대회의 데이터·결과에 영향을 주지 않는 격리 검증
- **Stage 6 — DSL 편집·운영 화면과 통합 흐름 완성**
  - 행사·대회 route, DSL template·프롬프트·붙여넣기 검증, 참가 등록, 경기방 트리와 결과 UI
  - 편집/읽기 전용 접근, 반응형·접근성, 전체 Realtime 시나리오와 아키텍처 문서 갱신

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/competition-dsl-schema.test.ts tests/competition-dsl-compiler.test.ts tests/competition-dsl-templates.test.ts tests/competition-dsl-prompt.test.ts`
  - draft/executable 구분, 순환·중복 key·깨진 source·과대 입력 거부와 template/prompt snapshot 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/event-document.test.ts tests/competition-document.test.ts tests/aggregate-ownership.test.ts tests/room-document.test.ts tests/supabase-schema.test.ts`
  - 각 개체의 독립 생성, 불변 소유 관계, 하위의 상위 데이터 접근 금지와 기존 RoomDocument 호환 확인
  - `pnpm supabase:verify`
- Stage 3
  - `node --env-file-if-exists=.env --test tests/room-tournament.test.ts tests/tournament.test.ts tests/competition-dsl-compiler.test.ts tests/room-application-service.test.ts`
  - 토너먼트 부전승, 라운드 승자 전진, 결과 정정과 기존 풀리그 회귀 확인
- Stage 4
  - `node --env-file-if-exists=.env --test tests/competition-tree.test.ts tests/competition-advancement.test.ts tests/competition-application-service.test.ts`
  - 자동 방 생성·참가 배정·결과 취합·다음 방 생성의 멱등성과 미완료 부모 차단 확인
- Stage 5
  - `node --env-file-if-exists=.env --test tests/event-application-service.test.ts tests/competition-application-service.test.ts`
  - 관련 없는 대회 간 참가자·결과·revision 격리와 행사 현황 집계 확인
- Stage 6
  - `node --env-file-if-exists=.env --test tests/event-competition-ui.test.ts tests/competition-dsl-prompt.test.ts tests/room-realtime-mutations.test.ts`
  - `node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts tests/client-component-boundaries.test.ts`
  - 로컬 브라우저에서 행사 생성, 복수 대회 추가, 참가 등록, 방 자동 생성, 결과 취합과 다음 방 생성 확인
  - 편집 링크와 읽기 전용 링크에서 행사·대회·경기방 현황의 Realtime 동기화 확인

### 통합 검증

- `/r`과 분리된 상위 화면에서 행사와 대회를 만들고 운영할 수 있다.
- 경기방, 대회와 행사를 각각 독립 생성할 수 있다.
- 하나의 행사가 데이터상 관련 없는 소속 대회를 새로 만들어 함께 보되 참가자·진출·결과는 격리된다.
- 독립 개체를 사후 연결할 수 없고 소속 개체를 분리하거나 다른 상위로 이동할 수 없다.
- 하위 개체는 상위 링크와 최소 표시 메타데이터만 알며 상위 문서 데이터와 권한에 접근하지 않는다.
- 대회 참가 엔트리를 규칙에 따라 여러 경기방에 자동 배정할 수 있다.
- DSL로 같은 Competition 소속 Room의 내부 위계와 결과 공급 관계를 정의하고 결정적으로 생성할 수 있다.
- 형태별 빈 template을 생성하고 외부 LLM에 복사할 자연어 프롬프트를 만들 수 있다.
- 외부 LLM이 반환한 JSON을 붙여 넣어 오류 위치를 확인하고 executable DSL만 적용할 수 있다.
- 경기방은 풀리그 또는 단일 탈락 토너먼트 방식으로 실행되고 독립 공유 링크로 접근할 수 있다.
- 완료된 방 결과가 대회에 취합되고 검증된 진출자가 다음 방에 중복 없이 배정된다.
- 대회 화면에서 전체 진행 트리, 각 경기방 현황, 진출 상태와 최종 결과를 확인할 수 있다.
- 기존 독립 경기방을 조회하고 수정해도 동작과 결과가 유지된다.
- 미완료 경기방, 잘못된 연결, 중복 완료 이벤트와 권한 없는 변경이 차단된다.
- `pnpm lint`
- `pnpm test`
- `pnpm build`
- `pnpm verify`
- `pnpm supabase:verify`
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **용어 혼동**: 행사, 대회, 부문과 토너먼트가 사용자에게 비슷하게 들릴 수 있다. 내부 aggregate 책임을 먼저 고정하고 사용자 표시 명칭과 route를 구현계획서 승인 항목으로 분리한다.
- **분산 aggregate 일관성**: 대회 결과 취합과 경기방 생성은 여러 문서를 변경하므로 단일 RoomDocument 전이처럼 원자적이지 않다. 멱등 키, 기대 revision, 생성 상태와 재시도 가능한 조정 명령으로 중복과 부분 실패를 복구한다.
- **상위 집계 결합**: 행사 문서가 하위 대회 상태를 복제하면 관련 없는 대회까지 갱신 충돌이 전파될 수 있다. 행사는 불변 하위 참조와 표시 순서만 갖고 현재 상태는 조회 시 하위 요약으로 투영한다.
- **불변 연결 우회**: 가져오기, 복제, 삭제·복구 또는 관리자용 mutation이 사실상 attach·detach로 동작할 수 있다. 생성 명령에서만 소유 관계를 만들고 저장 schema와 애플리케이션 서비스에 연결 변경 명령을 두지 않으며 수명주기 시나리오를 검증한다.
- **표시 메타데이터 불일치**: 하위가 가진 상위 이름 스냅샷은 상위 이름 변경 뒤 오래될 수 있다. 이 값은 탐색용 표시로만 사용하고 소유권·권한·결과 판단에는 불변 ID만 사용하며 갱신 정책은 구현계획서에서 확정한다.
- **참가자 스냅샷 불일치**: 대회 등록 뒤 생성된 방의 참가자를 암묵적으로 수정하면 진행 중 결과가 깨질 수 있다. 생성 시점을 기준으로 엔트리를 확정하고 시작 후 변경 정책을 명시적인 전이로 제한한다.
- **진출 규칙의 모호성**: 동률, 조 간 시드와 다음 방 배치 규칙이 정해지지 않으면 결과가 달라질 수 있다. 구현계획서에서 우선순위와 안정 tie-break를 예시와 함께 승인받는다.
- **DSL 계약 확장**: v1에 너무 많은 표현력을 넣으면 검증과 migration이 어려워진다. JSON의 제한된 enum·tree·repeat·selector만 허용하고 version과 canonical compiler 결과를 저장한다.
- **악성 DSL 입력**: 큰 JSON, 깊은 재귀, 반복 확장, 중복 참조와 표현식이 자원 고갈이나 코드 실행으로 이어질 수 있다. byte·expanded-node·depth·repeat·key·rank 상한, iterative 검증과 no-eval 정책을 자동 테스트한다.
- **경기 semantic 불일치**: schema가 맞아도 16조×3명과 32강의 흐름이 맞지 않을 수 있다. symbolic cardinality, slot power-of-two, source overlap, emptyPolicy와 graph invariant를 compiler에서 계산하고 runtime에서 실제 참가·결과를 재검증한다.
- **LLM 출력 신뢰**: 외부 LLM 출력은 정확하거나 안전하다고 가정하지 않는다. prompt는 편의 기능일 뿐이며 동일 parser·schema·semantic validation을 통과한 DSL만 적용한다.
- **Realtime 구독 규모**: 행사 화면이 모든 하위 방 채널을 직접 구독하면 연결과 payload가 커질 수 있다. 행사·대회에는 운영 요약 이벤트를 두고 상세 방은 해당 화면에서만 구독한다.
- **단체전 확장성**: 현재 개인 참가자만 전제로 구현하면 향후 팀 엔트리 추가 시 변경이 필요하다. Event는 하위 참가자 구조를 모르게 유지하고 Competition 엔트리 계약의 확장 지점을 문서화하되, 이번 task에서 팀 경기 규칙까지 구현하지 않는다.
- **작업 범위 크기**: DSL, 새 aggregate, 저장, 방 형식, 오케스트레이션과 화면이 함께 바뀐다. 6개 Stage를 독립 검증·승인하고 승인 없는 다음 단계 변경을 만들지 않는다.

## 승인 요청 사항

- 작업 용어를 우선 `행사(Event) -> 대회(Competition) -> 경기방(Room)`으로 두는 방향
- 최대 깊이 3의 메타 소유 트리와 CompetitionDocument 내부의 Room 진행 트리를 별도 자료구조로 두는 방향
- JSON 기반 `Competition DSL v1`, draft/executable schema, canonical IR와 versioned snapshot을 공식 계약으로 두는 방향
- DSL에는 node 위계·room kind·참가 source/selector만 남기고 이름·정원·경기 설정을 넣지 않는 구조 전용 경계
- 반복 node와 `slots`, 분할·빈자리·반복별 진출 규칙을 구조값으로 허용하고, 확장 graph와 symbolic 경기 흐름을 semantic validator로 검증하는 방향
- 빈 형태별 template과 외부 LLM에 복사할 prompt generator를 제공하되 앱 자체는 LLM API·API key를 다루지 않는 범위
- DSL에서 실행 코드·표현식·DB ID·access code를 금지하고 크기·node·depth 상한을 적용하는 보안 경계
- 경기방·대회·행사를 모두 독립 생성할 수 있고, 상위가 만든 하위 개체만 생성 순간부터 소속 관계를 갖는 방향
- 생성 시 결정된 `standalone | owned` 상태와 상위 ID는 영구 불변이며 attach·detach·reparent를 제공하지 않는 방향
- 하위 개체는 상위의 링크와 최소 표시 메타데이터만 보유하고 상위 전체 데이터·권한·Realtime에 접근하지 않는 단방향 격리
- 행사는 데이터상 관련 없는 대회를 물리적 개최 맥락으로만 묶고, 참가자·진출·결과 SOT를 소유하지 않는 경계
- 대회가 참가 엔트리와 경기방 진행 트리를 소유하고, 경기방을 자동 생성·배정·집계해 다음 방으로 진출시키는 방향
- 경기방은 독립 aggregate로 유지하면서 풀리그와 단일 탈락 토너먼트 방식을 속성으로 구분하는 방향
- 행사·대회용 별도 저장 계약과 `/r` 외 새 route namespace를 도입하는 방향
- 현재 개인 참가자를 구현 대상으로 하고 단체전 내부 규칙은 제외하되, 관련 없는 단체전 대회를 행사에 묶을 수 있도록 상위 모델을 비결합으로 유지하는 범위
- 잠정 6개 Stage와 `docs/architecture.md`, `docs/competition-dsl.md` 공식 문서 위치

승인되면 구현계획서의 Stage 1에서 DSL v1 계약·compiler·template·prompt generator와 공식 DSL 문서를 구현한다.
