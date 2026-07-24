# Task #156 Stage 2 완료보고서

GitHub Issue: [#156](https://github.com/kdm1jkm/ttscore/issues/156)
구현계획서: [`task_156_impl.md`](../plans/task_156_impl.md)
Stage: 2

## 단계 목적

Stage 2는 JavaScript 활성 Chromium으로 production browser smoke를 실행하고 dynamic route load, hydration, CSP violation, 저장 경로, no-refresh Realtime 경계를 분리하는 단계다. 구현계획서대로 소스 코드는 수정하지 않고 관측 결과만 기록했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_156_stage2.md` | production browser smoke 결과, CSP violation 영향 분리, no-refresh Realtime 통과 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

문서 신규 작성만 수행했다. 제품 소스, 설정, 테스트, 운영 DB schema, migration, 공식 제품/운영 문서는 수정하지 않았다. 운영 secret 원문은 조회하거나 기록하지 않았다. 운영 smoke용 테스트 방과 참가자 데이터는 production 사용자 경로로 생성했다.

## Smoke 환경

| 항목 | 값 |
|---|---|
| 브라우저 | Chromium headless, JavaScript 활성 |
| Production base | `https://ttscore.kro.kr/` |
| 생성 경로 | `/create` |
| 편집 방 route | `/r/AZ-R5I6…IAA` — 중간 access code redaction |
| 조회 상세 route | `/r/AZ-R5I6…Jzw/m/1` — 중간 access code redaction |
| 테스트 방 | `Task156 CSP Realtime 1784859100622` |
| 참가자 | `Task156 Alice`, `Task156 Bob` |
| 점수 변경 | 1세트 `Task156 Alice 0` → `1` |

## 관측 결과

| 항목 | 결과 | 근거 |
|---|---|---|
| `/create` load/hydration | OK | `/create` title `경기방 설정 | TTScore`; 방 이름 입력, 참가자 2명 추가, `경기 시작` submit 성공. console/pageerror 없음. |
| 방 dynamic route load | OK | 생성 후 `/r/AZ-R5I6…IAA`로 이동했고 title `Task156 CSP Realtime 1784859100622 | TTScore`, matrix와 `M1 경기 결과 입력` 링크가 렌더링됐다. |
| 상세 점수 dynamic route load | OK | `/r/AZ-R5I6…IAA/m/1`에서 입력 화면이 표시됐다. 본문에 `1세트 현재 0:0`, `Task156 Alice`, `Task156 Bob`, `점수판으로 전환`, 점수 증감 버튼이 렌더링됐다. |
| 조회 상세 dynamic route load | OK | `/r/AZ-R5I6…Jzw/m/1`에서 read-only 화면이 표시됐다. 본문에 `1세트 현재 0:0`, `현재 서브 Task156 Alice`, `Task156 Bob 0`이 렌더링됐다. |
| Hydration/runtime | OK | create, room, edit detail, view detail 모두 사용자 상호작용이 가능했다. fatal pageerror와 `This page couldn't load`는 재현되지 않았다. |
| CSP violation | 영향 분리 완료 | 방 route와 공유 메뉴 관찰 중 console error가 발생했다. 메시지는 `style-src 'self' 'nonce-…'` 정책이 inline style 적용을 차단한다는 내용이다. 화면 load, share menu 표시, route navigation, 점수 입력, Realtime 갱신에는 사용자 영향이 관측되지 않았다. |
| RSC request abort | 영향 없음으로 분리 | room route에서 `_rsc=…` GET request `net::ERR_ABORTED`가 여러 건 관측됐다. route prefetch/navigation 중단 형태였고 화면 load·상호작용 실패와 연결되지 않았다. |
| 저장 경로 | OK | 편집 상세 route에서 `Task156 Alice 1점 추가` 후 편집 화면 본문이 `1세트 현재 1:0`, `Task156 Alice 1`로 갱신됐다. |
| authoritative snapshot | OK | 조회 상세 route를 refresh한 뒤에도 `1세트 현재 1:0`, `Task156 Alice 1`, `Task156 Bob 0`이 유지됐다. |
| no-refresh Realtime | OK | 조회 상세 tab을 열어둔 상태에서 편집 tab에서 점수를 저장했고, 조회 tab이 새로고침 없이 `1:0`을 표시했다. wait 측정은 이미 반영된 상태에서 `elapsedMs=1`로 반환되어 10초 조건을 충족했다. |
| 조회 tab console | OK | view detail route 관찰과 refresh snapshot 확인 중 console/pageerror/requestfailed 로그 없음. |

## 검증 결과

실행 명령·도구:

```bash
# Browser Plugin open/run: https://ttscore.kro.kr/create
# Browser Plugin: 방 이름 입력, 참가자 2명 추가, 경기 시작
# Browser Plugin: /r/{editCode}, /r/{editCode}/m/1, /r/{viewCode}/m/1 관찰
# Browser Plugin: 편집 tab 점수 +1 저장, 조회 tab no-refresh 갱신 확인
# Browser Plugin: 조회 tab refresh 후 authoritative snapshot 확인
```

결과:

- OK: production dynamic route load와 hydration은 create, room, edit detail, view detail에서 모두 통과했다.
- OK: Task #137에서 기록된 `This page couldn't load`는 이번 production smoke에서 재현되지 않았다.
- OK: CSP inline style 차단 console error는 재현됐다.
- OK: CSP violation의 사용자 영향은 이번 smoke에서 관측되지 않았다. share menu, route navigation, edit 저장, view 갱신은 정상 동작했다.
- OK: no-refresh Realtime은 조회 상세 tab에서 `1:0` 반영으로 통과했다.
- OK: refresh 후 authoritative snapshot도 `1:0`으로 수렴했다.

## 잔여 위험

- CSP inline style 차단 console error는 남아 있다. 현재 smoke에서는 사용자 영향이 없었지만, Radix focus guard 또는 focus management의 inline style 적용이 CSP와 계속 충돌할 수 있다.
- 이번 smoke는 production 단일 테스트 방과 상세 점수 match 1건 기준이다. 전체 화면 조합이나 장시간 Realtime 안정성 계측은 Task #157 범위다.
- Access code는 링크 권한이므로 보고서에는 중간을 redaction했다.

## 다음 단계 영향

- Stage 3에서는 실제 사용자 영향 결함이 재현되지 않았으므로 소스 수정은 수행하지 않는 것이 안전하다.
- Stage 3에서는 CSP console error를 보안 완화로 바로 수정하지 않고, `unsafe-inline` 같은 광범위 완화를 피한다는 판단을 기록한다.
- Stage 4에서는 같은 production route에서 최종 수용 기준을 다시 요약하고 최종 보고서를 작성한다.

## 승인 요청

- 작업지시자가 "최종보고서 작성까지 승인"을 명시했으므로 Stage 2 산출물과 검증 결과를 기록하고 Stage 3로 연속 진행한다.
