GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)
구현계획서: [`task_118_impl.md`](../plans/task_118_impl.md)
Stage: 3

## 단계 목적

Stage 1에서 확인한 운영 `realtime.messages` 당일 파티션 누락을 임의 SQL이나 애플리케이션 migration으로 수정하지 않고, Supabase Realtime이 지원하는 연결 경로로 복구를 유도한다. 복구 전후 파티션 범위와 migration 상태를 대조하고, 합성 경기방의 생성·수정·private Broadcast 수신 및 Next.js 포트 10118 기동을 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_118_stage3.md` | 운영 Realtime 복구 전후, 경기방 저장 스모크, 로컬·production 서버 검증과 잔여 위험 기록 |
| 운영 Supabase Realtime 관리 영역 | public WebSocket channel 연결 후 당일 및 rolling future `messages` partition 생성 확인. 저장소 migration·수동 partition SQL은 적용하지 않음 |

## 본문 변경 정도 / 본문 무손실 여부

Stage 3에서는 애플리케이션 소스와 `supabase/migrations/`를 변경하지 않았다. 운영 DB에는 Supabase Realtime public WebSocket 연결과 합성 스모크 데이터 생성·삭제만 수행했다. 기존 room 저장 RPC, revision CAS, private topic 권한, Broadcast payload 계약은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm exec supabase migration list --linked
pnpm exec supabase db push --linked --dry-run
pnpm local:final -- 118
pnpm dev -p 10118
pnpm start -p 10118
git status --short
git diff --check
```

결과:

- `pnpm exec supabase migration list --linked`: OK
  - 로컬·원격 migration 4개가 모두 일치했다.
- `pnpm exec supabase db push --linked --dry-run`: OK
  - `Remote database is up to date.`를 반환했다.
- 운영 Realtime 파티션: OK
  - 복구 전 `2026-07-19` 당일 partition이 없고 최신 partition bound가 `2026-07-19 00:00`에서 끝나는 상태를 재확인했다.
  - 지원되는 public WebSocket channel 연결이 `SUBSCRIBED`가 된 뒤 현재 `2026-07-19` partition과 `2026-07-20`~`2026-07-22` rolling future partition이 존재하는 것을 읽기 전용 query로 확인했다.
  - Supabase Realtime은 `realtime.messages`를 일별 partition으로 관리하므로 이 경로를 사용했다. [Supabase Realtime 개념 문서](https://supabase.com/docs/guides/realtime/concepts), [Broadcast troubleshooting](https://supabase.com/docs/guides/troubleshooting/realtime-warn-sending-broadcast-message)
- 운영 경기방 저장·Realtime: OK
  - 익명 sign-in이 비활성화된 운영 설정을 확인한 뒤, 임시 확인 사용자와 합성 경기방으로 private channel을 구독했다.
  - `create_room_with_access_codes`와 `replace_room_document`를 호출하고 `room:changed` private Broadcast를 수신했으며, revision 2와 저장된 row를 확인했다.
  - 임시 경기방과 사용자는 정리했으며 사후 읽기 전용 count가 각각 0이었다.
- `pnpm local:final -- 118`: 직접 비대화식 실행에서는 앱이 HTTP 200으로 기동한 뒤 중단 신호를 기다려 180초 timeout이 발생했다. 대화형 중단을 전제로 한 스크립트 특성이다.
  - 동일 `runLocalFinal` 경로를 자동 중단 러너로 재실행해 `local-final app returned HTTP 200 on port 10118` 및 `Local final test finished for task 118 on port 10118.` 출력을 확인했다.
  - `ttscore-local-final-118` 컨테이너·네트워크와 앱 프로세스를 정리했고, 잔류 컨테이너와 10118 listener가 없음을 확인했다.
- `pnpm dev -p 10118`: OK, `/health` HTTP 200.
- `pnpm start -p 10118`: OK, `/health` HTTP 200.
- `git status --short`: `local/task118` 외 변경 없음.
- `git diff --check`: 경고 없음.

## 잔여 위험

- 이번 복구는 Realtime public WebSocket 연결로 관리형 janitor 경로를 유도한 결과이며, 관리형 Realtime 내부에서 최초 partition 누락이 발생한 원인은 service log 없이는 확정할 수 없다.
- 현재 partition은 복구됐지만 운영 tenant health·WebSocket·partition janitor가 계속 정상인지 별도 모니터링이 필요하다.
- 익명 sign-in은 운영에서 비활성화되어 있으므로 운영 smoke는 임시 확인 사용자와 service-role 기반 정리 권한이 필요했다. 앱 사용자 흐름 자체를 익명 인증으로 가정해서는 안 된다.
- Stage 2의 local current-day partition guard는 누락을 탐지하지만 hosted Realtime을 자동 복구하지 않는다.

## 다음 단계 영향

- Stage 4에서 Stage 1~3 보고서와 Issue #118 수용 기준을 대조한다.
- 전체 `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm supabase:verify -- -p ttscore-supabase-118`를 다시 실행하고, 운영 partition·저장·Broadcast 결과와 clean 상태를 한 묶음으로 확인한다.
- Stage 4에서도 실행하지 못한 검증은 성공으로 표시하지 않고 검증 한계로 분리한다.

## 승인 요청

- Stage 3의 운영 Realtime 복구, 합성 경기방 저장·private Broadcast 스모크, migration/dry-run 및 port 10118 검증 결과를 승인해 주십시오.
- 승인되면 Stage 4 통합 검증과 최종 보고 인계로 진행합니다.
