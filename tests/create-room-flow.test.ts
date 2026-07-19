import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { createRoomDraft } from "../src/app/create/create-room-draft.ts";

const sourceRoot = join(process.cwd(), "src", "app");

function source(...segments: string[]) {
  return readFileSync(join(sourceRoot, ...segments), "utf8");
}

test("main room form enters the fixed create route without creating a room", () => {
  const form = source("new-room-form.tsx");

  assert.match(
    form,
    /<form action="\/create" className="grid gap-4" method="get">/,
  );
  assert.doesNotMatch(form, /useRouter|router\.push|useTransition/);
  assert.doesNotMatch(form, /createRoomAction/);
  assert.doesNotMatch(form, /useActionState/);
});

test("create route keeps the draft flow independent from room codes", () => {
  const page = source("create", "page.tsx");
  const setup = source("create", "create-room-setup.tsx");
  const setupAction = source("actions", "rooms.ts");
  const draft = createRoomDraft("League");

  assert.match(page, /CreateRoomSetup/);
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.doesNotMatch(page, /roomCode/);
  assert.match(setup, /방 번호와 공유 링크는 경기 시작 후 생성됩니다/);
  assert.match(setup, /name="draft"/);
  assert.match(setupAction, /createRoomWithSetupAction/);
  assert.match(setupAction, /createRoom\(parsed\.input\)/);
  assert.doesNotMatch(setup, /RoomClient|shareUrl|realtime/);
  assert.doesNotMatch(JSON.stringify(draft), /roomCode/);
  assert.deepEqual(draft.members, []);
  assert.equal(draft.matchFormat, "FT2");
});
