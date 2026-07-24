# Task #154 Stage 3 보고서 — 배포 브라우저 접근성 기본 회귀 smoke

GitHub Issue: [#154](https://github.com/kdm1jkm/ttscore/issues/154)
구현계획서: [`task_154_impl.md`](../plans/task_154_impl.md)
Stage: 3

## 단계 목적

운영 브라우저에서 `/create`와 생성 후 `/r/[roomCode]` 기본 읽기 화면이 기본 테마, theme token 변형, 200% 확대, reduced motion 조건에서 접근 가능한지 smoke로 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_154_stage3.md` | 운영 브라우저 테마·확대·reduced motion 기본 회귀 smoke 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 없음. 브라우저 관찰 결과만 내부 작업 보고서로 추가했다. 생성된 방 path, room code, access code, room UUID, 전체 URL은 기록하지 않았다.

## Smoke 결과 요약

| 항목 | 결과 | 근거 |
|---|---|---|
| `/create` 기본 렌더링 | OK | heading `경기방을 설정하세요`, 참가자 관리, `경기 시작` 버튼 계열 UI 관찰 |
| `/r/[roomCode]` 기본 읽기 화면 | OK | 생성 후 room path shape에서 heading, `경기 종료`, `현황`, `경기`, `공유`, `결과 입력` 버튼 계열 관찰 |
| 기본 theme token | OK | 기본 accent `#14936b`, page `#f6f7f9`, panel `#fff` 관찰 |
| blue theme token | OK | `data-theme="blue"`에서 accent `#2563eb`, 핵심 `/create` UI 유지, horizontal overflow 없음 |
| mono theme token | OK | `data-theme="mono"`에서 accent `#334155`, 핵심 `/create` UI 유지, horizontal overflow 없음 |
| dark theme token | OK | `.dark`에서 page `#0f172a`, panel `#111827`, 핵심 `/create` UI 유지, horizontal overflow 없음 |
| 200% 확대 | OK | page scale factor 2에서 `/create` heading과 핵심 UI 유지, horizontal overflow 없음 |
| reduced motion create 렌더링 | OK | `prefers-reduced-motion: reduce` emulation에서 `/create` heading과 핵심 UI 유지, horizontal overflow 없음 |
| reduced motion 제출 동작 | OK | reduced motion 조건에서 참가자 2명 입력 후 pending 관찰, `/r/[roomCode]` shape redirect, 합성 참가자 2명과 room controls 관찰 |

## 검증 결과

실행 명령:

```bash
# Browser smoke: 운영 room path와 /create 기본 UI 관찰
# Browser smoke: data-theme="blue", data-theme="mono", .dark theme token 변형 관찰
# Browser smoke: Chrome CDP Emulation.setPageScaleFactor pageScaleFactor=2로 200% 확대 관찰
# Browser smoke: page.emulateMediaFeatures prefers-reduced-motion=reduce 조건에서 /create 렌더링과 제출 관찰
git diff --check
```

결과:

- OK: 기본 `/create`는 핵심 UI를 표시했고 horizontal overflow가 없었다.
- OK: 생성 후 `/r/[roomCode]` 화면은 room controls와 합성 참가자 정보를 표시했다.
- OK: blue/mono/dark token 변형은 CSS 변수 값이 바뀌면서 핵심 UI와 overflow 상태가 유지됐다.
- OK: clean 200% 확대 조건에서 `/create` 핵심 UI가 유지되고 horizontal overflow가 없었다.
- OK: clean reduced motion 조건에서 `matchMedia('(prefers-reduced-motion: reduce)').matches === true`, `/create` 핵심 UI 유지, horizontal overflow 없음이 확인됐다.
- OK: reduced motion 조건에서 제출도 pending 후 `/r/[roomCode]` shape로 성공했고, room controls와 합성 참가자 2명이 관찰됐다.
- OK: `git diff --check`는 출력 없이 통과했다.

## 잔여 위험

- theme 변형은 배포 브라우저에서 root class/attribute를 직접 적용해 token과 핵심 UI를 확인한 smoke다. 사용자용 theme 선택 UI가 별도로 존재하지 않아 실제 사용자 설정 저장 경로는 검증 대상이 아니었다.
- 브라우저 smoke는 기본 회귀 확인이며 전체 WCAG audit 또는 모든 viewport 조합 검증이 아니다.
- Stage 2와 Stage 3에서 생성한 합성 방들은 destructive DB cleanup 제외 원칙에 따라 운영 데이터에 남을 수 있다. 식별값은 문서화하지 않았다.

## 다음 단계 영향

- Stage 4 최종 정리에서 브라우저 접근성 기본 회귀는 OK로 반영한다.
- error 상태만 MISS로 남으며, 원인은 승인된 안전한 Supabase failure 환경 부재로 분리한다.

## 승인 요청

- 작업지시자가 `최종보고서 작성까지 승인`을 명시했으므로 Stage 3 산출물 커밋 후 Stage 4로 계속 진행한다.
