# Task #41 Stage 3 보고서

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)
구현계획서: [`task_41_impl.md`](../plans/task_41_impl.md)
Stage: 3

## 단계 목적

Stage 2에서 준비한 v1 호환 읽기와 v2 단일 쓰기 경계를 실제 애플리케이션 서비스에 연결한다. 신규 방과 모든 mutation은 안정 참가자·대진 UUID 및 의미 필드를 보존하는 v2 문서만 저장하고, 기존 v1 문서는 조회만으로 갱신하지 않되 최초 실제 변경 시 문서 전체를 v2로 전환한다. 외부 `RoomSnapshot`, Server Action, Realtime 및 CAS 계약은 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room-application-service.ts` | 신규 생성·조회·CAS mutation을 v2 저장 경계에 연결하고, 대진 생성 및 상태 전환을 `playerA`·`playerB` 스냅샷과 상태별 정확한 키 구조로 변경했다. |
| `src/server/room-snapshot-projector.ts` | 참가자 ID·이름을 루트 참가자 맵에서 재조합하지 않고 대진의 player snapshot에서 직접 외부 `RoomSnapshot`으로 투영한다. |
| `src/domain/room-handicap.ts` | 저장된 player snapshot의 부수를 직접 사용할 수 있는 핸디캡 계산 진입점을 추가하면서 기존 공개 계산 경로의 동작을 유지했다. |
| `src/domain/tournament-types.ts` | 종료 상태 전환 도우미의 반환 타입을 실제 반환값인 `completed | corrected`로 좁혀 상태별 v2 매치 타입과 일치시켰다. |
| `src/domain/room-document.ts` | v1 공개 스키마가 서비스 주 경로가 아니라 명시적 legacy fixture·호환 검증용임을 주석으로 명확히 했다. |
| `tests/room-application-service.test.ts` | 신규 v2 저장, 상태별 키, v1 무쓰기 조회와 최초 mutation 최신화, UUID·스냅샷 보존, CAS·순위 회귀 검증을 추가했다. |
| `mydocs/working/task_41_stage3.md` | Stage 3 구현·검증 결과와 Stage 4 인계 사항을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 외부 `RoomSnapshot`의 참가자·대진 UUID, 이름, 라운드, 순서, 상태, 점수, 초안 및 revision 모양은 유지했다. Server Action, rate limit, Realtime payload와 저장소 인터페이스도 변경하지 않았다.

저장 본문은 승인된 v2 의미 구조로 전환했다. 참가자 이름은 키로 사용하지 않고 `playerA`·`playerB` 값 내부의 `displayName`으로 유지한다. 참가자·대진 UUID와 `roundIndex`, `sequenceIndex`, `status`, 세트 점수 및 `updatedAt`을 보존하며, 예정 대진은 점수 키 없이, 진행 대진은 `draft`만, 확정·교정 대진은 `sets`만 저장한다.

보안 검토 기준에 따라 모든 저장 데이터는 Stage 2의 엄격한 Zod 허용 목록을 통과한 뒤 사용·저장한다. v1과 v2 이외의 혼합 문서, 알 수 없는 키와 스냅샷 불일치는 계속 거부하며 사용자에게 내부 검증 세부 사항을 노출하지 않는다. 인증·인가, RLS, SQL, 비밀정보 및 로깅 경계는 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-application-service.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-match-draft-snapshot.test.ts tests/room-standings.test.ts
rg -n 'playerAMemberId|playerBMemberId|playerA|playerB|roundIndex|sequenceIndex|status|updatedAt|member\.id|match\.id' src tests
pnpm test
pnpm lint
git diff --check
```

추가 검증:

```powershell
node_modules\.bin\tsc.CMD --noEmit
```

결과:

- OK: 문서 스키마·애플리케이션 서비스 테스트 15건이 모두 통과했다.
- OK: 실시간 모델·저장 초안·순위 테스트 7건이 모두 통과했다.
- OK: 전체 테스트 169건이 모두 통과했다.
- OK: Biome가 194개 파일을 검사했고 오류나 추가 수정이 없었다.
- OK: TypeScript 무출력 타입 검사가 통과했다.
- OK: `git diff --check`가 공백 오류를 발견하지 않았다.
- OK: `rg` 점검 결과 최신 서비스·프로젝터 저장 경로는 `playerA`·`playerB`를 사용하며 `playerAMemberId`·`playerBMemberId`는 v1 호환 스키마·변환과 테스트 fixture에만 남았다.

## 잔여 위험

- 실제 Supabase `rooms.data`를 통한 v1 삽입·조회·mutation 후 v2 저장과 revision CAS 검증은 Stage 4에서 수행해야 한다.
- v2 문서를 저장한 뒤 v1만 읽는 이전 애플리케이션으로 롤백하면 해당 방을 읽을 수 없다. 배포 순서와 롤백 제약을 Stage 4 공식 문서에 명시해야 한다.
- player snapshot과 루트 참가자 정보의 일치는 대진 생성 뒤 참가자 편집 금지와 엄격한 문서 검증으로 보장한다. Stage 4 실제 JSONB 표본에서도 이 일관성을 확인해야 한다.

## 다음 단계 영향

- Stage 4에서는 로컬 Supabase에 v1 문서를 직접 넣고 단순 조회 시 무쓰기, 최초 mutation 시 v2 전체 저장, revision CAS와 상태별 JSONB 키를 검증한다.
- `scripts/verify-local-supabase.mjs`의 실제 저장 표본에서 참가자 이름이 키가 아니라 값인지, 안정 UUID와 의미 필드가 보존되는지 확인한다.
- `docs/architecture.md`에는 최종 v2 구조, 중복 허용 근거, v1 dual-read/v2 single-write 정책, 이전 버전 롤백 제약만 공식 계약으로 반영한다.
- 로컬 Supabase 스택을 시작하면 검증 성공 여부와 무관하게 종료하고 잔존 서비스가 없는지 확인한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4로 진행한다.
