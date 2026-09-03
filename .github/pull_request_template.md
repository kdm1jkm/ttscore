<!--
이 파일은 리뷰용 PR 본문 템플릿입니다.
실제 squash commit에 사용할 subject/body는 `mydocs/manual/pr_command_guide.md`의
규칙을 따라 별도로 작성합니다. PR 본문은 상세 검토·문서 링크를 유지하고 squash commit body는 짧게 요약합니다.
-->

## 요약

<!-- 최대 4개 bullet로 압축합니다.
- 대상 타스크는 무엇인가요?
- 왜 변경했나요?
- 무엇을 변경했나요?
- 리뷰어가 먼저 볼 지점은 무엇인가요?
-->

- 대상 타스크: #
- 왜:
- 무엇:
- 리뷰 포인트:

## 추적

<!--
대상 task Issue는 PR이 main에 merge될 때 자동 종료되도록 GitHub closing keyword를 본문에 남깁니다.
대상 Issue는 하나만 `Closes #N`으로 연결하고, 선행·후속·참고 Issue는 `관련 이슈`에 close keyword 없이 적습니다.
-->

- 대상 Issue 자동 종료: Closes #

## 변경 내역

<!--
Stage 기반 작업이면 Stage당 1줄로 적습니다.
Stage 제목은 단계 보고서로, 짧은 커밋 SHA는 commit URL로 링크합니다.
예: **[Stage 1](stage-url)** ([0cdbae0](commit-url)): 한 줄 요약
-->

- **[Stage 1](stage-url)** ([0cdbae0](commit-url)):

### 영향 영역

<!-- 영역이 여럿이고 리뷰어가 영역별 우선순위를 알아야 할 때만 유지합니다.
1~2개 영역만 변경되면 이 하위 섹션을 통째로 삭제합니다. 최대 5행. -->

| 영역 | 변경 | 리뷰 포인트 |
|------|------|-------------|
|  |  |  |

### Merge conflict 해결

<!--
이번 PR에서 실제 merge conflict를 해결했을 때만 유지합니다.
`mydocs/manual/git_workflow_guide.md`의 Semantic conflict resolution 기준에 따라
conflict inventory / resolution summary / targeted 검증 결과를 남깁니다.
충돌이 없었으면 이 하위 섹션을 통째로 삭제합니다.
-->

| 충돌 영역 | 해결 요약 | 보존한 양쪽 의도 | targeted 검증 |
|-----------|-----------|------------------|---------------|
|  |  |  |  |

### 작업 문서

<!--
작업 문서는 PR 생성 직전 `git rev-parse HEAD`로 확인한 PR head commit SHA 기준 GitHub blob URL을 사용합니다.
raw URL 대신 `[파일명](https://github.com/kdm1jkm/ttscore/blob/{head_sha}/mydocs/...)` 형식으로 적습니다.
해당 없는 항목은 삭제합니다.
-->

- 수행 계획서: [task_{issue}.md](https://github.com/kdm1jkm/ttscore/blob/{head_sha}/mydocs/plans/task_{issue}.md)
- 구현 계획서: [task_{issue}_impl.md](https://github.com/kdm1jkm/ttscore/blob/{head_sha}/mydocs/plans/task_{issue}_impl.md)
- 최종 보고서: [task_{issue}_report.md](https://github.com/kdm1jkm/ttscore/blob/{head_sha}/mydocs/report/task_{issue}_report.md)

## 핵심 리뷰 포인트

<!-- 필요한 경우만 유지합니다. 최대 3개, 코드 블록은 각 20줄 이하로 제한합니다. 해당 없으면 섹션을 삭제합니다. -->

-

## 검증

<!--
실제 수행한 검증만 남깁니다.
명령만 나열하지 말고, 주제 / 검증 방법 / 결과 / 근거를 함께 적습니다.
긴 로그는 붙이지 말고 핵심 출력, 통과 개수, 확인한 조건만 요약합니다.
실행하지 않은 검증은 표에 남기지 말고 `검증 한계` 또는 `남은 리스크`에 사유를 적습니다.
해당 없는 하위 섹션은 통째로 삭제합니다.
-->

### 자동 검증

| 주제 | 검증 방법 | 결과 | 근거 |
|------|-----------|------|------|
|  | `명령` | OK/MISS | 핵심 출력 또는 확인한 조건 |

### 수동/시나리오 검증

| 시나리오 | 확인 절차 | 결과 | 자료 |
|----------|-----------|------|------|
|  |  | OK/MISS | 스크린샷, 영상, 산출물 링크 또는 없음 |

### CI/원격 검증

| 항목 | 결과 | 근거 |
|------|------|------|
|  | OK/MISS/SKIP | GitHub Check 이름, run 링크 또는 확인 시점 |

### 검증 한계

- 없음

## 스크린샷

<!-- 시각적 변경사항이 있을 때만 유지합니다. 실제 이미지나 산출물 없이 형식만 채우지 않습니다. 해당 없으면 섹션을 삭제합니다. -->

| Before | After |
|--------|-------|
|  |  |

## 관련 이슈

<!-- 대상 task Issue는 위 `추적`에 적습니다. 이곳에는 PR 이해에 필요한 선행/후속/Epic/upstream/참고 이슈만 close keyword 없이 적습니다. 해당 없으면 "없음"으로 적습니다. -->

-

## 후속 이슈 제안

<!-- 아직 이슈가 없지만 분리할 후보를 적습니다. 없으면 "없음"으로 적습니다. -->

-

## 남은 리스크

<!-- 리뷰어가 알아야 할 검증 한계나 운영상 주의사항을 적습니다. 없으면 "없음"으로 적습니다. -->

-
