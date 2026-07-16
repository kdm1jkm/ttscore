# Task #36 Stage 2 완료 보고서 — 서버 쓰기 권한 강제

GitHub Issue: [#36](https://github.com/kdm1jkm/ttscore/issues/36)
구현계획서: [`task_36_impl.md`](../plans/task_36_impl.md)
Stage: 2

## 단계 목적

읽기 전용 공유 코드가 화면을 우회해 서버 액션이나 서비스 메서드를 직접 호출해도 방을 변경하지 못하게 한다. 변경 요청은 코드 해석 뒤 `edit` 권한을 확인하고, 성공한 요청만 공통 실시간 키로 발행하며 두 공유 URL을 재검증하도록 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-messages.ts` | 읽기 전용 변경 거부 메시지를 추가했다. |
| `src/server/room-document-store.ts`, `src/server/data/supabase.ts` | 방 ID로 연결된 모든 공유 코드를 서버에서 조회하는 인터페이스와 Supabase 구현을 추가했다. |
| `src/server/room-application-service.ts`, `src/server/rooms.ts` | 공통 `requireRoomWriteTarget` 경계를 추가해 `view` 코드를 문서 조회·CAS 저장 전에 거부하고, 서버 전용 재검증·실시간 대상을 반환한다. |
| `src/server/room-mutation-publisher.ts` | 성공한 변경만 공통 실시간 키로 발행하고 편집·읽기 전용 URL을 모두 재검증한다. |
| `src/app/actions/room-action-mutators.ts`, `src/app/actions/rooms.ts` | 서버 액션에서 권한 확인을 요청 제한보다 먼저 수행하며, 참가자 추가 제한 키에 내부 방 키를 사용한다. |
| `tests/room-write-access.test.ts` | 읽기 전용 코드로 참가자·설정·대진·방 종료·세트/점수 변경을 직접 호출해 저장이 발생하지 않는지 검증한다. |
| `tests/room-application-service.test.ts`, `tests/room-mutation-publisher.test.ts`, `tests/room-messages.test.ts` | 코드 목록 조회, 공통 채널 발행, 양쪽 경로 재검증, 오류 메시지를 검증한다. |
| `src/domain/room-types.ts`, `src/server/room-snapshot-projector.ts`, `src/server/data/supabase.ts`, `tests/ids.test.ts` | Stage 1에서 변경한 import·형식을 프로젝트 정적 규칙에 맞게 정렬했다. |
| `mydocs/orders/20260717.md` | Stage 2 진행·완료 상태를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 제품 문서를 재작성하지 않았다. 편집 코드의 기존 변경 규칙과 CAS 재시도는 유지했다. 읽기 전용 코드는 공통 서비스 경계에서 거부되므로 클라이언트의 숨김·비활성화 상태와 무관하게 저장, revision 증가, 실시간 발행이 일어나지 않는다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-write-access.test.ts tests/room-application-service.test.ts tests/room-match-input.test.ts tests/room-mutation-publisher.test.ts
pnpm test
pnpm lint
pnpm exec tsc --noEmit
git diff --check
```

결과:

- OK — Stage 2 계획 검증 15개가 모두 통과했다. 읽기 전용 코드의 모든 직접 변경 호출이 같은 오류로 거부되고 `replace` 호출 수가 늘지 않음을 확인했다.
- OK — 변경 발행기는 공통 실시간 키를 사용하며, 편집·읽기 전용 URL을 모두 재검증하는 테스트를 통과했다.
- OK — `pnpm test` 166개, `pnpm lint`, `pnpm exec tsc --noEmit`, `git diff --check`가 모두 통과했다.

## 잔여 위험

- 읽기 전용 UI의 변경 제어 숨김과 공유 링크 선택 UI는 Stage 3 범위다. 현재 읽기 전용 화면은 변경 요청을 보낼 수 있으나 서버가 거부한다.
- 서버 발행은 공통 실시간 키로 전환됐지만, 클라이언트 구독과 이벤트 필터는 Stage 3에서 같은 키를 사용하도록 바꾸기 전까지 실시간 갱신을 수신하지 못한다.
- 이번 Stage는 기존 운영 데이터에 대한 접근 코드 마이그레이션을 수행하지 않는다.

## 다음 단계 영향

- Stage 3은 스냅샷의 `access`·`realtimeKey`를 클라이언트에 연결해 읽기 전용 화면에서 변경 UI를 렌더링하지 않고, 구독·이벤트 필터를 공통 실시간 키로 맞춰야 한다.
- 공유 UI는 편집 권한에서만 편집·읽기 전용 링크를 선택하게 하고, 읽기 전용 응답에는 편집 링크 선택지를 노출하지 않아야 한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 — 권한별 화면·공유 선택 적용을 진행한다.
