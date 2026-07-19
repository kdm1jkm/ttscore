# 단계 보고서

GitHub Issue: [#111](https://github.com/kdm1jkm/ttscore/issues/111)
구현계획서: [`task_111_impl.md`](../plans/task_111_impl.md)
Stage: 1

## 단계 목적

개발 서버의 고정 개인 Origin을 제거하고, 기본 로컬 Origin과 셸 환경변수 기반 추가
Origin을 `allowedDevOrigins`에 조합한다. 구현계획서의 Stage 1인 개발 Origin 설정
일반화를 완료했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `next.config.ts` | `ALLOWED_DEV_ORIGINS`를 쉼표로 분리·필터링하고 `localhost`, `127.0.0.1` 뒤에 펼쳐 추가하도록 변경했다. 고정 개인 주소는 제거했다. |
| `mydocs/working/task_111_stage1.md` | Stage 1 구현 및 정적 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이므로 문서 본문 무손실 여부는 해당 없음이다. `headers`, `poweredByHeader`,
`reactCompiler` 및 production 관련 설정은 변경하지 않았고, `allowedDevOrigins`의
개발 Origin 공급 방식만 변경했다.

## 검증 결과

실행 명령:

```bash
git diff -- next.config.ts
rg -n -S "allowedDevOrigins|ALLOWED_DEV_ORIGINS" next.config.ts
git diff --check
```

결과:

- `git diff -- next.config.ts`: 기본 `localhost`, `127.0.0.1`과 환경변수 목록 조합이
  반영되었고 기존 고정 개인 주소가 제거되었음을 확인했다.
- `rg -n -S "allowedDevOrigins|ALLOWED_DEV_ORIGINS" next.config.ts`: 환경변수 분리·필터링
  코드와 기본 목록 조합 코드가 확인됐다.
- `git diff --check`: 경고 없이 통과했다.
- `pnpm lint`, `pnpm build`, 개발 서버 HMR 검증은 구현계획서에 따라 Stage 2·3에서
  수행한다.

## 잔여 위험

- 로컬 `node_modules/next/dist/docs`와 Next 의존성이 현재 설치되어 있지 않아 Stage 1에서
  Next 타입·빌드 검증은 수행하지 못했다. Stage 2에서 의존성 설치 상태를 확인하고
  lint·build로 검증한다.
- 환경변수 값에 공백이 포함된 경우의 정규화는 이번 승인 범위의 단순 `split`·`filter`
  처리에 포함하지 않았다.

## 다음 단계 영향

- Stage 2는 현재 설정을 기준으로 TypeScript 타입, lint, build와 환경변수 입력 사례를
  검증한다.
- Stage 3은 Issue 번호 기반 포트 `10111`에서 기본 로컬 Origin 및 추가 개발 Origin의
  dev/start와 HMR을 확인한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
