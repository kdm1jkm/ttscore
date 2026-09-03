import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { createRoomDraft } from "../../../src/app/create/create-room-draft.ts";

const sourceRoot = join(process.cwd(), "src", "app");

function source(...segments: string[]) {
  return readFileSync(join(sourceRoot, ...segments), "utf8");
}

test("main offers setup and immediate one-on-one creation paths", () => {
  const form = source("_home", "new-room-form.tsx");
  const actions = source("_actions", "room", "actions.ts");

  assert.match(form, /<Link href="\/create">만들기<\/Link>/);
  assert.match(form, /createOneOnOneRoomAction/);
  assert.match(form, /useActionState/);
  assert.match(form, /<form action=\{action\}/);
  assert.match(form, /1:1 경기 바로 만들기/);
  assert.match(form, /disabled=\{pending\}/);
  assert.match(actions, /export async function createOneOnOneRoomAction/);
  assert.match(actions, /checkRoomCreateRateLimit\(\)/);
  assert.match(actions, /createRoom\(oneOnOneRoomCreationInput\(\)\)/);
  assert.match(actions, /redirect\(`\/r\/\$\{code\}`\)/);
  assert.doesNotMatch(form, /Input|Label|name="name"|설정 시작/);
  assert.doesNotMatch(form, /useRouter|router\.push|useTransition/);
  assert.doesNotMatch(form, /createRoomAction/);
});

test("one-on-one preset matches normal two-member room defaults", async () => {
  const modulePath = join(sourceRoot, "_actions", "room", "one-on-one-room.ts");

  assert.equal(
    existsSync(modulePath),
    true,
    "one-on-one server preset module must exist",
  );

  const { oneOnOneRoomCreationInput } = (await import(
    pathToFileURL(modulePath).href
  )) as {
    oneOnOneRoomCreationInput: () => unknown;
  };

  assert.deepEqual(oneOnOneRoomCreationInput(), {
    detailedScoreEnabled: true,
    handicap: { enabled: false },
    matchFormat: "FT2",
    members: [
      { displayName: "선수 1", skillLevel: 10 },
      { displayName: "선수 2", skillLevel: 10 },
    ],
    name: "",
    scheduleVariant: 0,
    shuffleEnabled: false,
  });
});

test("one-on-one creation exposes safe rate-limit and storage failures", () => {
  const form = source("_home", "new-room-form.tsx");
  const actions = source("_actions", "room", "actions.ts");

  assert.match(
    actions,
    /function createOneOnOneRoomAction[\s\S]*checkRoomCreateRateLimit\(\)[\s\S]*return \{ message: rateLimitMessage \}[\s\S]*try \{[\s\S]*createRoom\(oneOnOneRoomCreationInput\(\)\)[\s\S]*\} catch \{[\s\S]*return \{ message: createRoomFailureMessage \}/,
  );
  assert.match(form, /const \[state, action, pending\] = useActionState/);
  assert.match(form, /aria-live="polite"/);
  assert.match(form, /role="alert"/);
  assert.match(form, /\{state\.message\}/);
  assert.match(form, /disabled=\{pending\}/);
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
  assert.match(setup, /className="size-11"/);
});
