# 단계 보고서 — Stage 5 통합 검증과 게시 준비

GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)
구현계획서: [`task_207_impl.md`](../plans/task_207_impl.md)
Stage: 5

## 단계 목적

Stage 1~4의 구현·증거를 공식 architecture와 최종 결과보고서에 연결하고, exact final
diff에서 full verify와 5-lane post-implementation review를 수행한다. reviewer blocker는
같은 Stage 안에서 RED→GREEN으로 고정한 뒤 dedicated review worktree에서 재검토한다.

최종 문서·review·검증이 green인 commit만 `publish/task207`로 게시하고 main 대상 Open
PR을 만든다. PR은 merge하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | Room budget·same-revision convergence·highest response gate, Event deadline·Auth·single-channel aggregate·250ms dirty fallback을 공식 계약으로 반영 |
| `src/app/_resources/event-competition-realtime-client.ts` | timed-out 또는 exhausted active Auth flight를 exact client/flight identity로 evict해 retry·resume가 새 Auth operation을 시작 |
| `src/app/_resources/event-competition-realtime.tsx` | snapshot·aggregate key 하나만 React completion signal로 사용하고 duplicate completion effect 제거 |
| `tests/domain/event/realtime-lifecycle.test.ts` | never-settling Auth가 retry와 exhaustion resume에서 새 flight로 교체되는 RED→GREEN |
| `tests/domain/event/realtime.test.ts` | component `snapshotReceived()` completion callsite가 하나인지 고정 |
| `mydocs/working/task_207_stage4.md` | 최종 review correction 뒤 current refresh completion 계약으로 보정 |
| `mydocs/working/task_207_stage5.md` | final verify·review·blocker fix·게시 준비 기록 |
| `mydocs/report/task_207_report.md` | 전체 변경, 정량 비교, 수용 기준, 잔여 위험, PR 승인 요청 |

## 본문 변경 정도 / 본문 무손실 여부

- 공식 architecture의 기존 Postgres SOT·private topic·polling recovery·bearer-capability
  설명을 유지하고 Task #207에서 실제 증명한 계약만 추가했다.
- Stage 4 보고서의 RED·partial·GREEN 수치는 보존했다. 최종 code review로 transition
  completion effect를 제거한 사실만 current-contract 설명에 보정했다.
- final report는 수행·구현 계획, Stage 1~4, raw evidence의 값을 복제하지 않고
  acceptance 결과와 링크 중심으로 요약했다.
- 제품 UI copy, schema, migration, RLS는 Stage 5에서 변경하지 않았다.

## 검증 결과

### 최종 자동 검증

실행 명령:

```bash
pnpm verify
```

결과:

- OK — exit 0
- OK — repository lint
- OK — full coverage threshold
- OK — core coverage threshold
- OK — TypeScript
- OK — Next.js 16.2.10 production build
- OK — static pages 12/12

Stage 3 local Supabase와 Stage 4 browser evidence는 이미 cleanup된 raw artifact와 committed
Stage 보고서로 재검증했다.

### post-implementation review 1차

dedicated detached worktree:

```text
/tmp/ttscore-task207-review
HEAD 228456aa
locked: review:task207
```

| Lane | 1차 결과 | 내용 |
|---|---|---|
| 목표·제약 | FAIL | 기술 기준은 모두 달성, Stage 5·최종 보고서와 PR이 아직 없어 delivery 미완료 |
| 코드 품질 | FAIL | hung Auth flight 재사용, duplicate refresh completion effect 2건 |
| 보안 | PASS | Auth/RLS/secret/routing/strict parse/IDOR/diagnostic/client publish/DB separation blocker 0 |
| 실행 QA | PASS | independent 135/135, lint, typecheck, build, evidence JSON 재계산, visual·cleanup blocker 0 |
| context/history | FAIL | Task #42/#118 정합성 PASS, Stage 5·최종 보고서와 PR 부재 |

provider-limit로 실패한 최초 QA lane은 replacement deep reviewer로 다시 실행해 PASS를
받았다.

### reviewer blocker RED

1. never-settling Auth flight
   - timeout 뒤 retry가 같은 cached promise를 재사용
   - RED: retry `getSession` call actual 1, expected 2
   - exhaustion resume도 active flight를 evict하지 못함
2. duplicate refresh completion
   - snapshotKey effect가 dirty trailing B를 시작한 직후
     `refreshPending=false` effect가 B를 즉시 완료 처리
   - RED: component `snapshotReceived()` callsites actual 2, expected 1

근거:

- `/tmp/ttscore-task207-evidence/stage5/reviewer-blockers-red.log`

### reviewer blocker GREEN

- Auth flight를 subscription generation과 함께 추적한다.
- attempt timeout, exhaustion, dispose가 current client/flight identity만 WeakMap에서
  evict한다.
- 오래된 promise settle은 identity check 때문에 새 flight를 삭제하지 않는다.
- snapshot·aggregate key effect 하나만 refresh controller completion을 알린다.
- unchanged refresh는 250ms dirty fallback으로 bounded trailing을 유지한다.

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/domain/event/realtime-lifecycle.test.ts \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-refresh-controller.test.ts
pnpm exec tsc --noEmit
```

결과:

- OK — tests 27, pass 27, fail 0, skipped 0
- OK — TypeScript
- OK — Biome
- OK — `git diff --check`
- 근거: `/tmp/ttscore-task207-evidence/stage5/reviewer-blockers-green.log`

### security/goal delta blocker RED→GREEN

1차 code blocker fix 뒤 security·goal re-review에서 cross-subscription race를 추가로 찾았다.

- RED — A·B가 Auth flight를 공유하는 동안 A를 dispose하면 WeakMap flight를 삭제해
  C가 두 번째 `getSession`을 시작했다. actual 2, expected 1.
- 위험 — 삭제된 old flight가 늦게 `setAuth`를 끝내 replacement token을 덮을 수 있다.
- GREEN — flight에 waiter count와 invalidation state를 둔다. subscription cleanup은 자기
  waiter만 release하고 마지막 waiter일 때만 flight를 invalidate한다.
- GREEN — per-client desired-token drain이 `setAuth`를 직렬화한다. 새 token이 pending 중
  추가되면 이전 call이 끝난 뒤 가장 최신 desired token만 이어서 적용한다.
- GREEN — timeout은 remaining waiter와 무관하게 future caller용 WeakMap entry를
  invalidate하고, 기존 waiter는 old reference를 정리할 때까지 보유한다.
- GREEN — disposal-sharing, staggered timeout, retry/resume replacement,
  serialized token ordering tests를 추가했다.

결과:

- lifecycle tests 16/16
- TypeScript exit 0
- 근거:
  - `/tmp/ttscore-task207-evidence/stage5/shared-flight-red.log`
  - `/tmp/ttscore-task207-evidence/stage5/shared-flight-green.log`

### review 재검토 gate

Stage 5·최종 보고서가 포함된 candidate commit에서 동일 goal·code·security·QA·context
reviewer에게 delta 재검토를 요청한다. criterion blocker가 0이고 모든 유효 lane이 PASS인
상태만 최종 보고서 commit과 PR 게시로 진행한다.

최종 review candidate:

```text
d13bdb2f5c9d7c7c01995291c401401c5b927f44
```

| Lane | 최종 결과 | 핵심 근거 |
|---|---|---|
| 목표·제약 | PASS | 모든 기술 기준, reports, exact base/scope, `pnpm verify`와 publication readiness 확인 |
| 코드 품질·concurrency | PASS | refcount, staggered timeout, desired-token queue, single completion signal interleaving 검토 |
| 보안 | PASS | Auth lifecycle, private RLS, secret, strict payload, owner routing, abortable lookup, client denial, DB separation 확인 |
| 실행 QA | PASS | Event tests 30/30, lint, typecheck, exact scope, browser hashes·metrics·cleanup 재검증 |
| context/history | PASS | Task #42/#118, Korean 위치, architecture, implementation candidate scope, PR behavior 정합성 확인 |

추가 검증:

- fresh concurrency/code gate: PASS
- fresh security gate: change-specific tests 80/80
- fresh goal/package gate: focused 37/37, `pnpm verify` 576 tests
- replacement QA gate: 30/30
- context gate: unexpected paths 0
- visual reviewers: PASS/GOOD, blocker 0

provider-limit로 실패한 reviewer lane은 최종 verdict에 포함하지 않았고, 같은 역할의
replacement reviewer PASS만 유효 evidence로 사용했다.

### base-to-HEAD scope inventory

- base: `9406ee7c724b13093de41d88ae43292dee77d4e1`
- implementation candidate: `c673eba03c44c6a0028082b54fefc10c1aee46e1`
- merge-base: base와 동일
- changed files 42
- added 4,349 / deleted 353
- 예상 밖 경로 0
- origin/main merge·rebase·squash·unrelated revert 없음
- 근거: `/tmp/ttscore-task207-evidence/stage5/scope-inventory.log`
- 이후 review verdict만 기록하는 docs-only final report commit은 이 implementation
  candidate 정량 경계에서 제외한다.

## 잔여 위험

- local browser·Supabase evidence는 cleanup돼 raw drivers·JSON·screenshots로 review했다.
  hosted WAN 실행은 하지 않았다.
- 250ms fallback은 slow in-flight RSC와 trailing request를 겹치게 할 수 있으나 dirty
  coalescing이 추가 event를 하나로 제한하며 browser aggregate latency는 46.8/47.3ms였다.
- best-effort Broadcast 유실 시 polling recovery가 남는다.
- Issue/PR completion은 이 Stage report 이후 publish 절차에서 확인한다.

## 다음 단계 영향

- 최종 5-lane review PASS를 final report에 반영했다.
- final commit 뒤 `git status --short`가 비어 있는지 확인하고 `git fetch origin`을
  실행한다.
- 최초 게시 전 `pnpm verify`를 exact final commit에서 다시 실행한다.
- `local/task207:publish/task207`을 push하고 `Closes #207`이 포함된 main 대상 Open PR을
  생성한다.
- PR의 head SHA, base/head branch, closingIssuesReferences를 확인하고 merge하지 않는다.

## 승인 요청

- Stage 5 architecture·review blocker RED→GREEN·full verify 결과를 승인하면 same-reviewer
  재검토와 최종 보고서·Open PR 게시를 진행한다.
