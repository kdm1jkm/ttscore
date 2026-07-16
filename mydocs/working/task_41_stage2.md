# Task #41 Stage 2 보고서

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)
구현계획서: [`task_41_impl.md`](../plans/task_41_impl.md)
Stage: 2

## 단계 목적

기존 `schemaVersion: 1` 문서를 읽어 최신 내부 표현으로 변환할 수 있는 호환 경계와, 안정 식별자 및 경기 의미를 보존하는 `schemaVersion: 2` 문서 스키마를 구현한다. 이 단계에서는 저장 서비스의 실제 읽기·쓰기 경로를 바꾸지 않고 스키마와 변환·직렬화 함수 및 단위 테스트만 준비한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-document.ts` | 기존 v1 공개 API를 유지하면서 v2 상태별 매치 스키마, v1→v2 변환, 이중 버전 읽기, v2 전용 직렬화 및 문서 간 의미 일관성 검증을 추가했다. |
| `tests/room-document.test.ts` | v1 호환 변환, v2 의미·UUID 보존, 이름을 값으로만 다루는 참가자 스냅샷, 엄격한 거부 규칙과 일반화된 오류를 검증하는 테스트 7건을 추가했다. |
| `mydocs/working/task_41_stage2.md` | Stage 2 구현 내용, 검증 결과, 잔여 위험과 다음 단계 인계 사항을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 `roomDocumentSchema`, `RoomDocument`, `parseRoomDocument`, `cloneRoomDocument`의 v1 동작은 그대로 유지해 현재 서비스 동작을 바꾸지 않았다.

새 v2 표현은 참가자 이름을 키로 사용하지 않고 `playerA`·`playerB` 값 안에 `memberId`, `displayName`, `skillLevel`을 함께 보존한다. 방·경기·참가자의 UUID와 `matchFormat`, `phase`, `roundIndex`, `sequenceIndex`, `status`, 세트 점수 및 진행 초안의 의미 필드는 유지했다. 상태에 맞지 않는 빈 `sets` 또는 `draft: null` 자리표시자만 생략한다.

보안 검토 기준에 따라 저장 JSON 경계는 허용 필드만 받는 엄격한 스키마로 구성했다. 알 수 없는 키, 버전 혼합, 참가자 스냅샷 불일치, 앱에서 만들 수 없는 상태·점수 조합을 거부하고 외부 오류 메시지에는 내부 검증 세부 사항을 노출하지 않는다. 비밀정보, 인증·인가, 직접 SQL 또는 Server Action 계약은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/room-document.test.ts
node --env-file-if-exists=.env --test tests/room-model.test.ts tests/room-match-draft-snapshot.test.ts
pnpm lint
node_modules\\.bin\\tsc.CMD --noEmit
git diff --check
```

결과:

- OK: 신규 문서 스키마 테스트 7건이 모두 통과했다.
- OK: 기존 방 모델 및 경기 초안 스냅샷 회귀 테스트 9건이 모두 통과했다.
- OK: Biome가 194개 파일을 검사했고 오류나 추가 수정이 없었다.
- OK: TypeScript 무출력 타입 검사가 통과했다.
- OK: `git diff --check`가 공백 오류를 발견하지 않았다.
- 참고: 최초 린트에서 신규 두 파일의 서식 및 import 순서만 지적되어 Biome 자동 정리를 적용한 뒤 최종 검증을 다시 통과했다.

## 잔여 위험

- 신규 `parseStoredRoomDocument`와 `serializeRoomDocument`는 아직 저장 서비스에 연결하지 않았다. 실제 읽기는 v1 공개 API를 계속 사용하며 Stage 3에서 서비스 경계를 전환해야 한다.
- 참가자 스냅샷 중복으로 인한 문서 크기 증가는 Stage 1에서 측정한 약 14.8% 수준이며, 안정 ID와 표시 의미를 함께 보존하기 위한 승인된 절충이다.
- v2 문서를 쓴 뒤 v1만 아는 이전 애플리케이션으로 되돌리면 읽지 못하므로 Stage 3의 배포·롤백 조건에 반영해야 한다.

## 다음 단계 영향

- Stage 3에서는 저장소 읽기 경계에 `parseStoredRoomDocument`를 연결하고, 쓰기 경계는 v2 최신 형식만 직렬화하도록 전환한다.
- 현재 서비스가 사용하는 v1 도메인 타입과 v2 저장 타입 사이의 투영 지점을 명확히 정해 기존 사용자 동작을 유지해야 한다.
- 서비스 통합 테스트에서 기존 v1 행 읽기, 수정 후 v2 저장, UUID·경기 의미 보존, 상태별 불필요 키 부재를 함께 검증해야 한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다.
