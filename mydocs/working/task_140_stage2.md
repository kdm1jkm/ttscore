# Task #140 Stage 2 보고서

GitHub Issue: [#140](https://github.com/kdm1jkm/ttscore/issues/140)
구현계획서: [`task_140_impl.md`](../plans/task_140_impl.md)
Stage: 2

## 단계 목적

운영 `https://ttscore.kro.kr`에서 두 독립 브라우저 context를 사용해 상세 점수와 `세트 점수만` Realtime smoke를 수행한다. 각 smoke는 편집 세션 저장, 이미 열린 조회 세션의 no-refresh 갱신, 새로고침 후 영속 상태를 분리해 저장 성공과 Realtime delivery 실패를 구분한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_140_stage2.md` | 운영 두 브라우저 Realtime smoke 결과와 teardown 결과를 sanitized 형태로 기록 |

## 본문 변경 정도 / 본문 무손실 여부

문서 산출물만 신규 작성했다. 제품 코드, migration, 공식 운영 문서, 운영 설정은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
node <temp-smoke-script>
git status --short
git diff --check
```

브라우저 표면:

- Microsoft Edge executable을 Playwright Core로 실행했다.
- Playwright MCP는 Chrome 배포본이 없어 직접 사용할 수 없었다.
- 워크스페이스를 변경하지 않기 위해 `C:\Users\kdm1j\AppData\Local\Temp\opencode\task140-smoke`에 임시 Playwright Core 실행 환경을 만들고 Stage 종료 시 삭제했다.
- 각 smoke는 editor context와 viewer context를 분리했다.

Scenario 결과:

| 검증 ID | 시나리오 | 결과 | 근거 |
|---|---|---|---|
| `manual-prod-detail-realtime-smoke` | 상세 점수 저장 뒤 조회 화면 no-refresh 갱신 | MISS | 편집 세션에서 점수 저장 후 10초 동안 조회 세션 본문이 변하지 않았다. 조회 세션 새로고침 뒤 저장된 점수 상태가 표시됐다. |
| `manual-prod-set-only-realtime-smoke` | `세트 점수만` 승자 선택 뒤 조회 화면 no-refresh 갱신 | MISS | 편집 세션에서 승자 선택 후 10초 동안 조회 세션 본문이 변하지 않았다. 조회 세션 새로고침 뒤 세트 승패와 세트 점수가 반영됐다. |
| `manual-prod-save-vs-delivery-classification` | 저장 성공과 Realtime delivery 실패 분리 | OK | 두 scenario 모두 새로고침 후 영속 상태가 바뀌었으므로 저장은 성공했고, 열린 조회 화면이 갱신되지 않아 `save succeeded but realtime failed`로 분류했다. |

Teardown 결과:

- OK: 브라우저 context와 browser를 스크립트에서 종료했다.
- OK: temp smoke directory를 삭제했고 `Test-Path` 결과는 `False`였다.
- OK: `task140-smoke` 또는 `playwright` command line을 가진 잔류 Edge process가 조회되지 않았다.
- OK: `git diff --check`는 경고 없이 통과했다.
- 참고: `git status --short`에는 에이전트 실행 산출물 `.omo/`와 이 Stage 보고서만 표시됐다. `.omo/`는 stage하지 않는다.

## 잔여 위험

- 운영 Dashboard와 배포 플랫폼 설정을 직접 확인하지 못했으므로 Realtime delivery 실패의 구체 원인은 Anonymous Sign-ins, private channel 구독, server-only Broadcast 발행, 배포 secret 적용 중 어느 하나로 단정하지 않는다.
- 검증 중 생성한 합성 방은 앱 UI에 삭제 흐름이 확인되지 않아 운영 데이터에 남을 수 있다. 문서에는 access code, room UUID, 전체 URL query를 남기지 않는다.

## 다음 단계 영향

- 최종 보고서에는 상세 점수와 `세트 점수만` 모두 `save succeeded but realtime failed`로 기록한다.
- 운영 설정 직접 수정 없이, Supabase Auth/Reatime/배포 secret 확인과 정합화가 별도 승인 필요 후속 범위임을 보고한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 최종 보고와 PR 직전 점검으로 진행한다.
