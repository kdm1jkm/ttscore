# Task #71 Stage 2 완료 보고서 — 점수 조작과 하단 진행 UI 개선

GitHub Issue: [#71](https://github.com/kdm1jkm/ttscore/issues/71)
구현계획서: [`task_71_impl.md`](../plans/task_71_impl.md)
Stage: 2

## 단계 목적

점수 입력 화면에서 상단은 세트 상태와 자유 이동만 담당하게 하고, 좌우 교체·돌아가기·전체화면과 항상 존재하는 `다음 세트`를 모바일 엄지 접근이 쉬운 하단 조작 영역으로 옮긴다. 점수 직접 수정과 증감 동작도 아이콘·기호나 클릭 가능성에만 의존하지 않고 화면 문구와 접근 가능한 이름으로 의미와 대상 선수를 드러낸다.

Stage 1의 순수 판정 결과를 편집 화면에 연결해 `다음 세트`는 항상 같은 위치에 렌더링하되 진행 불가 시 중립적인 disabled 상태, 진행 가능 시 기존 초록색 주 강조 상태를 사용하게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 다음 세트 판정값을 계산하고 편집 화면 grid에 하단 조작 행을 추가했다. 기존 상단 제어 props는 편집 화면에서 제거했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 세트 카드를 `1세트`·`현재`와 `aria-current`로 명확히 하고, 편집 전용 `MatchInputActions`에 하단 보조 조작과 항상 표시되는 `다음 세트`를 구현했다. 읽기 전용 상단 아이콘 제어는 보존했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 점수 영역에 `점수 수정` 단서와 현재 점수를 포함한 접근 가능한 이름을 추가하고, 증감 버튼을 `1점 빼기`·`1점 추가`로 표시했다. |
| `mydocs/plans/task_71_impl.md` | Stage 2 정적 검색이 명시적 제외 범위인 승자 전용 화면을 검사하지 않도록 대상 파일을 점수 입력 레이아웃과 제어로 한정했다. |
| `mydocs/orders/20260718.md` | Task #71 상태를 Stage 2 완료·승인 대기로 갱신했다. |
| `mydocs/working/task_71_stage2.md` | Stage 2 구현, 검증과 Stage 3 수동 확인 대상을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 점수 저장 callback, 숫자 키패드 입력·적용, 세트 선택의 `goToSet`, 좌우 교체 상태, 뒤로 가기 fallback, Fullscreen API와 Realtime 동기화 경계는 변경하지 않았다.

`MatchSetStrip`은 읽기 전용 화면에서 기존 상단 아이콘 제어를 계속 지원하며, 편집 화면만 제어 props를 생략해 세트 상태 전용 상단이 된다. `다음 세트`는 `nextSetIndex === null`이면 native disabled이고 중립적인 카드 색을 사용하며, 값이 있으면 해당 인덱스를 접근 가능한 이름에 포함하고 기존 `onSelectSet`을 호출한다. 서버 저장이나 원격 초안을 미리 바꾸지 않는다.

작은 화면에서는 하단 보조 버튼의 아이콘과 텍스트, 선수별 증감 기호와 동작명을 세로로 쌓아 문구를 숨기지 않고 폭을 확보한다. 충분히 넓은 화면에서는 기존 조작 밀도에 맞게 가로 배치로 전환한다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/match-input-sets-model.test.ts tests/match-input-draft.test.ts tests/match-score-sync-model.test.ts tests/score-keypad.test.ts tests/room-access-ui.test.ts
pnpm lint
if (rg -n 'S[{$]|aria-label=.* [+-]' 'src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx' 'src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx') { throw '축약 또는 기호 전용 표기가 남았습니다.' }
git diff --check
```

추가 검증:

```powershell
.\node_modules\.bin\tsc.cmd --noEmit
```

결과:

- OK — 입력 세트·표시·동기화·키패드·접근 권한 관련 테스트 24개가 모두 통과했다.
- OK — `pnpm lint`가 200개 파일을 검사하고 오류나 수정 없이 통과했다.
- OK — TypeScript `--noEmit` 검사가 출력 없이 통과했다.
- OK — 대상 편집 화면 파일에서 `S1` 형태의 축약 세트 표기와 기호만 사용하는 증감 접근 이름이 남지 않았다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 320px 내용 폭을 기준으로 세트 카드 4개가 1행에 들어가고, 하단 3분할 보조 버튼과 양쪽 증감 버튼은 작은 화면에서 아이콘·문구를 세로로 쌓도록 계산했다.
- 참고 — `.env`가 없어 Node가 환경 파일 없이 계속한다는 안내를 출력했지만 대상 단위 테스트에는 환경값이 필요하지 않았다.

## 잔여 위험

- 실제 글꼴 렌더링에서 320px·740×420·1280×720의 overflow, 점수 패널 높이와 하단 조작의 엄지 접근성은 Stage 3 브라우저 검증이 필요하다.
- `다음 세트` disabled·활성 색과 위치 안정성, 저장 응답 직후 상태 전환은 실제 점수 입력 시나리오로 확인해야 한다.
- Fullscreen API 지원 여부와 전체화면 해제 문구 폭은 실제 지원 브라우저에서 확인해야 한다.
- Stage 2는 읽기 전용 화면의 제어 위치를 유지했다. 편집 화면과 읽기 전용 화면의 위치 차이가 혼동을 만드는지는 Stage 3에서 확인하되, 제외 범위를 넘어선 재설계는 하지 않는다.

## 다음 단계 영향

- Stage 3은 320×800, 740×420, 1280×720에서 상단 세트 카드, 양쪽 점수 패널과 하단 조작 행의 겹침·잘림·문서 overflow를 확인한다.
- 유효 세트 종료 전후, 다음 세트 이동, 이후 점수 입력, 과거 완료 세트 재선택과 경기 종료에서 `다음 세트` 위치는 유지되고 enabled·disabled 상태만 바뀌는지 확인한다.
- 키보드 Tab·Enter/Space, visible focus, 세트의 현재 상태와 선수별 점수 수정·증감 접근 이름을 확인한다.
- 좌우 교체 뒤 표시 선수와 실제 저장 대상, 다른 세션 Realtime 반영을 확인한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 반응형·접근성·통합 검증으로 진행한다.
