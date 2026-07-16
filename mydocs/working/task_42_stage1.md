# Task #42 Stage 1 완료 보고서 — 전체 증분 Realtime 계약과 발행 방식 확정

GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)
구현계획서: [`task_42_impl.md`](../plans/task_42_impl.md)
Stage: 1

## 단계 목적

경기방의 13개 공유 mutation을 DB SOT 기반의 변경분 Realtime event로 전달할 계약을 확정하고, 세부점수 지연의 실제 병목과 DB commit 이후 발행 방식의 원자성·지연·보안 특성을 측정해 Stage 2·3의 구현 입력을 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/tech/task_42_realtime.md` | 현재 경로 분석, 공식 문서 근거, 3개 경로의 50회 지연 측정, 13개 mutation-event 매트릭스, DB-origin 발행 결정, revision·복구·보안 계약과 Stage 2·3 정확한 파일 목록을 기록했다. |
| `mydocs/working/task_42_stage1.md` | Stage 1 결정, 검증 결과, 잔여 위험과 다음 단계 입력을 기록했다. |
| `mydocs/orders/20260716.md` | Task #42 비고를 `Stage 1 완료보고서 승인 대기`로 갱신했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드와 DB schema는 변경하지 않았다. 신규 기술 조사 문서 289행과 이 단계 보고서만 작성했으며, 오늘할일 표에서는 Task #42의 상태를 `진행중`으로 유지하고 비고만 현재 승인 지점에 맞게 바꿨다.

확정한 핵심 계약은 다음과 같다.

- `public.rooms.data`와 room revision을 SOT로 유지한다.
- 기존 application WebSocket publisher 대신 `replace_room_document` RPC의 CAS update와 private `realtime.send()`를 한 DB transaction에서 실행한다.
- topic `room:{roomCode}`, event `room:changed`와 `{ roomCode, revision, change }` envelope 하나를 사용한다.
- 전체 room JSONB와 범용 JSON Patch를 보내지 않고 10개 판별 가능한 change kind만 전달한다.
- 13개 공유 mutation은 저장된 authoritative delta를 정확히 한 event로 만들고, 실패·무변경·CAS miss는 event를 만들지 않는다.
- 정상 event는 추가 DB 조회나 `router.refresh()` 없이 즉시 적용하고, DB 조회는 초기 load·revision 공백·재연결·저장 실패 복구로 제한한다.
- authenticated browser는 private Broadcast를 수신만 하며, 발행 권한과 RPC 실행 권한은 `service_role`에만 둔다.

## 검증 결과

실행 명령:

```powershell
Test-Path node_modules\next\dist\docs
rg -n "mutateRoom\(|mutateRoomForm\(|mutateMatchDraft\(" src/app/actions/rooms.ts
rg -n "async (addMember|deleteMember|moveMember|shuffleMembers|updateMemberSkillLevel|updateRoomMatchFormat|updateRoomHandicapSettings|updateRoomDetailedScoreSetting|generateSchedule|completeRoom|saveMatchDraft|changeMatchDraftScore|selectMatchSetWinner)" src/server/room-application-service.ts
rg -n "room:document-changed|room:score-changed|router\.refresh|revision" src tests
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-live-model.test.ts tests/room-mutation-publisher.test.ts tests/realtime-publish.test.ts
git diff --check
```

결과:

- OK — 설치된 Next.js 16.2.10 로컬 문서 경로가 확인됐다.
- OK — action wrapper 검색과 application service 검색에서 계획한 공유 mutation 13개를 모두 확인했고, 기술 문서의 각 행에 DB 변경·authoritative delta·change kind·클라이언트 적용·검증 초점을 기록했다.
- OK — 현재 이중 event, revision과 `router.refresh()` 사용 지점을 서버·클라이언트·테스트에서 확인해 교체 목록에 반영했다.
- OK — 지정된 회귀 테스트 13개가 모두 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

두 브라우저 세션과 격리 로컬 Supabase에서 각 경로를 50회 측정한 결과는 다음과 같다.

| 경로 | 표본 | p50 | p95 | 최대 | 판단 |
|---|---:|---:|---:|---:|---|
| 현재 UI 클릭 → 다른 탭 DOM | 50 | 448ms | 3,291ms | 8,630ms | 조건부 RSC refresh와 Server Action 순차 처리의 장꼬리가 확인됐다. |
| 현재 CAS commit → application Broadcast 수신 | 50 | 10ms | 12ms | 15ms | 전송 자체는 빠르지만 commit 뒤 별도 send 실패 창이 남는다. |
| CAS + `realtime.send()` transaction → 수신 | 50 | 2ms | 3ms | 4ms | 가장 낮은 지연과 commit-event 원자성을 함께 제공한다. |

측정용 `.env.local`만 Windows 예약 포트를 피해 DB 포트를 `55432`로 바꿨다. 기존 Compose 볼륨은 삭제하지 않았고 `ttscore-task42` 격리 프로젝트와 전용 볼륨만 사용 후 제거했다. 개발 서버와 브라우저 탭도 종료했으며 로컬 Supabase 검증은 DB·RPC·anonymous auth·private Broadcast까지 통과했다.

## 잔여 위험

- Database Broadcast message는 약 3일 보관되므로 Stage 2 payload에서 비밀번호·세션·JWT·secret·요청 header·전체 JSONB를 계속 금지해야 한다.
- 운영 Supabase의 public channel 허용 비활성화 여부는 저장소 코드만으로 확정할 수 없어 Stage 4 수동 검증이 필요하다.
- Stage 2에서 authenticated role에 `insert` policy를 추가하면 수신 전용 경계가 깨지므로 `select`와 `extension = 'broadcast'` 조건만 허용해야 한다.
- Stage 4의 p95 250ms·최대 500ms는 로컬 수용 기준이며, Stage 1 측정은 개발 환경 비교값이지 운영 SLA가 아니다.

## 다음 단계 영향

- Stage 2는 기술 조사 문서에 확정한 10개 change kind와 13개 mutation 매트릭스를 그대로 domain schema와 application 결과에 반영한다.
- `replace_room_document` RPC에서 CAS update와 private `realtime.send()`를 원자화하고, 저장된 최종 결과와 새 revision만 발행한다.
- 기존 `room-mutation-publisher.ts`, `server/data/realtime.ts`와 관련 publisher 테스트는 DB-origin 계약으로 교체·삭제한다.
- 클라이언트 reducer·구독 UI 변경은 Stage 3까지 수행하지 않으며, Stage 2 결과는 독립 배포하지 않는다.
- 제품 파일과 테스트 파일의 정확한 신규·수정·삭제 목록은 [`task_42_realtime.md`](../tech/task_42_realtime.md)의 Stage 2·3 목록을 구현 경계로 사용한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 커밋 후 전체 증분 Realtime 발행 구현을 진행한다.
