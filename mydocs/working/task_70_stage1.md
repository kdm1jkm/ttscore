# 단계 보고서

GitHub Issue: [#70](https://github.com/kdm1jkm/ttscore/issues/70)

구현계획서: [`task_70_impl.md`](../plans/task_70_impl.md)

Stage: 1

## 단계 목적

참가자 도메인과 저장 codec의 계약을 동명이인 허용 및 선택적 소속 정보 요구사항에 맞게 정리한다. 기존 UUIDv7 내부 식별자와 참가자 스냅샷 구조는 유지하고, 참가자 이름 중복 검증만 제거하며 `affiliation`을 선택 필드로 추가한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-document.ts` | 참가자 `affiliation` 선택 필드를 추가하고 이름 중복 검증을 제거했다. UUID 중복 검증은 유지했다. |
| `src/domain/room-document-codec.ts` | v3 codec이 `affiliation`을 선택적으로 직렬화하고 기존 데이터 병합 시 정식 필드로 보존하도록 했다. |
| `src/domain/room-types.ts` | `MemberSnapshot`에 선택적 `affiliation`을 추가했다. |
| `tests/room-document.test.ts` | 소속 round-trip, 동명이인 UUID 구분, UUID 중복 거부를 검증하는 회귀 테스트를 추가했다. |
| `tests/room-events.test.ts` | 이벤트 참가자 snapshot의 선택적 소속 필드 계약을 반영했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 단계로 기존 참가자 UUID와 저장 데이터의 알 수 없는 필드 보존 동작은 유지했다. 기존 저장 데이터에 `affiliation`이 없어도 decode할 수 있으며, 값이 있는 경우에만 선택 필드로 round-trip된다. 참가자 이름 중복 제한만 제거하고 UUID 중복 제한은 유지했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts
pnpm lint
git diff --check
```

보조 검증:

```bash
node_modules/.bin/tsc.cmd --noEmit
node_modules/.bin/biome.cmd check src/domain/room-document.ts src/domain/room-document-codec.ts src/domain/room-types.ts tests/room-document.test.ts tests/room-events.test.ts
```

결과:

- OK: 도메인·이벤트 테스트 15건 통과, 실패 0건.
- OK: `pnpm lint`가 200개 파일을 검사하고 `No fixes applied`로 종료했다.
- OK: TypeScript `--noEmit` 검사가 통과했다.
- OK: 변경 파일 5개의 Biome 검사가 통과했다.
- OK: `git diff --check`가 통과했다.

## 잔여 위험

- 생성 화면과 생성 Server Action의 입력·저장 경로는 Stage 2에서 구현해야 한다.
- 조회·공유 UI에서 동명이인을 표시할 때 사용할 구분 정보는 Stage 3에서 반영해야 한다.

## 다음 단계 영향

- Stage 2는 이 단계에서 추가한 `MemberSnapshot.affiliation`과 codec 계약을 기준으로 생성 화면 및 Server Action을 연결한다.
- Stage 3는 도메인 검증에서 허용된 동명이인을 조회·공유 화면에서도 막지 않도록 UI 표시와 관련 테스트를 갱신한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
