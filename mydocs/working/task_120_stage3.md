# 단계 보고서

GitHub Issue: [#120](https://github.com/kdm1jkm/ttscore/issues/120)
구현계획서: [`task_120_impl.md`](../plans/task_120_impl.md)
Stage: 3

## 단계 목적

경기 순서 선택 컨트롤과 참가자 셔플 `ChoiceGroup`의 선택·비선택·포커스·비활성 상태를 같은 UI 규칙으로 정돈하고, 대진 설정 안내와 접근성 상태가 실제 동작과 일치하도록 보완한다. 대진 생성 알고리즘과 draft 반영 흐름은 변경하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/components/ui/choice-group.tsx` | `fieldset` 비활성 전달, 선택 상태의 semantic token surface, hover/focus-visible 상태, 비활성 상태 표시를 공통 규칙으로 정리 |
| `src/app/r/[roomCode]/_controls/room-schedule-picker.tsx` | `fieldset`·`legend`, 명시적 경기 순서 accessible name, `aria-pressed`, 선택 대비와 키보드 포커스 상태를 적용 |
| `tests/ui/room-access-ui.test.ts` | 경기 순서와 `ChoiceGroup`의 상태·접근성·semantic token 계약 추가 |
| `mydocs/working/task_120_stage3.md` | Stage 3 구현·검증·잔여 위험 보고 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 기존 대진 알고리즘, 경기 순서 선택 callback, draft 저장 구조, 경기방 설정 권한 경계를 보존했다. 공통 `ChoiceGroup`의 시각 상태만 경기 순서 선택 UI와 동일한 semantic token 기반 위계로 맞췄다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/domain/tournament/tournament.test.ts tests/ui/room-access-ui.test.ts
pnpm lint
git diff --check
```

결과:

- OK: 테스트 47개 통과, 실패 0개.
- OK: `pnpm lint`가 223개 파일을 검사하고 수정 없이 통과.
- OK: `git diff --check` 통과.
- OK: 브라우저 375px 폭·참가자 5명 상태에서 경기 순서 선택지 2개, 선택 전환 `aria-pressed=false/true`, 선택 surface의 primary 배경·흰색 전경, 포커스 ring을 확인.
- OK: 같은 상태에서 문서 폭 `scrollWidth=360`, viewport client width `360`으로 페이지 가로 넘침이 없고 선택 버튼 최소 높이 52px을 확인.
- OK: 브라우저 검증에 사용한 로컬 개발 서버를 종료하고 10120 포트 리스닝이 없음을 확인.

## 잔여 위험

- 현재 `/create` 화면에는 dark·blue·mono 테마를 전환하는 UI가 없어 브라우저에서 세 테마를 직접 전환해 확인할 수 없다. 스타일은 semantic token을 사용하고 기존 token 자동 검증으로 보완했으며, 실제 테마·200% 확대·reduced-motion 시각 검증은 Stage 4에서 이어간다.

## 다음 단계 영향

- Stage 4에서는 `/create`와 기존 경기방 설정 화면을 함께 통합 확인하고, 반응형·키보드·테마·확대 시나리오 및 빌드 회귀를 검증한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4 통합 시나리오와 최종 UI 검증으로 진행한다.
