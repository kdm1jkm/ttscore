# Task #196 Stage 2 완료보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)
구현계획서: [`task_196_impl.md`](../plans/task_196_impl.md)
Stage: 2

## 단계 목적

평면 접두사로 구분되던 순수 도메인 파일을 사람이 제품 리소스로 바로 찾을 수 있는 디렉터리로 재편하고, `src/lib`에서 특정 제품·화면이 소유하는 코드를 실제 소유 위치로 옮긴다. UI JSX와 Tailwind 표현은 변경하지 않고 import와 모듈 소유권만 정리했다.

## 산출물

| 파일/디렉터리 | 변경 요약 |
|---|---|
| `src/domain/room/**` | Room aggregate, document/codec, event, handicap, member, match draft, schedule, scoring과 standings를 한 리소스 아래로 이동했다. |
| `src/domain/match/**` | match format, score/rule/set/result/serve/standing처럼 독립적인 탁구 경기 규칙을 분리했다. |
| `src/domain/competition/**` | Competition document, tree, advancement, room plan과 DSL 하위 계층을 만들었다. |
| `src/domain/event/**` | Event document, event와 competition realtime 계약을 모았다. |
| `src/domain/resource/ownership.ts` | Room/Event/Competition이 실제 공유하는 ownership 계약만 별도 공용 리소스로 유지했다. |
| `src/components/ttscore/match-format-options.ts` | match format의 화면 label만 제품 UI 소유 위치로 이동했다. |
| `src/components/ttscore/theme-preferences.ts` | 전역 theme 제품 동작을 범용 lib에서 제품 UI 계층으로 이동했다. |
| `src/components/ui/number-keypad-model.ts` | 숫자 keypad의 표현 입력 모델을 primitive 가까이 이동했다. |
| `src/app/r/[roomCode]/_room/{share-url,sort-modes,view-preferences}.ts` | 경기방 화면에만 의미가 있는 URL·정렬·선호 모델을 route-local 위치로 이동했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/use-scoreboard-fullscreen.ts` | 단일 route에서만 쓰는 fullscreen hook을 사용 위치로 이동했다. |
| 관련 `src/**`, `tests/**` | 이동한 모듈의 직접 import와 source-path 검증 문자열을 실제 소유 경로로 갱신했다. |
| `mydocs/working/task_196_stage2.md` | 소유권 결정과 검증 결과를 기록했다. |

### 핵심 소유권 결정

- 기존 `tournament.ts` facade barrel을 삭제했다. 소비자는 `match/rules`, `match/scoring`, `match/set-window`, `match/standings`, `room/schedule`처럼 실제 책임을 직접 import한다.
- `MatchFormat` 값·타입·guard·기본값은 `domain/match/format.ts`가 소유한다. 한국어 label 배열만 `components/ttscore/match-format-options.ts`가 소유한다.
- 기존 `tournament-round-robin*`은 Room이 생성하는 내부 일정이므로 `domain/room/schedule`에 두고, 독립적인 set/score/serve 규칙은 `domain/match`에 뒀다.
- `score-value` clamp는 Room domain에서도 사용하므로 UI가 아니라 `domain/match/score-value.ts`에 뒀다.
- `src/lib`에는 `copy-text`, `id-index`, `json`, `numbers`, `type-guards`, `uuid-v7`, class merge와 현재 Stage 6 이동 예정인 browser Supabase 조합만 남았다. `supabase-browser.ts`는 Event/Room client infrastructure 재편과 함께 Stage 6의 `_resources`에서 처리한다.

## 본문 변경 정도 / 본문 무손실 여부

도메인 함수의 계산, 입력·출력 타입, 에러 문구와 저장 계약은 변경하지 않았다. 기존 facade export를 실제 소유 모듈 import로 바꿨고, `MatchFormat`의 값·guard와 UI label을 분리했다. UI JSX, Tailwind class, DOM과 client entry point는 보존했다.

## 검증 결과

실행 명령:

```powershell
pnpm exec tsc --noEmit
node --env-file-if-exists=.env --test "tests/domain/match/*.test.ts" "tests/domain/room/*.test.ts"
node --env-file-if-exists=.env --test tests/competition-advancement.test.ts tests/competition-document.test.ts tests/competition-dsl-compiler.test.ts tests/competition-dsl-prompt.test.ts tests/competition-dsl-schema.test.ts tests/competition-dsl-semantic.test.ts tests/competition-dsl-templates.test.ts tests/competition-room-plan.test.ts tests/competition-tree.test.ts tests/event-competition-realtime.test.ts tests/event-document.test.ts tests/table-tennis-serve.test.ts tests/room-tournament.test.ts tests/domain/tournament/tournament.test.ts
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
pnpm lint
pnpm test
git diff --check
```

결과:

- OK — TypeScript `--noEmit` 검사가 통과했다.
- OK — domain/match와 domain/room targeted 184개 테스트가 모두 통과했다.
- OK — Competition/Event/serve/schedule targeted 테스트가 모두 통과했다.
- OK — architecture/client boundary 8개 테스트가 모두 통과했다.
- OK — 전체 543개 테스트가 모두 통과했다.
- OK — Biome lint와 `git diff --check`가 통과했다.
- 중간 복구 — 최초 targeted 실행에서 삭제한 `tournament.ts` facade의 임시 이동 경로와 `score-value` 보정 경로가 테스트 import 17곳에 남은 사실을 확인했다. 실제 소유 모듈 import로 분해한 뒤 TypeScript와 동일 검증 전체를 재실행해 통과했다.

## 잔여 위험

- Stage 2는 테스트 파일 자체를 이동하지 않았으므로 `tests/domain/tournament`와 root의 Competition/Event 테스트 위치는 아직 최종 구조와 다르다. Stage 5에서 source 구조와 대응시킨다.
- `src/lib/supabase-browser.ts`는 범용 코드가 아니지만 Event/Room client infrastructure가 함께 이동하는 Stage 6 전까지 현재 위치를 유지한다.
- 일부 route-local 파일명에는 디렉터리 문맥과 중복되는 `room-` 접두사가 남아 있다. UI 전면 재편 시 컴포넌트 책임과 함께 판단한다.

## 다음 단계 영향

- Stage 3의 server/service/store/action import는 새 `domain/{room,match,competition,event}` 경로를 기준으로 이동한다.
- 기존 `src/server/data/supabase.ts`를 분리할 때 Room/Event/Competition store가 새 domain 경계를 역행하지 않도록 유지한다.
- Server Action source 문자열을 검사하는 UI 테스트는 Stage 3의 `_actions` 경로와 함께 갱신해야 한다.

## 승인 요청

- 작업지시자가 최종 결과보고서까지 연속 승인했으므로, Stage 2 커밋 후 구현계획서에 따라 Stage 3으로 진행한다.
