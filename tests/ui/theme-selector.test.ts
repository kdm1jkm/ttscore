import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

const selector = readFileSync(
  "src/components/ttscore/theme-selector.tsx",
  "utf8",
);
const dropdown = readFileSync("src/components/ui/dropdown-menu.tsx", "utf8");
const layout = readFileSync("src/app/layout.tsx", "utf8");

describe("ui / theme selector", () => {
  test("mounts one global theme selector outside immersive match routes", () => {
    assert.match(layout, /<ThemeSelector \/>/);
    assert.match(selector, /usePathname\(\)/);
    assert.match(selector, /\^\\\/r\\\/\[\^\/\]\+\\\/m\\\//);
    assert.match(selector, /return null/);
  });

  test("exposes five text-free themes through an accessible radio menu", () => {
    assert.match(selector, /aria-label="테마 선택"/);
    assert.match(selector, /as=\{DropdownMenuRadioGroup\}/);
    assert.match(selector, /as=\{DropdownMenuRadioItem\}/);
    for (const label of ["시스템 설정", "밝게", "어둡게", "블루", "모노"]) {
      assert.ok(
        selector.includes("aria-label={option.label}") &&
          selector.includes(`label: "${label}"`),
        `${label} option must keep an accessible name`,
      );
    }
    assert.doesNotMatch(selector, /description:/);
    assert.doesNotMatch(selector, /화면 테마|이 브라우저에 선택을 저장합니다/);
    assert.doesNotMatch(selector, /<span>테마<\/span>/);
    assert.match(selector, /import \{ Monitor \} from "lucide-react"/);
    assert.match(selector, /option\.value === "system"/);
    assert.match(
      selector,
      /as=\{Monitor\}[\s\S]*part="monitor"[\s\S]*aria-hidden="true"/,
    );
    assert.match(dropdown, /DropdownMenuPrimitive\.RadioGroup/);
    assert.match(dropdown, /DropdownMenuPrimitive\.RadioItem/);
    assert.match(dropdown, /DropdownMenuPrimitive\.ItemIndicator/);
  });

  test("persists selection and follows system changes only in system mode", () => {
    assert.match(selector, /readThemePreference/);
    assert.match(selector, /writeThemePreference/);
    assert.match(selector, /applyThemePreference/);
    assert.match(selector, /preference !== "system"/);
    assert.match(selector, /addEventListener\("change", apply\)/);
    assert.match(selector, /removeEventListener\("change", apply\)/);
  });

  test("keeps the floating trigger inside the viewport safe area", () => {
    assert.match(selector, /safe-area-inset-bottom/);
    assert.match(selector, /safe-area-inset-right/);
    assert.match(selector, /size-11 rounded-full/);
    assert.match(selector, /<ThemeSwatch \/>/);
    assert.match(selector, /left-0 w-1\/2/);
    assert.match(selector, /right-0 w-1\/2/);
  });
});
