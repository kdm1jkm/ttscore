# 구현계획서

수행계획서: [`task_111.md`](task_111.md)
GitHub Issue: [#111](https://github.com/kdm1jkm/ttscore/issues/111)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 개발 Origin 설정 일반화 | `next.config.ts`, `mydocs/working/task_111_stage1.md` | 설정 diff, 기본 Origin·환경변수 조합 검토, `git diff --check` |
| 2 | 정적·자동 검증 | 검증 결과 및 `mydocs/working/task_111_stage2.md` | `pnpm lint`, `pnpm build`, 환경변수 입력 사례 |
| 3 | 개발 서버 통합 검증 | `mydocs/working/task_111_stage3.md` | 포트 `10111`의 dev/start, HMR, 종료·포트 해제 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 제품 문서 변경은 없으며, 단계 보고서는
하이퍼-워터폴 작업 산출물 위치에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_111_stage{N}.md` | OK | 작업 단계의 검증·승인 기록이다. |
| 제품 문서 | 해당 없음 | 해당 없음 | OK | 개발 설정만 변경하고 공식 제품 문서는 수정하지 않는다. |

## Stage 1 — 개발 Origin 설정 일반화

### 산출물

수정:

- `next.config.ts`

보고:

- `mydocs/working/task_111_stage1.md`

### 변경 내용

- `allowedDevOrigins`의 기존 고정 개인 주소를 제거한다.
- `localhost`와 `127.0.0.1`을 기본 목록으로 둔다.
- `ALLOWED_DEV_ORIGINS`를 쉼표로 분리하고 빈 항목을 필터링한 뒤 기본 목록에
  추가한다.
- 실제 개인 주소는 코드·문서·커밋에 기록하지 않는다.

### 검증

```bash
git diff -- next.config.ts
rg -n -S "allowedDevOrigins|ALLOWED_DEV_ORIGINS" next.config.ts
git diff --check
```

구현 후 Stage 1 보고서를 작성할 때 위 명령 결과와 기본값·환경변수 조합 검토 결과를
기록한다.

### 커밋

```text
Task #111 Stage 1: 개발 Origin 환경변수 주입 추가
```

## Stage 2 — 정적·자동 검증

### 산출물

보고:

- `mydocs/working/task_111_stage2.md`

### 변경 내용

- Stage 1의 설정이 TypeScript와 Next 설정 타입에 맞는지 확인한다.
- 의존성 설치 상태를 확인하고 lint·build를 실행한다.
- 환경변수 미설정, 단일 값, 복수 값, 빈 값이 요구된 방식으로 처리되는지 확인한다.

### 검증

```bash
pnpm lint
pnpm build
git diff --check
```

### 커밋

```text
Task #111 Stage 2: 개발 Origin 설정 자동 검증
```

## Stage 3 — 개발 서버 통합 검증

### 산출물

보고:

- `mydocs/working/task_111_stage3.md`

### 변경 내용

- 환경변수 미설정 상태에서 기본 로컬 Origin과 HMR을 확인한다.
- 개인 개발 Origin은 로컬 셸 환경에서만 임시로 설정해 개발 서버 접근과 HMR을
  확인한다.
- Issue 번호 규칙에 따라 포트 `10111`을 사용하고 검증 후 서버를 종료한다.
- `pnpm dev`와 `pnpm start`가 남긴 프로세스·포트를 정리한다.

### 검증

```bash
pnpm dev -p 10111
pnpm start -p 10111
git status --short
git diff --check
```

개발 서버와 production start는 각각 실행 결과를 확인한 뒤 종료한다. 포트 `10111`이
점유 중이면 다른 포트로 바꾸지 않고 원인을 확인한다.

### 커밋

```text
Task #111 Stage 3: 개발 Origin 통합 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 개인 주소는 검증 로그나 저장소 산출물에 기록하지 않는다.
- 로컬 `node_modules/next/dist/docs`가 없는 상태이므로 구현 근거는 Issue의 공식
  Next.js 문서 링크와 기존 `next.config.ts` 패턴을 사용하며, 설치 후 타입·빌드 검증으로
  실제 지원 여부를 확인한다.

## 커밋

- 구현계획서 작성 커밋: `Task #111: 구현 계획서 작성`
- 각 Stage는 단계 산출물과 `mydocs/working/task_111_stage{N}.md`를 하나의 커밋으로
  묶는다.
- 커밋 메시지는 위 Stage별 형식을 사용한다.

## 단계 의존성

- Stage 1은 `next.config.ts` 변경과 정적 설정 검토를 완료한 뒤 보고한다.
- Stage 2는 Stage 1 커밋과 승인 후 실행한다.
- Stage 3은 Stage 2 검증·보고와 승인 후 실행한다.

## 위험과 대응

- **Next.js 설정 타입 호환성**: 로컬 문서와 의존성이 아직 설치되지 않았다. 공식
  문서 기준으로 최소 변경을 적용하고 `pnpm lint`, `pnpm build`에서 확인한다.
- **기본 Origin 누락**: 환경변수 배열을 조합하는 과정에서 기본값이 사라질 수 있다.
  `localhost`, `127.0.0.1`을 배열 앞에 명시하고 정적 검토와 개발 서버 검증을 수행한다.
- **개인 주소 노출**: 셸 환경변수의 실제 값이 로그·문서에 남을 수 있다. 값 자체를
  산출물에 기록하지 않고 placeholder 없는 검증 결과만 남긴다.
- **개발 서버 잔류**: 검증 후 포트가 남을 수 있다. 각 명령을 종료하고 포트 `10111`의
  점유 여부를 확인한다.

## 승인 요청 사항

- Stage 1~3의 산출물·검증 명령·커밋 메시지
- 기본 Origin을 `localhost`, `127.0.0.1`로 유지하는 방향
- 개인 개발 Origin을 `ALLOWED_DEV_ORIGINS`에서만 주입하는 범위
- Stage별 완료 후 보고·승인을 거쳐 다음 Stage로 진행하는 절차
