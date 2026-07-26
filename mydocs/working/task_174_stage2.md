# Task #174 Stage 2 보고서 — 홈 고급 운영 메뉴와 설정 문구 정돈

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)
구현계획서: [`task_174_impl.md`](../plans/task_174_impl.md)
Stage: 2

## 단계 목적

홈의 행사·대회 생성 진입을 필요한 사용자만 펼치는 고급 메뉴로 이동하고 개발 과정의 내부 용어를 사용자 중심 문구로 정돈했다. `/create`는 방 번호·공유 링크 생성 시점 안내를 한 번만 표시하도록 중복을 제거했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/resource-launcher.tsx` | 행사·대회 form을 native disclosure에 배치하고 진입·action 문구 정돈 |
| `src/app/create/page.tsx` | 상단의 중복 안내 문구 제거 |
| `src/app/create/create-room-setup.tsx` | 방 번호·공유 링크 생성 시점 안내를 짧은 단일 문장으로 정돈 |
| `tests/create-room-flow.test.ts` | 단일 안내 문구 계약과 기존 중복 문구 부재 검증 |
| `tests/ui/home-advanced-menu.test.ts` | 홈 고급 메뉴의 기본 닫힘·문구·Server Action 접근성 계약 검증 |

행사·대회 콘솔, 생성 Server Action, `useActionState`, pending·오류 표시와 `/create`의 설정 form 동작은 변경하지 않았다.

## 구현 결과

- 홈의 기본 경기방 만들기 흐름은 그대로 유지했다.
- 행사·대회 만들기는 `<details>`와 `<summary>`를 사용해 기본 닫힘 상태로 두고 `개발 중` 상태를 진입부에만 표시했다.
- `운영 단위`, `독립 생성 · 연결 불변`, `자식 대회`처럼 구현 구조를 드러내던 문구를 제거했다.
- 펼친 상태에서는 기존 행사·대회 이름 입력, 생성 action, pending·오류 피드백을 그대로 사용할 수 있다.
- `/create`의 방 번호·공유 링크 안내는 `경기를 시작하면 방 번호와 공유 링크가 만들어집니다.` 한 문장만 남겼다.

## 본문 변경 정도 / 본문 무손실 여부

승인된 홈 진입부와 `/create` 안내 문구만 수정했다. 행사·대회 콘솔 본문과 업무 흐름, 경기방 설정 항목·draft·submit 계약은 무손실이다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/event-competition-ui.test.ts tests/ui/home-advanced-menu.test.ts
pnpm lint
git diff --check
```

결과:

- OK — targeted: 9 tests, 2 suites, pass 9, fail 0
- OK — `pnpm lint`: Biome 302 files, warning/error 0
- OK — `git diff --check`: 경고 없음
- OK — 홈 320×568, 375×667, 768×900, 1280×900에서 기본 닫힘과 가로 overflow 0 확인
- OK — 모든 확인 viewport에서 summary 높이 44px 확인
- OK — disclosure를 펼치면 행사·대회 form과 생성 action이 노출됨을 확인
- OK — `/create` 375×667에서 안내 문구 1회와 가로 overflow 0 확인
- OK — 검증용 개발 서버 종료

브라우저 자동화에서는 `<summary>` focus까지 확인했으나 합성 Enter·Space가 native disclosure 상태를 바꾸지 않았다. source contract와 click 동작은 확인했으며 실제 키보드 입력 확인은 최종 통합 검증의 잔여 항목으로 넘긴다.

## 잔여 위험

- native `<summary>`의 물리 키보드 동작은 Stage 5 통합 브라우저 검증에서 다시 확인한다.
- 홈 고급 메뉴 내부 form은 기존 서버 동작을 보존했으며 실제 생성 완료 시나리오는 행사·대회 콘솔을 범위에서 제외한 결정에 따라 변경하지 않았다.

## 다음 단계 영향

- Stage 3은 홈·설정 소스를 더 수정하지 않고 경기방 현황·경기의 정보 구조를 유지한 채 표면·간격·touch·focus만 가볍게 정돈한다.
- 작업지시자가 최종 보고서까지 사전 승인했으므로 별도 단계 대기 없이 Stage 3으로 진행한다.
