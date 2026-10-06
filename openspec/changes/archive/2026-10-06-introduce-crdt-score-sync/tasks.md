# Tasks

## 1. 순수 점수 CRDT와 입력 의미

- [x] 1.1 `src/domain/room/score-crdt.ts`에 불변 연산·대상별 기준값·ID 합집합·정확한 합계·0~99 표시 투영을 구현한다. 교환법칙·결합법칙·멱등성, 독립 대상 분리, 같은 ID의 다른 내용 거부를 도메인 회귀 테스트로 검증한다.
- [x] 1.2 정정 `target - local`, 초기화 `-local`, batch 대상 정규화를 구현하고 기존 `scoring.ts`의 상세 절대값 setter·필드 제거 경로를 교체한다. `room-scoring.test.ts`에서 동시 `+1/+1`의 7점, 정정과 `+1`의 11점, 초기화와 `+1`의 1점, 연속 로컬 입력의 10점 및 0·99 경계 상쇄를 검증한다. 폐기된 상세 clear 의미에만 의존하는 테스트는 제거한다.
- [x] 1.3 임시 실행으로 연산 도착 순서·중복·병합 묶음을 바꾸어 같은 합계가 나오는 것을 관찰한 뒤 `docs/architecture.md`의 점수 연산 의미·표시 범위·동시 초기화의 음수 잔여값 설명을 갱신한다. 문서의 5→10 정정과 초기화 예제가 실제 순수 투영 결과와 일치하는지 확인한다.

## 2. 저장 문서 버전 5와 무손실 전환

- [x] 2.1 `document.ts`, `document-codec.ts`, 필요한 `document-extensions.ts` 경계를 변경하여 경기 상태와 독립적인 기준값·generation·승인 연산 맵을 버전 5에 저장한다. 기존 버전 1~4의 결정적 seed, 진행·완료 경기, 미입력과 명시적 0, 핸디캡·서브·unknown extension 보존을 기존 문서 테스트에서 round-trip으로 검증한다.
- [x] 2.2 `src/server/data/supabase/records.ts`, `room-store.ts`, `competition-store.ts`와 room phase invalidation의 최신 metadata 분기를 버전 5로 이행한다. Competition 소유권·schedule kind·owner snapshot이 새 버전에서 유지되고 phase 변경 invalidation이 누락되지 않는 것을 기존 소유권·서비스 테스트로 검증한다.
- [x] 2.3 새 SQL migration과 `supabase/schema.sql`의 schema version 제약 및 room 생성·저장 RPC를 일치시킨다. 기존 로컬 Supabase의 실제 RPC로 구버전 문서 조회와 최초 버전 5 CAS 저장을 실행하여 revision·점수·ownership 보존을 확인하고, 기존 Supabase 통합 테스트에서 신규 DB 초기화와 migration 경로를 검증한다.
- [x] 2.4 저장 smoke 확인 후 `docs/architecture.md`의 버전 호환·rollback 설명을 갱신한다. 기록된 전환 절차가 기존 방을 일괄 재작성하지 않으며 버전 5 쓰기 후 구버전 앱 단독 rollback을 허용하지 않는지 확인한다.

## 3. 서버 연산 승인과 영속 중복 제거

- [x] 3.1 `match-results.ts`와 `src/app/_actions/room/`에 단일·batch 연산 ID·generation·대상별 증감 계약을 적용하고 기존 origin·rate limit·편집 권한 경계를 유지한다. Action 경계 테스트 또는 실제 호출로 구버전 요청·비정수 증감·잘못된 대상·읽기 전용 요청이 provisional/저장 전에 거부되는 것을 검증한다.
- [x] 3.2 `RoomApplicationService`의 상세 쓰기를 권한 확인→durable ID 비교→미승인 연산 합집합→기존 경기 판정→CAS로 전환한다. `room-application-service.test.ts` 및 `room-realtime-mutations.test.ts`에서 독립 연산의 CAS 충돌, 같은 연산의 동시 요청, 저장 성공 후 재전송, 같은 ID의 내용 변조를 검증한다. 동일 재전송은 점수·revision을 다시 증가시키지 않아야 한다.
- [x] 3.3 `saveMatchDraft`의 상세 점수 분기를 batch 증감으로 이행하고 `match-mutation.ts`가 CRDT 투영에서 경기 완료·정정·순위·진출을 판정하도록 통합한다. 서비스 테스트로 상세 세트 편집과 독립 득점 합산, batch 원자성, 완료 후 중복 입력, 핸디캡의 단일 반영 및 winner-only·서브 회귀를 검증한다.
- [x] 3.4 실제 로컬 Action/RPC 호출에서 같은 ID를 두 서버 처리 흐름 또는 순차 재전송으로 제출하여 한 번만 저장되는 것을 관찰한다. 확인 후 `docs/architecture.md`의 서버 승인·CAS·publication budget·중복 반환 설명을 갱신하고 Broadcast 실패가 저장 성공을 취소하지 않는 계약과 일치하는지 확인한다.

## 4. Realtime 승인 상태와 pending 병합

- [x] 4.1 `events.ts`, room snapshot projector, room snapshot·`MatchDraftSaveResult`에 typed 점수 연산 및 기준값·승인 ID 상태를 추가한다. `room-events.test.ts`와 서비스 Realtime 테스트로 정상 연산·batch 계약, malformed payload 거부, 접속자별 비밀 정보 제외 및 승인 snapshot의 점수 일치를 검증한다.
- [x] 4.2 `_live/room-live-model.ts`와 관련 room reducer·store에서 점수의 local pending·remote tentative·승인 연산을 분리한다. `room-live-model.test.ts`에서 optimistic+echo+승인 중복 제거, 같은 경기의 미승인 독립 pending 보존, batch 투영, 최종 rejection의 단일 제거를 검증한다.
- [x] 4.3 DB snapshot 교체와 canonical 응답 적용을 승인 ID 증거·generation·revision에 맞춰 변경한다. 같은 테스트에서 DB refresh 중 in-flight local 입력 보존, 승인된 ID 정리, 놓친 remote rejection 복구, 과거 응답·과거 snapshot의 후퇴 방지를 검증하고 기존 polling·subscription lifecycle 회귀를 확인한다.
- [x] 4.4 임시 실행으로 두 독립 pending과 서로 다른 승인 순서를 주입하여 숫자와 pending 상태가 수렴하는 것을 관찰한다. 확인 후 `docs/architecture.md`의 기존 full-match pending 제거 설명을 점수 연산의 승인 ID 기반 정리와 구분하여 갱신한다.

## 5. 경기 입력과 세트 편집의 전체 호출자 전환

- [x] 5.1 `match-display-side.ts`, `use-match-score-sync.ts`, score adapter·port를 새 연산 계약으로 이행한다. 입력 시 live store의 최신 로컬 투영을 읽고 ID·증감을 고정하며 canonical 결과를 공통 store에도 반영한다. 표시 side 교환·연속 입력·정정·초기화의 대상과 증감을 기존 관련 테스트 및 실제 입력 화면에서 검증한다.
- [x] 5.2 `_matches/match-set-editing.ts`, `use-match-set-editor.ts`가 편집 원본을 보존하고 수정한 상세 점수만 batch 증감으로 전송하도록 변경한다. 기존 세트 편집 테스트와 두 화면 동시 편집으로 A 5→10·B 3→4와 다른 기기의 A `+1`이 A 11·B 4가 되는 것을 검증한다. 상세 점수의 전체 덮어쓰기 호출자를 남기지 않는다.
- [x] 5.3 기존 실제 경기 입력 화면에서 초기화가 숫자 0으로 반영되는 것과 저장 실패 안내·읽기 전용 접근·서브 변경·winner-only 입력이 유지되는 것을 확인한다. 확인 후 `docs/architecture.md`의 입력 surface 계약과 `docs/testing.md`의 점수 동기화 검증 시나리오를 갱신한다.

## 6. 전체 통합 검증

- [x] 6.1 로컬 앱·Supabase를 실행하고 두 편집 화면과 읽기 화면에서 명세의 동시 득점·정정·초기화·세트 편집·0/99 경계를 실제로 조작한다. 각 화면과 DB 승인 상태가 같은 점수로 수렴하는 것을 관찰하고 사용한 서버·브라우저를 검증 후 종료한다.
- [x] 6.2 저장 응답 유실 후 같은 연산 재전송, Broadcast 누락 후 재연결·foreground refresh, 역순 canonical 응답, 경기 완료·정정·순위·Competition phase 연동을 실제 서비스 경로로 검증한다. 결과는 성공 여부만 기록하고 access code·JWT·사용자 데이터를 남기지 않는다.
- [x] 6.3 대표 경기방의 반복 입력에서 저장 문서와 authoritative payload 크기를 측정하고 실제 private Broadcast 수신 및 DB 복구가 동작하는지 확인한다. 연산 이력 증가를 숨기기 위해 승인 ID를 삭제하거나 입력을 누락하지 않는다.
- [x] 6.4 전체 호출자·타입 이행 후 `pnpm lint`, `pnpm test`, `pnpm build`와 `pnpm exec openspec validate introduce-crdt-score-sync --strict`를 실행하여 성공을 확인한다. 검증 결과를 기록하되 이번 구현의 완료가 별도 명세 동기화·보관·원격 push를 자동 승인하지 않음을 유지한다.

## 검증 결과

- `pnpm lint` 통과, `pnpm test` 521개 통과·실패/skip 0, 실행 전용 환경값을 주입한 `pnpm build` 통과, OpenSpec strict 검증 통과.
- 실제 로컬 RPC에서 구버전 조회·점수 migration·최초 v5 저장·소유권 보존·CAS 충돌·별도 서비스 인스턴스의 durable 재전송을 검증했다. 기존 Supabase 권한·원자성·private 수신 검증도 통과했다.
- 두 편집 화면과 읽기 화면에서 동시 입력·고정 정정·편집 원본 유지·세트 편집·숫자 0 초기화·0/99 경계·좌우 교환·연속 입력·서브·winner-only를 검증했다. 저장 응답 본문을 폐기한 뒤 같은 연산을 재전송해도 점수·revision은 다시 증가하지 않았다.
- offline 저장 실패의 optimistic rollback과 놓친 Broadcast의 재연결·foreground 복구를 관찰했다. 실제 서버 조합에서 pending 승인 순서·역순 canonical 응답·완료 후 늦은 서브 초기화·정정·순위·Competition phase invalidation을 검증했다.
- 실제 private 채널에서 100회 승인 입력의 이력을 모두 유지했다. JSONB는 1,066→24,850바이트, authoritative event는 1,578→25,439바이트였다.
- 검증용 앱·DB·브라우저를 종료하고 임시 환경 파일·실행 디렉터리·검증 스크립트를 제거했다. 명세 동기화·보관·원격 push는 수행하지 않았다.
