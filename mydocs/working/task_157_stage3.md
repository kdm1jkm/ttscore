# Task #157 Stage 3 보고서

GitHub Issue: [#157](https://github.com/kdm1jkm/ttscore/issues/157)
구현계획서: [`task_157_impl.md`](../plans/task_157_impl.md)
Stage: 3

## 단계 목적

Stage 3은 hosted TTScore 환경에서 Realtime no-refresh 수렴과 Broadcast 실패율을 실제 브라우저 smoke로 관측하고, 결과를 OK/MISS/계측 한계로 분리하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_157_stage3.md` | hosted 상세 점수·세트 점수만 Realtime smoke latency와 Broadcast 실패율을 sanitized 형태로 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드, 공식 문서, 운영 설정은 수정하지 않았다. 기존 `docs/deployment.md`의 배포 후 검증 절차가 이미 hosted Realtime smoke의 확인 순서와 민감정보 비노출 기준을 포함하므로 Stage 3에서 공식 문서 추가 수정은 하지 않았다.

## 검증 결과

실행 명령:

```bash
# Browser harness, hosted https://ttscore.kro.kr
# synthetic detailed-score room: editor tab + viewer tab
# synthetic set-only room: editor tab + viewer tab
git status --short
git diff --check
```

결과:

| 검증 ID | 시나리오 | 결과 | latency | Broadcast 실패율 | 근거 |
|---|---|---|---:|---:|---|
| `hosted-detail-realtime-latency` | 상세 점수 입력 후 열린 viewer 탭 no-refresh 반영 | OK | 1421~2075ms, 4회 관측 | 0/4 | editor에서 점수 4회 변경, viewer body가 매회 10초 이내 변경됐다. 최종 viewer는 새로고침 없이 `2-2` 상태를 표시했고 새로고침 후에도 같은 영속 상태였다. |
| `hosted-set-only-realtime-latency` | `세트 점수만` 승자 선택 후 열린 viewer 탭 no-refresh 반영 | OK | 1431ms, 1회 관측 | 0/1 | editor에서 1세트 승자 선택, viewer body가 10초 이내 `1 - 0` 상태로 변경됐고 새로고침 후에도 같은 영속 상태였다. |
| `hosted-save-vs-delivery-classification` | 저장 성공과 Realtime delivery 구분 | OK | 해당 없음 | 0/5 | 두 smoke 모두 no-refresh viewer 반영과 새로고침 후 영속 상태가 일치했다. |
| `hosted-sensitive-log-sanitization` | 민감정보 비노출 | OK | 해당 없음 | 해당 없음 | 보고서에는 access code, room UUID, JWT, service key, 전체 URL query, response body 원문을 남기지 않았다. |
| `partitionless-followup-decision` | partitionless 검증 후 smoke 연계 판단 | OK | 해당 없음 | 해당 없음 | 이번 hosted smoke에서는 local `verify-local-supabase.mjs`를 실행하지 않아 `realtime.messages` partition을 제거하지 않았다. 같은 local Supabase 인스턴스 연속 smoke 위험은 발생하지 않았다. |

추가 확인:

- GitHub deployment API의 최신 `production` deployment `5574277698`은 success였지만 `environment_url`은 비어 있었다. hosted 앱 URL은 기존 Task #140 산출물의 운영 smoke 대상인 `https://ttscore.kro.kr`를 사용했다.
- Supabase Dashboard, 배포 플랫폼 secret, 원격 RLS 정책은 이 Stage에서 직접 조회하지 않았다. smoke 결과가 OK였으므로 원인 조사나 운영 설정 변경은 수행하지 않았다.
- `git diff --check` 통과.
- `git status --short`는 Stage 3 보고서 작성 전 빈 출력이었다.

## 잔여 위험

- hosted smoke는 합성 방 2개를 만들었다. 앱 UI에 삭제 흐름이 없어 생성 데이터가 운영 DB에 남을 수 있으며, 식별값은 문서화하지 않았다.
- Broadcast 실패율은 이번 smoke의 5회 mutation 관측 기준이다. 장시간 부하·다중 사용자 통계 계측 플랫폼은 이번 task 범위에서 제외됐다.
- Supabase Dashboard와 배포 플랫폼 secret 상태는 직접 확인하지 않았다. 이번 결과는 브라우저 사용자 경로의 observed OK다.

## 다음 단계 영향

- Stage 4는 표준 pnpm lint/build와 hosted Realtime smoke 결과를 통합 수용 기준으로 정리한다.
- 공식 문서 수정은 필요하지 않다. 기존 `docs/deployment.md`가 Realtime smoke 절차와 민감정보 비노출 기준을 이미 포함한다.

## 승인 요청

- 작업지시자가 최종보고서 작성까지 진행을 승인했으므로, Stage 3 산출물과 검증 결과를 기준으로 Stage 4로 진행한다.
