# Task #34 Stage 1 완료 보고서 — 빈 점수 드래프트 모델과 저장 결정 정비

GitHub Issue: [#34](https://github.com/kdm1jkm/ttscore/issues/34)
구현계획서: [task_34_impl.md](../plans/task_34_impl.md)
Stage: 1

## 단계 목적

상세 점수 드래프트에서 미입력과 숫자 `0`을 별도로 저장·전달할 수 있게 한다. 확정 결과의 `SetScore` 계약은 유지하고, 부분 입력이 유효한 세트나 최종 결과로 오인되지 않게 저장 결정을 분리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-scoring.ts` | 선택적 `DraftSetScore`, 명시적 삭제(`score: null`), 빈 값 정규화, 부분 세트 보호와 드래프트 입력 판별을 추가했다. |
| `src/domain/room-document.ts`, `src/domain/room-types.ts`, `src/domain/room-match-draft-snapshot.ts` | 드래프트 문서·스냅샷만 선택적 점수를 허용하고 확정 세트 스키마는 유지했다. |
| `src/domain/room-match-draft-decision.ts`, `src/domain/room-standings.ts` | 실제 입력이 하나라도 있는 드래프트만 유지하고, 확정·순위 계산에는 완전한 세트만 전달하게 했다. |
| `src/server/room-application-service.ts`, `src/app/actions/room-match-input.ts` | 점수 삭제 요청을 보존하고 마지막 입력 삭제 시 `clear` 이벤트·상태 전환으로 드래프트를 제거하게 했다. |
| `src/app/r/[roomCode]/room-match-utils.ts` 및 입력 화면 호환 어댑터 | Stage 3 전까지 기존 숫자형 화면을 유지하도록 선택적 드래프트를 `SetScore`로 투영했다. |
| `tests/room-*.test.ts` | 빈 값, `0`, 부분 세트, 삭제, 스냅샷, CAS 재시도, 입력 경계와 호환 뷰를 검증했다. |
| `mydocs/plans/task_34.md`, `mydocs/plans/task_34_impl.md` | 빌드 유지를 위한 호환 어댑터의 파일 경계와 Stage 1 검증 명령을 반영했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 확정 결과의 필수 숫자 `SetScore`, 승자 전용 입력, 기존 숫자 드래프트의 읽기 호환성은 보존했다. 진행 중 드래프트에만 선택적 점수를 허용하며, 기존 화면은 Stage 3까지 호환 어댑터를 통해 기존 숫자 표시를 유지한다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-scoring.test.ts tests/room-match-draft-decision.test.ts tests/room-match-draft-snapshot.test.ts tests/room-application-service.test.ts tests/room-match-input.test.ts tests/room-match-display.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 대상 테스트 32건이 모두 통과했다. 빈 값·`0`·부분 세트·명시적 삭제·CAS 재시도·호환 투영을 확인했다.
- OK — `pnpm lint`가 193개 파일을 경고 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 추가 확인 OK — `pnpm build`가 Next.js 16.2.10 TypeScript 검사와 프로덕션 빌드를 통과했다.

## 잔여 위험

- Stage 3 전에는 호환 어댑터가 선택적 점수를 기존 숫자형 뷰로 투영하므로, 입력 화면의 빈 표기와 키패드 삭제 조작은 아직 제공하지 않는다.
- 현재 기존 숫자 드래프트는 명시 입력으로 읽는다. 과거 데이터의 `0` 입력 의도를 새 빈 값으로 재해석하지 않으므로 데이터 마이그레이션은 필요하지 않다.

## 다음 단계 영향

- Stage 2는 `NumberKeypadCore`와 `NumberKeypadDialog`의 표현·조작 책임만 구현한다. 드래프트의 빈 값·범위 제한·저장 정책을 Core에 넣지 않는다.
- Stage 3에서 상세 점수 Variation이 선택적 드래프트를 직접 사용하도록 호환 어댑터를 대체하고, 참가자 수준·세트 수정 Variation은 기존 정책을 유지한 채 Core를 사용한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 숫자 키패드 Core와 공통 다이얼로그 Variation 구축으로 진행한다.
