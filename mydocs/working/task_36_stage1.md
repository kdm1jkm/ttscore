# Task #36 Stage 1 완료 보고서 — 공유 코드·접근 모델 구축

GitHub Issue: [#36](https://github.com/kdm1jkm/ttscore/issues/36)
구현계획서: [`task_36_impl.md`](../plans/task_36_impl.md)
Stage: 1

## 단계 목적

방 내부 식별자와 URL 공유 코드를 분리하고, 한 방에 편집용·읽기 전용 코드를 각각 발급·저장·해석하는 기반을 구축한다. 읽기 전용으로 조회한 스냅샷이 편집 코드를 직렬화하지 않도록 권한·현재 URL 코드·공통 실시간 키의 책임을 분리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-access.ts` | `edit`·`view` 접근 모드와 쓰기 가능 여부 판별을 정의했다. |
| `src/domain/room-types.ts` | 방 스냅샷에 현재 접근 권한과 공유 코드와 분리된 실시간 키를 추가했다. |
| `src/server/ids.ts` | UUIDv7 base64url 공유 코드 형식 검증 함수를 추가했다. |
| `src/server/room-document-store.ts` | 접근 코드 레코드·생성 입력·코드 충돌 오류와 코드 조회 인터페이스를 정의했다. |
| `src/server/data/supabase.ts` | 코드 조회와 서버 전용 생성 RPC 호출을 구현했다. |
| `src/server/room-application-service.ts` | 서로 다른 편집·읽기 전용 코드 발급, 충돌 재시도, 코드 기반 방 조회를 구현했다. |
| `src/server/room-snapshot-projector.ts` | 요청한 코드와 권한만 스냅샷에 투영하도록 변경했다. |
| `supabase/schema.sql` | 전역 고유 접근 코드 테이블, RLS·권한 회수, 원자적 방·코드 생성 RPC를 추가했다. |
| `tests/ids.test.ts`, `tests/room-access.test.ts`, `tests/room-application-service.test.ts`, `tests/supabase-schema.test.ts` | 코드 형식, 권한 모드, 코드 분리·비노출·충돌 재시도, 스키마 권한을 검증했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 문서 본문을 재작성하지 않았다. 기존 편집 URL로 생성·조회·변경하는 서비스 흐름은 유지하되, 이제 URL 코드는 내부 방 ID가 아니라 접근 코드 테이블을 통해 방과 권한을 해석한다. 읽기 전용 스냅샷에는 편집 코드 또는 편집 URL을 포함하지 않는다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-access.test.ts tests/room-application-service.test.ts tests/supabase-schema.test.ts
pnpm test
pnpm exec tsc --noEmit
git diff --check
```

결과:

- OK — Stage 1 계획 검증 14개가 모두 통과했다. 편집·읽기 전용 코드의 동일 방 해석, 읽기 전용 스냅샷의 편집 코드 비노출, 잘못된 코드의 저장소 조회 전 거부, 코드 충돌 재시도를 확인했다.
- OK — `pnpm test` 165개가 모두 통과했다. 최초 실행은 worktree 의존성 부재로 실패했고, `pnpm install --offline --frozen-lockfile`로 잠긴 의존성을 복원한 뒤 재실행해 통과했다.
- OK — `pnpm exec tsc --noEmit`이 경고 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 읽기 전용 코드는 현재 조회 권한만 구분한다. 모든 서버 변경 경로의 쓰기 거부는 Stage 2에서 적용하기 전까지 완료되지 않았다.
- 스냅샷의 공통 실시간 키는 준비됐지만, 발행·구독·재검증을 그 키로 통일하는 변경은 Stage 2와 Stage 3에 남아 있다.
- 이번 범위는 기존 운영 데이터의 접근 코드 마이그레이션을 제외한다. 이미 존재하는 테이블에 새 구조를 적용하는 운영 절차는 별도 승인 없이는 수행하지 않는다.

## 다음 단계 영향

- Stage 2는 모든 변경 서비스와 서버 액션이 접근 코드를 해석한 뒤 `edit` 권한만 통과시키도록 공통 쓰기 경계를 추가해야 한다.
- 변경 성공 시 두 공유 URL의 재검증과 공통 실시간 키 발행을 연결하고, 거부된 읽기 전용 요청이 저장·revision·발행·요청 제한을 전혀 소모하지 않는지 테스트해야 한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 — 서버 쓰기 권한 강제를 진행한다.
