# 단계 보고서

GitHub Issue: [#111](https://github.com/kdm1jkm/ttscore/issues/111)
구현계획서: [`task_111_impl.md`](../plans/task_111_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 변경한 `allowedDevOrigins` 설정이 프로젝트의 TypeScript·lint·build
검증을 통과하는지 확인하고, 환경변수 미설정·단일 값·복수 값·빈 항목 입력이 기본
Origin을 보존하면서 의도대로 처리되는지 검증했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_111_stage2.md` | Stage 2 자동 검증 및 환경변수 조합 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경은 없으며 Stage 1의 `next.config.ts`를 그대로 검증했다. 저장소 추적 파일에는
개인 개발 주소를 추가하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm build
node -e "const parse = value => ['localhost','127.0.0.1', ...(value?.split(',').filter(Boolean) ?? [])]; const cases = [undefined, 'dev-lan-host.example', 'dev-lan-host.example,dev-vpn-host.example', 'dev-lan-host.example,,dev-vpn-host.example,']; for (const value of cases) console.log(JSON.stringify(parse(value)));"
git diff --check
```

결과:

- `pnpm install --frozen-lockfile`: lockfile 변경 없이 의존성 설치 완료.
- `pnpm lint`: `Checked 218 files in 90ms. No fixes applied.`로 통과.
- `pnpm build`: Next.js 16.2.10 production build, TypeScript, 정적 페이지 생성까지
  성공.
- 환경변수 조합 확인:
  - 미설정: `['localhost', '127.0.0.1']`
  - 단일 값: 기본 목록 뒤에 단일 값 추가
  - 복수 값: 기본 목록 뒤에 순서대로 추가
  - 빈 항목 포함: 빈 항목 제거 후 유효한 값만 추가
- `git diff --check`: 경고 없이 통과.
- 최초 일반 샌드박스 실행에서는 pnpm 상태 데이터베이스 권한 오류가 발생했으나,
  승인된 실행 환경에서 동일 명령을 재실행해 검증을 완료했다.

## 잔여 위험

- 실제 개발 Origin을 사용한 브라우저 HMR 및 cross-origin 동작은 Stage 3에서 확인해야
  한다.
- 값 앞뒤 공백은 현재 승인된 `split`·`filter` 동작상 정규화하지 않는다.

## 다음 단계 영향

- Stage 3은 검증 포트 `10111`에서 환경변수 미설정 상태와 추가 개발 Origin 설정 상태의
  dev/start, HMR 및 서버 종료·포트 해제를 확인한다.
- Stage 2 검증으로 Next.js 타입·build 호환성이 확인되었으므로 추가 코드 변경 없이
  통합 검증을 진행한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 통합 검증으로 진행한다.
