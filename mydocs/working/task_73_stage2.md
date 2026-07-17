# Task #73 Stage 2 완료 보고서 — 저장 row codec과 설정별 도메인 union 구현

GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)
구현계획서: [`task_73_impl.md`](../plans/task_73_impl.md)
Stage: 2

## 단계 목적

저장 version과 legacy shape를 경기방 도메인에서 제거하고, 승인된 5개 metadata column과 JSONB aggregate를 분리하는 row codec을 구현한다. `matchFormat`·point rule, `scoreMode`, handicap enabled state, room phase, match status와 detailed/winner-only 결과를 원자적인 union으로 만들고 v1/v2 legacy row와 v3 canonical row를 같은 domain 의미로 변환한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-document-codec.ts` | typed metadata와 JSONB를 분리한 v1/v2/v3 decoder, v3 writer, legacy 정규화와 unknown-field merge를 구현했다. |
| `src/domain/room-document.ts` | 저장 version과 codec 책임을 제거하고 score mode·phase·status별 strict domain union과 의미 검증만 남겼다. |
| `src/domain/tournament-types.ts`, `src/domain/tournament-rules.ts`, `src/domain/tournament.ts` | detailed/winner-only 결과 union, 독립 point rule과 format 파생 세트 수 API를 정의·export했다. |
| `src/domain/room-types.ts`, `src/domain/room-handicap.ts`, `src/domain/room-model.ts` | handicap을 disabled/enabled union으로 바꾸고 disabled variant의 formula/max를 제거했다. |
| `tests/room-document.test.ts` | v1/v2/v3, metadata 분리, winner-only 정규화, unknown 보존, 모순 거부와 generic error를 검증한다. |
| `tests/tournament.test.ts`, `tests/room-model.test.ts`, `tests/room-handicap.test.ts` | format/point rule 원자성 및 disabled handicap 무필드 회귀를 추가했다. |
| `mydocs/orders/20260718.md` | Stage 2 완료 보고 후 Stage 3 승인 대기로 갱신했다. |
| `mydocs/working/task_73_stage2.md` | Stage 2 구현·검증·잔여 전환 범위를 기록했다. |

## canonical 계약 결과

- domain `RoomDocument`에는 `schemaVersion`이 없고 저장 version은 codec metadata에만 존재한다.
- v3 metadata는 `schemaVersion`, `name`, `phase`, `scoreMode`, `handicapEnabled`의 5개 값이다.
- v3 JSONB에는 `settings`, `members`, `matches`와 unknown 확장 field만 둔다.
- `settings`에는 `matchFormat`, `{ targetPoints, winBy }` point rule과 enabled일 때만 존재하는 `{ formula, maxHandicap }` handicap 세부 객체를 둔다.
- `bestOfSets`는 `matchFormat`에서 파생하고 canonical 원본에는 저장하지 않는다.
- detailed result는 `{ playerAScore, playerBScore }`, winner-only result는 `{ winner }`이며 필드를 혼합할 수 없다. draft도 mode별 union이다.
- room은 `phase`, match는 `status`별 variant로 검증하며 setup의 대진, scheduled의 draft/sets, in-progress의 sets, final의 draft를 거부한다.
- legacy `{ playerAScore: 0, playerBScore: 0, winner }`는 `{ winner }`로 decode되고 다음 v3 write에서 점수 field가 제거된다.

## codec·보안 결정

- row metadata와 JSONB를 서로 독립적으로 whitelist 검증하고 v1/v2의 backfilled 5개 metadata가 legacy JSON 값과 일치하지 않으면 거부한다.
- v3는 5개 metadata의 JSONB 중복을 거부해 column/JSONB 이중 SOT를 막는다.
- object 위치에 배열을 허용하지 않으며 metadata와 domain schema는 strict parsing을 사용한다.
- codec 오류는 원문 payload나 Zod issue를 노출하지 않고 `저장된 경기방 데이터를 읽을 수 없습니다.`로 통일한다.
- decoder는 raw JSONB를 복제한 뒤 unknown 보존 source로 반환해 호출 후 입력 객체 변경이 writer에 주입되지 않게 한다.
- writer는 객체별 known key를 완전히 소유하고 root/settings/member/match/player/draft/set의 unknown key만 보존한다. variant 전환 시 legacy 점수나 금지된 known key가 되살아나지 않는다.
- disabled handicap은 legacy formula/max를 domain으로 올리지 않으며 v3 JSONB에 handicap 세부 객체를 쓰지 않는다.

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 참가자·대진 UUID, round/sequence, player snapshot과 기존 경기 의미 검증은 유지했다. 저장 parser/writer export는 새 codec으로 이동했고 기존 application·event·snapshot 소비자의 연결은 구현계획에 따라 Stage 3에서 수행한다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts
node --env-file-if-exists=.env --test tests/tournament.test.ts tests/room-model.test.ts tests/room-handicap.test.ts
pnpm lint
git diff --check
```

결과:

- OK — codec 전용 테스트 10개가 모두 통과했다.
- OK — tournament·room model·handicap 테스트 48개가 모두 통과했다.
- OK — Biome가 203개 파일을 검사했고 오류나 자동 수정이 없었다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 추가 진단 — `pnpm exec tsc --noEmit` 결과를 Stage 2 소유 파일로 필터링했을 때 오류는 0개다.

## 잔여 위험

- 전체 TypeScript no-emit은 새 union을 아직 좁히지 않은 Stage 3의 event/application/snapshot과 Stage 4의 계산·화면 소비자 때문에 실패한다. 구현계획에 배정된 전환 범위이며 Stage 2 파일 자체 오류는 없다.
- `roomDocumentHandicapSchema`가 object에서 union으로 바뀌어 기존 Realtime schema의 `.shape` 재사용은 Stage 3에서 교체해야 한다.
- 기존 application service와 Supabase adapter는 아직 새 codec 및 Stage 1 RPC signature를 사용하지 않는다. Stage 3 전까지 중간 산출물을 배포하지 않는다.
- 실제 PostgreSQL v1/v2 row decode와 v3 저장 round-trip은 Stage 5 로컬 Supabase 통합 검증에 남아 있다.

## 다음 단계 영향

- Stage 3는 `RoomRecord`를 승인된 metadata 5개와 JSONB data로 분리하고 Supabase select/RPC parameter를 새 signature에 연결한다.
- application 조회·mutation은 `decodeStoredRoomDocument`의 document/source를 사용하고 `encodeStoredRoomDocument` 결과를 한 replace 호출로 저장해야 한다.
- Realtime schema는 raw storage schema의 `.shape`를 재사용하지 않고 canonical domain change schema를 명시적으로 구성한다.
- snapshot은 `scoreMode`, handicap union과 `phase`를 사용하고 저장 metadata/source를 client로 노출하지 않는다.
- Stage 4는 SetScore union을 소비하는 계산·화면 코드의 explicit narrowing을 이어받는다.

## 승인 요청

- Stage 2의 v1/v2/v3 codec, 원자 설정·결과 union, unknown-field 보존, 보안 검증과 테스트 결과를 승인하면 Stage 3 store·application·Realtime·snapshot 경계 전환으로 진행한다.
