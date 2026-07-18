# Task #71 Stage 1 완료 보고서 — 다음 세트 진행 조건 모델링

GitHub Issue: [#71](https://github.com/kdm1jkm/ttscore/issues/71)
구현계획서: [`task_71_impl.md`](../plans/task_71_impl.md)
Stage: 1

## 단계 목적

점수 입력 UI와 독립된 순수 함수에서 `다음 세트` 활성 가능 여부와 목표 인덱스를 계산한다. 정상 세트 종료에는 다음 인덱스를 반환하고, 불완전·무효 점수, 과거 완료 세트 수정, 이후 세트 입력 존재와 경기 승패 확정에는 `null`을 반환해 Stage 2의 항상 표시되는 하단 버튼이 안전하게 disabled 상태를 선택할 수 있게 한다.

소스 수정 전 Next.js 16.2.10 로컬 가이드 확인 게이트도 수행했다. Client Component의 상태·event handler 경계, `'use client'` 지시자, Tailwind 중심 스타일링과 접근성 검증 기준을 확인하고 이번 Stage의 판정 함수는 기존 비 UI 모델에 유지했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts` | `validSetWindow`를 재사용해 다음 세트 가능 인덱스 또는 `null`을 반환하는 `nextMatchInputSetIndex`를 추가했다. 양쪽 점수 실입력과 이후 입력 부재도 별도로 확인한다. |
| `tests/match-input-sets-model.test.ts` | 정상·듀스 종료, 빈 다음 슬롯, 불완전·무효·부분 점수, 과거 세트 수정, 이후 진행과 경기 승패 확정 경계를 4개 테스트로 추가했다. |
| `mydocs/orders/20260718.md` | Task #71 상태를 Stage 1 완료·승인 대기로 갱신했다. |
| `mydocs/working/task_71_stage1.md` | Stage 1 구현, 검증, 보정 과정과 다음 Stage 전달 사항을 기록했다. |

확인한 Next.js 로컬 가이드:

- `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`
- `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-client.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`
- `node_modules/next/dist/docs/03-architecture/accessibility.md`

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 기존 `initialMatchInputState`, `clampActiveSetIndex`, 서버 저장, `activeDraftSetIndex`, Realtime snapshot과 `useMatchInputSets` 동작은 변경하지 않았다. 새 함수는 기존 도메인 `validSetWindow`의 완료 prefix와 경기 완료 판정을 소비하되, 상세점수 입력 화면에서 부분 점수가 0으로 정규화돼 완료처럼 보이지 않도록 양쪽 점수가 실제 존재하는지 추가 확인한다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/match-input-sets-model.test.ts tests/match-input-draft.test.ts tests/room-scoring.test.ts
pnpm lint
rg -n "nextMatchInputSetIndex|validSetWindow" src tests
git diff --check
```

결과:

- OK — `match-input-sets-model`, `match-input-draft`, `room-scoring` 관련 테스트 22개가 모두 통과했다.
- OK — 정상 종료와 12:10 듀스 종료는 다음 인덱스를 반환하고, 10:9 불완전 점수, 17:13 무효 점수, 한쪽만 입력된 점수와 빈 점수는 `null`을 반환했다.
- OK — 과거 완료 세트 선택, 다음 세트 부분 입력과 한 선수가 필요한 세트 승수를 달성한 경기는 `null`을 반환했다.
- OK — `pnpm lint`가 200개 파일을 검사하고 오류나 수정 없이 통과했다.
- OK — `rg`로 새 판정 함수가 입력 세트 모델과 대상 테스트에만 추가되고 기존 `validSetWindow`를 직접 재사용함을 확인했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — 최초 테스트에서 `{ playerAScore: 11 }`이 도메인 정규화 과정에서 11:0으로 해석되는 경계를 발견했다. 양쪽 점수 실입력 조건을 추가한 뒤 재실행해 통과했다.
- 참고 — `.env`가 없어 Node가 환경 파일 없이 계속한다는 안내를 출력했지만 순수 단위 테스트에는 환경값이 필요하지 않았다.
- 참고 — 샌드박스 안의 `pnpm lint`는 pnpm 상태 DB 접근으로 제한 시간에 걸렸고 직접 Biome 검사는 같은 포맷 오류를 정상 검출했다. 포맷을 보정한 뒤 승인된 정상 권한으로 `pnpm lint`를 다시 실행해 통과했다.

## 잔여 위험

- Stage 1은 활성 가능 여부만 계산하며 버튼 위치, disabled·강조 표현과 클릭 연결은 아직 구현하지 않았다.
- `validSetWindow`는 공용 도메인 정규화 계약을 유지한다. 상세점수 화면의 양쪽 실입력 보강 조건을 Stage 2에서 우회하거나 중복 구현하지 않아야 한다.
- 브라우저에서 저장 응답 직후 활성 상태 전환과 완료 점수 재선택 동작은 Stage 3 수동 검증이 필요하다.

## 다음 단계 영향

- Stage 2는 `nextMatchInputSetIndex({ activeSetIndex, scoringRule, sets })` 결과가 `null`인지에 따라 하단 `다음 세트` 버튼의 disabled·중립 상태와 활성·주 강조 상태를 선택한다.
- 버튼은 결과와 무관하게 항상 렌더링하고, 활성일 때만 반환된 인덱스로 기존 `goToSet`을 호출한다.
- 상단은 세트 간 자유 이동만 담당하고 좌우 교체·돌아가기·전체화면과 `다음 세트`는 하단 레이아웃 행으로 옮긴다.
- Stage 2는 서버 저장, Realtime과 `validSetWindow`를 변경하지 않는다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 점수 조작과 하단 다음 세트 UI 개선으로 진행한다.
