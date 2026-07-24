# 단계 보고서 — Task #153 Stage 2

GitHub Issue: [#153](https://github.com/kdm1jkm/ttscore/issues/153)
구현계획서: [`task_153_impl.md`](../plans/task_153_impl.md)
Stage: 2

## 단계 목적

Stage 2는 운영 `https://ttscore.kro.kr`에서 두 독립 browser context를 사용해 상세 점수와 `세트 점수만` Realtime no-refresh smoke를 재실행하는 단계다. 각 scenario는 편집 세션 저장, 이미 열린 조회 세션의 no-refresh 갱신, 조회 세션 새로고침 후 영속 상태를 분리해 저장 성공과 Realtime delivery 실패를 구분한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_153_stage2.md` | 운영 두 브라우저 Realtime smoke 결과와 브라우저/임시 도구 사용 경계를 sanitized 형태로 기록 |

## 본문 변경 정도 / 본문 무손실 여부

문서 산출물만 신규 작성했다. 제품 코드, Supabase 설정, migration, 공식 운영 문서는 변경하지 않았다.

## 검증 결과

실행·확인 명령/도구:

```powershell
Browser open: https://ttscore.kro.kr
Browser automation: 운영 create/edit/view UI 두 browser context smoke
read https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js
local temp script: QR 공유 링크 디코딩용 jsQR clean copy, 저장소 밖 local session 경로
운영 상세 점수 두 브라우저 no-refresh smoke
운영 `세트 점수만` 두 브라우저 no-refresh smoke
브라우저 context 종료 확인
git diff --check
```

브라우저 표면:

- Headless Chromium browser tab `prodSmoke`로 운영 앱을 열었다.
- 각 smoke는 editor page와 viewer page를 분리했다.
- viewer page는 별도 browser context로 열고 scenario 종료 시 `viewer.close()`와 `context.close()`를 실행했다.
- 읽기 전용 링크는 앱의 공유 QR UI를 열고 QR payload를 디코딩해 얻었다. 디코딩용 `jsQR` 코드는 저장소 밖 `local://` session 파일에만 두었고 stage하지 않는다.
- 문서에는 edit/view access code, room UUID, 전체 URL query, project ref, response body 원문을 남기지 않았다.

Scenario 결과:

| 검증 ID | 시나리오 | 결과 | 근거 |
|---|---|---|---|
| `prod-detail-realtime-smoke` | 상세 점수 저장 뒤 조회 match 화면 no-refresh 갱신 | MISS | 편집 세션에서 B 선수 점수 추가 후 편집 화면은 `1:1` 표면으로 바뀌었다. 이미 열린 읽기 전용 match 화면은 10초 내 `1:1`로 갱신되지 않았다. 같은 viewer를 새로고침한 뒤 `1:1` 영속 상태가 표시됐다. |
| `prod-set-only-realtime-smoke` | `세트 점수만` 승자 선택 뒤 조회 match 화면 no-refresh 갱신 | OK | 편집 세션에서 C 선수 1세트 승자를 선택한 뒤 열린 읽기 전용 match 화면이 새로고침 없이 변경됐고, 새로고침 후에도 같은 영속 상태가 표시됐다. |
| `prod-save-vs-delivery-classification` | 저장 성공과 Realtime delivery 실패 분리 | OK | 상세 점수는 `save succeeded but realtime failed`로 분류했다. `세트 점수만`은 `save and realtime succeeded`로 분류했다. |

요약:

| 시나리오 | 저장/영속 | no-refresh delivery | 최종 분류 |
|---|---|---|---|
| 상세 점수 | OK | MISS | `save succeeded but realtime failed` |
| `세트 점수만` | OK | OK | `save and realtime succeeded` |

Teardown 결과:

- OK: 각 viewer browser context는 scenario 종료 시 닫았다.
- OK: QR 디코딩용 `jsQR` 파일은 저장소 밖 session-local 경로에만 생성됐고 `git status`에 나타나지 않았다.
- OK: `git diff --check` 통과.
- 참고: main browser tab은 Stage 3 경계 분리에서 같은 운영 상세 점수 방을 추가 확인할 수 있도록 열린 상태로 유지했다. 최종 종료 여부는 Stage 3 또는 Stage 4 보고서에 기록한다.

## 잔여 위험

- 상세 점수 Realtime delivery MISS가 재현됐다. 저장은 성공하므로 DB persistence 장애는 아니다.
- `세트 점수만`은 같은 운영 환경과 같은 방식의 읽기 전용 링크에서 OK였다. 따라서 운영 Realtime 전체 중단보다는 상세 점수 경로의 client/server event 경계 또는 payload 적용 경계 가능성이 높다.
- Supabase Dashboard와 Vercel env/secret 실제 설정은 Stage 1에서 BLOCKED로 남아 있다. Stage 2 smoke만으로 해당 설정의 실제값을 증명하지 않는다.
- 운영 smoke용 합성 방 두 개가 운영 데이터에 남을 수 있다. 식별값은 문서화하지 않았다.

## 다음 단계 영향

- Stage 3은 상세 점수 MISS를 중심으로 실패 경계를 분리한다.
- `세트 점수만` OK는 Anonymous Auth, private channel 구독, read-only 링크 구독, 최소 Broadcast delivery가 운영에서 완전히 죽어 있지는 않다는 근거로 사용한다.
- 상세 점수 MISS는 저장 성공·새로고침 영속 OK이므로 `save`와 `persistence` 경계는 제외하고 `client subscription`, `server broadcast`, `payload/event handling` 경계를 우선 조사한다.

## 승인 요청

- 작업지시자가 이미 `최종보고서 작성까지 승인`했으므로 Stage 2 산출물과 검증 결과를 기준으로 Stage 3 실패 경계 분리와 최소 보정으로 진행한다.
