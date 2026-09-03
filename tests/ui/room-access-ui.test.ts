import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";

describe("ui / room access ui", () => {
  const roomRouteDirectory = join(
    process.cwd(),
    "src",
    "app",
    "r",
    "[roomCode]",
  );
  const uiComponentDirectory = join(process.cwd(), "src", "components", "ui");
  const roomSetupDirectory = join(
    process.cwd(),
    "src",
    "components",
    "ttscore",
    "room-setup",
  );

  function source(...segments: string[]) {
    return readFileSync(join(roomRouteDirectory, ...segments), "utf8");
  }

  test("edit room exposes one share menu with a read-only checkbox", () => {
    const share = source("_room", "room-share.tsx");
    const header = source("_room", "room-page-header.tsx");
    const dropdownMenu = readFileSync(
      join(uiComponentDirectory, "dropdown-menu.tsx"),
      "utf8",
    );

    assert.match(share, /const shareTargets = \[/);
    assert.match(share, /\{ label: "편집", value: "edit" \}/);
    assert.match(share, /\{ label: "읽기 전용", value: "view" \}/);
    assert.match(share, /<DropdownMenuTrigger asChild>/);
    assert.match(share, /<DropdownMenuCheckboxItem/);
    assert.match(share, /checked=\{shareKind === "view"\}/);
    assert.match(share, /setShareKind\(checked \? "view" : "edit"\)/);
    assert.match(share, /onSelect=\{\(event\) => event\.preventDefault\(\)\}/);
    assert.match(share, /읽기 전용\s+<\/DropdownMenuCheckboxItem>/);
    assert.match(share, /const \[copiedShareKind, setCopiedShareKind\]/);
    assert.match(share, /<span aria-live="polite">/);
    assert.match(share, /`\$\{copiedShareLabel\} 링크 복사됨`/);
    assert.match(share, /<Copy \/>\s*링크 복사/);
    assert.match(share, /<QrCode \/>\s*QR 표시/);
    assert.match(share, /import \{ roomShareUrlAtOrigin \}/);
    assert.match(
      share,
      /roomShareUrlAtOrigin\(shareUrls\[target\], window\.location\.origin\)/,
    );
    assert.match(share, /copyText\(currentShareUrl\(shareKind\)\)/);
    assert.match(share, /window\.clearTimeout\(copiedResetTimer\.current\)/);
    assert.match(share, /setCopiedShareKind\(shareKind\)/);
    assert.match(share, /setQrShareUrl\(currentShareUrl\(shareKind\)\)/);
    assert.match(share, /shareUrl=\{qrShareUrl\}/);
    assert.doesNotMatch(share, /useState\(window\.location\.origin\)/);
    assert.doesNotMatch(share, /aria-pressed=/);
    assert.doesNotMatch(share, /\{shareLabel\} 링크 복사/);
    assert.doesNotMatch(share, /\{shareLabel\} QR 표시/);
    assert.doesNotMatch(share, /\{target\.label\} 링크 복사/);
    assert.match(dropdownMenu, /DropdownMenuPrimitive\.CheckboxItem/);
    assert.match(dropdownMenu, /DropdownMenuPrimitive\.ItemIndicator/);
    assert.match(header, /canEdit && !isSetupPhase && room\.shareUrls/);
  });

  test("room setup participant input submits when Enter is pressed", () => {
    const memberForm = source("_controls", "room-add-member-form.tsx");

    assert.match(memberForm, /name="displayName"/);
    assert.match(memberForm, /placeholder="이름 입력 후 Enter"/);
    assert.match(memberForm, /if \(event\.key !== "Enter"\)/);
    assert.match(memberForm, /event\.preventDefault\(\)/);
    assert.match(memberForm, /event\.currentTarget\.form\?\.requestSubmit\(\)/);
  });

  test("schedule and choice controls expose shared selection states", () => {
    const schedule = readFileSync(
      join(roomSetupDirectory, "schedule-picker.tsx"),
      "utf8",
    );
    const choiceGroup = readFileSync(
      join(uiComponentDirectory, "choice-group.tsx"),
      "utf8",
    );

    assert.match(schedule, /<fieldset className=/);
    assert.match(schedule, /<legend className=/);
    assert.match(schedule, /aria-label=\{`경기 순서 \$\{orderText\}`\}/);
    assert.match(schedule, /aria-pressed=\{selected === option\.index\}/);
    assert.match(schedule, /focus-visible:ring-offset-2/);
    assert.match(schedule, /참가자 번호 기준/);
    assert.match(choiceGroup, /disabled=\{disabled\}/);
    assert.match(choiceGroup, /focus-within:border-ring/);
    assert.match(choiceGroup, /data-\[disabled\]:opacity-50/);
    assert.match(
      choiceGroup,
      /border-primary bg-primary text-primary-foreground/,
    );
    assert.match(choiceGroup, /aria-pressed=\{active\}/);
    assert.doesNotMatch(
      choiceGroup,
      /border-transparent text-muted-foreground/,
    );
  });

  test("view room hides write controls while retaining match detail links", () => {
    const roomClient = source("_room", "room-client.tsx");
    const header = source("_room", "room-page-header.tsx");
    const matches = source("_matches", "room-matches.tsx");
    const matchInput = source("m", "[matchIndex]", "match-input-client.tsx");
    const winnerInput = source(
      "m",
      "[matchIndex]",
      "winner-only-match-input.tsx",
    );
    const matchRow = source("_matches", "room-match-row.tsx");
    const matrixCell = source("_matrix", "room-matrix-cell.tsx");
    const matchControls = source("m", "[matchIndex]", "match-input-layout.tsx");
    const scoreControls = source(
      "m",
      "[matchIndex]",
      "match-score-controls.tsx",
    );
    const readOnlyScreen = source(
      "m",
      "[matchIndex]",
      "match-read-only-screen.tsx",
    );
    const scoreboardSurface = source(
      "m",
      "[matchIndex]",
      "match-scoreboard-surface.tsx",
    );

    assert.match(roomClient, /isSetupPhase && canEdit/);
    assert.match(
      header,
      /canEdit && !isSetupPhase && room\.phase !== "completed"/,
    );
    assert.match(
      matches,
      /scoreMode === "detailed" && canEdit && editor\.editTarget/,
    );
    assert.match(matchInput, /isRoomCompleted \|\| room\.access === "view"/);
    assert.match(winnerInput, /readOnly: access === "view"/);
    assert.match(matchInput, /matchServeDisplay/);
    assert.match(matchInput, /ensureServer\(\)/);
    assert.match(matchControls, /서브 바꾸기/);
    assert.match(
      matchInput,
      /onServerSwap=\{serveDisplay \? swapServer : undefined\}/,
    );
    assert.doesNotMatch(scoreControls, /현재 서브/);
    assert.match(scoreboardSurface, /현재 서브/);
    assert.match(scoreboardSurface, /inline-flex shrink-0/);
    assert.match(scoreboardSurface, /size-2 rounded-full bg-primary/);
    assert.match(readOnlyScreen, /ScoreboardPlayerHeader/);
    assert.doesNotMatch(matchInput, /ServerSwapButton|서브 교환/);
    assert.doesNotMatch(winnerInput, /ensureServer|서브 바꾸기/);
    assert.doesNotMatch(winnerInput, /playerAScore: 1|playerBScore: 1/);
    assert.match(matchRow, /\{canEdit \? "결과 입력" : "결과 보기"\}/);
    assert.match(matrixCell, /\{canEdit \? "결과 입력" : "결과 보기"\}/);
    assert.match(matrixCell, /className="absolute inset-0/);
    assert.match(matchRow, /className="min-h-11 min-w-11/);
  });

  test("room routes share one provider subscription", () => {
    const layout = source("layout.tsx");
    const provider = source("_live", "room-live-provider.tsx");
    const liveModel = source("_live", "room-live-model.ts");
    const matchSync = source("m", "[matchIndex]", "use-match-score-sync.ts");
    const winnerInput = source(
      "m",
      "[matchIndex]",
      "winner-only-match-input.tsx",
    );

    assert.match(
      layout,
      /<RoomRealtimeProvider key={roomCode} initialSnapshot/,
    );
    assert.match(
      provider,
      /realtime\.subscribe\(initialSnapshot\.room\.realtimeKey/,
    );
    assert.match(provider, /return realtime\.subscribe\(/);
    assert.match(
      liveModel,
      /initialRoomRealtimeState\(\s*snapshot\.room\.realtimeKey/,
    );
    assert.match(liveModel, /event\.roomCode !== state\.roomCode/);
    assert.doesNotMatch(matchSync, /subscribe\(/);
    assert.doesNotMatch(winnerInput, /subscribe\(/);
  });

  test("realtime retry and database polling stay in separate boundaries", () => {
    const liveState = source("_live", "room-live-state.ts");
    const provider = source("_live", "room-live-provider.tsx");
    const realtime = source("_live", "supabase-room-realtime.ts");

    assert.doesNotMatch(liveState, /router\.refresh|recoveryRequired|recover/);
    assert.doesNotMatch(
      realtime,
      /router\.refresh|replay|room:changed|onReconnect/,
    );
    assert.match(realtime, /roomRealtimeBroadcastEventNames\.authoritative/);
    assert.match(provider, /createRoomPollingController/);
    assert.match(provider, /refresh: \(\) => router\.refresh\(\)/);
    assert.match(provider, /onConnectionState/);
  });

  test("detailed score edit toggles a local scoreboard without changing access", () => {
    const matchInput = source("m", "[matchIndex]", "match-input-client.tsx");
    const matchLayout = source("m", "[matchIndex]", "match-input-layout.tsx");
    const winnerInput = source(
      "m",
      "[matchIndex]",
      "winner-only-match-input.tsx",
    );

    assert.match(matchInput, /useState<"input" \| "scoreboard">\("input"\)/);
    assert.match(matchInput, /setViewMode\("scoreboard"\)/);
    assert.match(matchInput, /room\.access !== "view"/);
    assert.match(matchInput, /useScoreboardFullscreen\(scoreboardActive\)/);
    assert.match(matchLayout, />\s*점수판으로 전환\s*</);
    assert.match(matchLayout, />\s*점수 입력으로 돌아가기\s*</);
    assert.doesNotMatch(winnerInput, /점수판으로 전환/);
  });

  test("detailed score read-only view receives active points before final fallback", () => {
    const matchInput = source("m", "[matchIndex]", "match-input-client.tsx");
    const readOnlyScreen = source(
      "m",
      "[matchIndex]",
      "match-read-only-screen.tsx",
    );

    assert.match(
      matchInput,
      /const readOnlyScoreboardScore =\s*room\.access === "view" && !isRoomCompleted && !initialIsFinal\s*\? scoreboardScore\s*: undefined;/,
    );
    assert.match(
      matchInput,
      /if \(isRoomCompleted \|\| room\.access === "view"\) \{[\s\S]*scoreboardScore=\{readOnlyScoreboardScore\}/,
    );
    assert.match(
      matchInput,
      /if \(scoreboardActive\) \{[\s\S]*scoreboardScore=\{scoreboardScore\}/,
    );
    assert.match(
      readOnlyScreen,
      /const setScore = setWinsForDisplay\(sets, scoringRule, swapped\)/,
    );
    assert.match(
      readOnlyScreen,
      /const mainScore = scoreboardScore \?\? setScore/,
    );
  });

  test("setup room keeps post-creation UI separate from the realtime boundary", () => {
    const client = source("_room", "room-client.tsx");
    const header = source("_room", "room-page-header.tsx");
    const provider = source("_live", "room-live-provider.tsx");
    const sortPreferences = source("_room", "use-room-sort-preferences.ts");

    assert.match(client, /useRoomSortPreferences\(roomCode, !isSetupPhase\)/);
    assert.match(header, /canEdit && !isSetupPhase && room\.shareUrls/);
    assert.match(provider, /realtime\.subscribe\(/);
    assert.doesNotMatch(provider, /enabled/);
    assert.match(sortPreferences, /if \(!enabled\) return/);
  });
});
