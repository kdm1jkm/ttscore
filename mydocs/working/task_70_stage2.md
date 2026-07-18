# 단계 보고서

GitHub Issue: [#70](https://github.com/kdm1jkm/ttscore/issues/70)

구현계획서: [`task_70_impl.md`](../plans/task_70_impl.md)

Stage: 2

## 단계 목적

참가자 생성의 서버 입력 경계와 application service, snapshot·realtime 경계를 동명이인 허용 및 선택적 소속 정보 요구사항에 맞게 연결한다. 기존 room code 검증, add-member rate limit, 편집 권한, CAS 재시도와 UUID 기반 참가자 조작은 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-rules.ts` | 소속 입력의 제어문자 제거, 공백 정리, 40자 제한, 빈 값 생략 규칙을 추가했다. |
| `src/domain/room-messages.ts` | 더 이상 사용하지 않는 동명이인 거부 메시지를 제거했다. |
| `src/app/actions/room-form.ts` | FormData에서 선택적 소속을 안전하게 읽는 parser를 추가했다. |
| `src/app/actions/rooms.ts` | 참가자 생성 action이 소속을 읽어 기존 검증·rate limit 경계를 거쳐 service로 전달하도록 했다. |
| `src/server/room-application-service.ts` | 이름 중복 검사를 제거하고 네 번째 선택 인자로 정규화된 소속을 저장하며 UUID로 참가자 조작을 계속 수행하도록 했다. |
| `src/server/room-snapshot-projector.ts` | 초기 room snapshot의 참가자에 선택적 소속을 전달하도록 했다. |
| `src/server/rooms.ts` | application service facade에 선택적 소속 인자를 연결했다. |
| `tests/room-application-service.test.ts` | 동명이인의 UUID 독립성, 소속 정규화·저장·snapshot 전달, 한 명의 이동·부수 변경·삭제 격리를 검증했다. |
| `tests/room-form.test.ts` | 미입력, 제어문자, 공백, 40자 초과 소속 입력을 검증했다. |
| `tests/room-live-model.test.ts` | `member.added` realtime reducer가 소속을 보존하는지 검증했다. |
| `tests/room-messages.test.ts` | 제거된 중복 이름 메시지 기대값을 정리했다. |
| `tests/room-realtime-mutations.test.ts` | member-added event가 정규화된 소속을 전달하는지 검증했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 단계로 저장 schemaVersion, Supabase metadata column·SQL schema, 기존 unknown member field 보존 정책은 변경하지 않았다. `affiliation`은 v3 JSONB member의 선택 필드로만 전달되며 빈 값은 저장하지 않는다. 동명이인은 서로 다른 UUID를 가진 독립 member로 처리되고, 삭제·이동·부수 업데이트·realtime reducer는 UUID를 기준으로 동작한다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-form.test.ts tests/room-live-model.test.ts tests/room-messages.test.ts tests/room-realtime-mutations.test.ts
pnpm lint
git diff --check
```

보조 검증:

```bash
node_modules/.bin/tsc.cmd --noEmit
node_modules/.bin/biome.cmd check src/domain/room-rules.ts src/domain/room-messages.ts src/app/actions/room-form.ts src/app/actions/rooms.ts src/server/rooms.ts src/server/room-application-service.ts src/server/room-snapshot-projector.ts tests/room-application-service.test.ts tests/room-form.test.ts tests/room-live-model.test.ts tests/room-messages.test.ts tests/room-realtime-mutations.test.ts
```

결과:

- OK: 지정 테스트 28건 통과, 실패 0건.
- OK: `pnpm lint`가 207개 파일을 검사하고 `No fixes applied`로 종료했다.
- OK: TypeScript `--noEmit` 검사가 통과했다.
- OK: 변경 파일 12개의 Biome 검사가 통과했다.
- OK: `git diff --check`가 통과했다.

## 잔여 위험

- 참가자 추가 input과 참가자 관리 표의 시각적 소속 표시, 모바일 반응형 조정은 Stage 3에서 구현해야 한다.
- v3 식별·소속 계약의 공식 문서 반영은 Stage 3에서 수행한다.

## 다음 단계 영향

- Stage 3 UI는 `MemberSnapshot.affiliation`이 있을 때만 소속을 보조 텍스트로 표시하고, 없을 때는 빈 표시를 만들지 않아야 한다.
- UI는 UUID를 사용자 표시 텍스트로 노출하지 않고 기존 배열 순서 기반 `#번호`를 동명이인 구분에 사용한다.
- Stage 3 공식 문서는 schemaVersion·SQL metadata column을 변경하지 않는 현재 구현 경계를 반영해야 한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다.
