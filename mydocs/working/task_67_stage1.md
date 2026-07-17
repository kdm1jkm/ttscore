# Task #67 Stage 1 완료 보고서 — 단일 공유 버튼과 접근 가능한 메뉴 구축

GitHub Issue: [#67](https://github.com/kdm1jkm/ttscore/issues/67)
구현계획서: [`task_67_impl.md`](../plans/task_67_impl.md)
Stage: 1

## 단계 목적

경기방 헤더에 항상 노출되던 편집·읽기 전용 선택과 복사·QR 제어를 공유 버튼 하나로 줄이고, 버튼을 누르면 네 직접 실행 항목이 나타나는 접근 가능한 메뉴 기반을 구축한다. 기존 권한별 URL과 QR 모달 계약은 유지하면서 Radix Dropdown Menu의 키보드 이동, 바깥 클릭 해제와 포커스 복귀를 사용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/components/ui/dropdown-menu.tsx` | 기존 `radix-ui` 의존성의 Root·Trigger·Portal·Content·Item·Separator만 래핑한 최소 공통 메뉴 컴포넌트를 추가했다. |
| `src/app/r/[roomCode]/room-share.tsx` | 상시 공유 제어를 버튼 하나로 교체하고 편집·읽기 전용 링크 복사와 QR 표시 네 항목을 메뉴에 연결했다. |
| `tests/room-access-ui.test.ts` | 단일 trigger, 두 권한, 네 실행 항목, URL 매핑과 읽기 전용 비노출 경계를 확인하도록 UI 구조 테스트를 갱신했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 서버·도메인·Realtime·공유 코드·URL 형식은 변경하지 않았다. `RoomShareQrModal`, `room-page-header.tsx`, `room-status-view.tsx`의 공개 props와 권한별 렌더링 경계를 보존하고 공유 UI의 진입 구조만 변경했다.

`frontend-design` 기준에 따라 Issue #50의 팔레트·Pretendard·버튼 크기와 조밀한 헤더 체계를 유지했다. 새 의존성·색상·폰트·애니메이션 없이 상시 제어 네 개를 단일 버튼으로 줄이고 메뉴 그룹 사이에는 기존 border 토큰의 구분선만 사용했다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

결과:

- OK — UI·클라이언트 경계 테스트 5건이 모두 통과했다.
- OK — Biome이 203개 파일을 검사했고 오류나 자동 수정이 없었다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 설치된 Next.js 16 로컬 문서의 Server/Client Component 및 `use client` 가이드를 읽고 공통 메뉴 래퍼에만 클라이언트 진입점을 추가했다.
- OK — 데스크톱 임시 검증 페이지에서 공유 버튼 하나, 네 메뉴 항목, 마우스 열기, 바깥 클릭 닫기, Enter 열기, 방향키 이동, Escape 닫기와 trigger 포커스 복귀를 확인했다.
- OK — 편집 링크 복사 결과가 `shareUrls.edit`에 대응하는 URL과 일치하고, 복사 후 trigger가 `복사됨` 상태로 바뀌는 것을 확인했다.
- OK — 편집 QR 항목이 기존 `편집 QR` 모달과 QR 이미지를 열고 닫기 버튼으로 정상 종료되는 것을 확인했다.
- OK — 320×700 viewport에서 메뉴 bounds가 `left 71.2`, `right 279.2`, `top 74.4`, `bottom 237.0`으로 viewport 안에 들어왔고 화면 잘림이나 콘솔 오류가 없었다.
- OK — DB에 의존하지 않는 임시 검증 라우트는 검증 직후 제거했고 포트 3100 개발 서버와 제가 시작한 Supabase 컨테이너·네트워크를 종료했다. 데이터 볼륨은 삭제하지 않았다.

## 잔여 위험

- 공유 Supabase 스택과 발견된 기존 `.env.local`의 비밀번호가 일치하지 않아 실제 경기방 생성과 권한별 실제 링크 통합 화면은 확인하지 못했다. 볼륨 삭제나 비밀값 교체 없이 중단했으며, 같은 `RoomShare`를 고정 URL로 렌더링한 임시 로컬 페이지에서 상호작용을 검증했다.
- 현재 복사 성공 상태는 권한을 구분하지 않고 `복사됨`으로만 표시된다. Stage 2에서 `편집 링크 복사됨`과 `읽기 전용 링크 복사됨`처럼 대상을 포함한 시각적·접근 가능한 피드백으로 정돈한다.
- QR 모달과 메뉴 사이의 권한별 네 경로 전체 대조 및 읽기 전용 실제 화면 비노출 직접 확인은 Stage 2 범위다.
- 이번 브라우저 검증은 에이전트 사전 확인이며 Stage 3의 인간 직접 인수 테스트를 대체하지 않는다.

## 다음 단계 영향

- Stage 2는 `shareTargets`를 권한·URL·피드백의 단일 매핑으로 확장하고 복사 타이머와 접근 가능한 상태 메시지를 정돈한다.
- 편집·읽기 전용 복사와 두 QR을 각각 대조하고, 공유 환경이 준비되면 실제 편집·읽기 전용 경기방에서 렌더링 경계를 확인한다.
- Stage 1의 Radix 메뉴 접근성 계약과 단일 trigger 구조는 유지하고 헤더 전체·QR 모달·공통 버튼 디자인으로 범위를 확장하지 않는다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 — 권한별 공유 실행과 피드백 정돈으로 진행한다.
