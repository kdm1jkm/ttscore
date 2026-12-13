# Tasks: 고를 수 없는 경기 순서 후보 숨김

**Input**: Design documents from `/specs/002-hide-empty-order-candidates/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, quickstart.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2)
- Include exact file paths in descriptions

Setup과 Foundational 단계는 없다. 새 의존성이나 공유 기반 없이 기존 `apps/web` 파일만 바꾼다.

---

## Phase 1: User Story 1 - 고를 것이 없으면 경기 순서 영역이 보이지 않는다 (Priority: P1)

**Goal**: 방 만들기 화면에서 경기 순서 후보가 둘 이상일 때만 선택 영역을 보이고, 후보가 하나 이하이면 안내 문장 없이 비우며 참가자 셔플 선택이 전체 폭을 쓰게 한다(research.md R1, R2).

**Independent Test**: 참가자를 0명에서 4명까지 추가하며 대진 설정에 경기 순서 영역과 안내 문장이 없는지, 5명째에 후보 목록이 나타나는지 확인한다(quickstart.md 1–3번).

- [X] T001 [US1] In `apps/web/app/features/create/create-room-setup.tsx`, render `RoundRobinSchedulePicker` only when there are two or more schedule options, remove the "참가자를 5명 이상 추가하면…" fallback paragraph, and apply `min-[960px]:grid-cols-2` to the 대진 설정 grid only when the picker is shown

---

## Phase 2: User Story 2 - 후보가 줄어도 방 만들기가 막히지 않는다 (Priority: P1)

**Goal**: 화면 선택 표시와 제출 값의 원천을 `CreateRoomDraft.scheduleVariant` 하나로 줄이고, 참가자 목록이 바뀌어 고른 후보가 사라지면 0으로 되돌린다(research.md R3).

**Independent Test**: 참가자 5명에서 두 번째 후보를 고른 뒤 1명을 지우고 시작을 눌러 방이 만들어지는지 확인한다(quickstart.md 4–5번). 자동 테스트로 보정 규칙을 확인한다.

- [X] T002 [P] [US2] Add tests to `apps/web/test/create-room-draft.test.ts` for the member-update rule (`CreateRoomDraft.members` and `CreateRoomDraft.scheduleVariant` in `data-model.md`): a selection that still exists after the member change is kept, a selection that no longer exists resets to 0 (e.g. 7 members with variant 2 → 6 members), and fewer than 2 members yields 0
- [X] T003 [US2] Add a pure function in `apps/web/app/features/create/create-room-draft.ts` that returns the draft with new members and reconciles `scheduleVariant` against `generateRoundRobinVariants` for the new member count (`CreateRoomDraft.members`, `CreateRoomDraft.scheduleVariant` in `data-model.md`)
- [X] T004 [US2] In `apps/web/app/features/create/create-room-setup.tsx`, stop using `useRoomScheduleVariant`; compute schedule options from the member count with `generateRoundRobinVariants`, use `draft.scheduleVariant` as the picker's selected value, update it directly on selection, and route member changes through the T003 function

---

## Phase 3: Polish & Cross-Cutting Concerns

- [X] T005 Run `pnpm verify` from the repository root and fix any lint, typecheck, test, or build failures
- [ ] T006 Walk through `specs/002-hide-empty-order-candidates/quickstart.md` 화면 검증 1–6번 on a local dev server, then stop the server

---

## Dependencies & Execution Order

- **US1 (T001)**: 의존성 없음.
- **US2 (T002–T004)**: T001과 같은 파일(`create-room-setup.tsx`)을 고치므로 T004는 T001 다음에 한다. T002와 T003은 T001과 독립이다. T004는 T003에 의존한다.
- **Polish (T005–T006)**: 모든 스토리 완료 후.

### Parallel Opportunities

- T002(테스트 파일)는 T001, T003과 다른 파일이라 병렬로 작성할 수 있다.

```text
병렬: T001 (create-room-setup.tsx) | T002 (create-room-draft.test.ts)
이후: T003 → T004 → T005 → T006
```

## Implementation Strategy

- **MVP**: US1(T001)만으로 요청한 화면 변경이 끝난다. 다만 US1만 배포하면 사라진 후보 선택을 화면에서 고칠 방법이 없어지므로, US2를 같은 변경에 포함한다.
- **Incremental**: T001 → T002·T003 → T004 → T005 → T006.
