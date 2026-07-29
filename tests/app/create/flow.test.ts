import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import { createRoomDraft } from "../../../src/app/create/create-room-draft.ts";
import { readUiContractSource as readFileSync } from "../../support/ui-contract-source.ts";

const sourceRoot = join(process.cwd(), "src", "app");

function source(...segments: string[]) {
  return readFileSync(join(sourceRoot, ...segments), "utf8");
}

test("main room button enters the fixed create route without creating a room", () => {
  const form = source("_home", "new-room-form.tsx");

  assert.match(form, /<Link href="\/create">만들기<\/Link>/);
  assert.doesNotMatch(form, /Input|Label|name="name"|설정 시작/);
  assert.doesNotMatch(form, /useRouter|router\.push|useTransition|<form/);
  assert.doesNotMatch(form, /createRoomAction/);
  assert.doesNotMatch(form, /useActionState/);
});

test("create route keeps the draft flow independent from room codes", () => {
  const page = source("create", "page.tsx");
  const setup = source("create", "create-room-setup.tsx");
  const setupAction = source("_actions", "room", "actions.ts");
  const draft = createRoomDraft("League");

  assert.match(page, /CreateRoomSetup/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.doesNotMatch(page, /roomCode/);
  assert.match(setup, /경기를 시작하면 방 번호와 공유 링크가 만들어집니다/);
  assert.doesNotMatch(page, /설정을 마칠 때까지 방 번호와 공유 링크/);
  assert.doesNotMatch(setup, /지금 입력한 설정은 이 화면에서만 유지됩니다/);
  assert.equal((page + setup).match(/방 번호와 공유 링크/g)?.length, 1);
  assert.match(
    setup,
    /참가자를 5명 이상 추가하면 여러 경기 순서를 비교할 수 있습니다/,
  );
  assert.doesNotMatch(
    setup,
    /참가자를 3명 이상 추가하면 경기 순서를 선택할 수 있습니다/,
  );
  assert.match(setup, /name="draft"/);
  assert.match(setupAction, /createRoomWithSetupAction/);
  assert.match(setupAction, /createRoom\(parsed\.input\)/);
  assert.doesNotMatch(setup, /RoomClient|shareUrl|realtime/);
  assert.doesNotMatch(JSON.stringify(draft), /roomCode/);
  assert.deepEqual(draft.members, []);
  assert.equal(draft.matchFormat, "FT2");
});

test("create screen keeps a bounded mobile-first layout contract", () => {
  const page = source("create", "page.tsx");
  const setup = source("create", "create-room-setup.tsx");

  assert.match(page, /max-\[620px\]:w-\[calc\(100%_-_20px\)\]/);
  assert.match(page, /max-\[620px\]:py-6/);
  assert.match(
    setup,
    /min-\[960px\]:grid-cols-\[minmax\(0,1fr\)_minmax\(0,1fr\)\]/,
  );
  assert.match(setup, /overflow-x-auto/);
  assert.match(setup, /title=\{member\.displayName\}/);
  assert.match(setup, /size-11/);
});
