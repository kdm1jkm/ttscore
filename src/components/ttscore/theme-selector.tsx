"use client";

import { Monitor } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeSelectorAppearance } from "@/components/ui/appearance/ttscore/theme-selector";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeSwatch } from "@/components/ui/theme-swatch";
import {
  applyThemePreference,
  parseThemePreference,
  readThemePreference,
  type ThemePreference,
  writeThemePreference,
} from "./theme-preferences.ts";

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

const themeOptions: ReadonlyArray<{
  label: string;
  value: ThemePreference;
}> = [
  {
    value: "system",
    label: "시스템 설정",
  },
  {
    value: "light",
    label: "밝게",
  },
  {
    value: "dark",
    label: "어둡게",
  },
  {
    value: "blue",
    label: "블루",
  },
  {
    value: "mono",
    label: "모노",
  },
];

export function ThemeSelector() {
  const pathname = usePathname();
  const [preference, setPreference] = useState<ThemePreference>(() => {
    if (typeof window === "undefined") return "system";

    const domPreference = document.documentElement.dataset.themePreference;
    return domPreference
      ? parseThemePreference(domPreference)
      : readThemePreference(window.localStorage);
  });

  useEffect(() => {
    const media = window.matchMedia(SYSTEM_DARK_QUERY);
    const apply = () => {
      applyThemePreference(document.documentElement, preference, media.matches);
    };

    apply();
    if (preference !== "system") return;

    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [preference]);

  if (/^\/r\/[^/]+\/m\/[^/]+/.test(pathname)) return null;

  function selectTheme(value: string) {
    const nextPreference = parseThemePreference(value);
    const systemPrefersDark = window.matchMedia(SYSTEM_DARK_QUERY).matches;

    applyThemePreference(
      document.documentElement,
      nextPreference,
      systemPrefersDark,
    );
    writeThemePreference(window.localStorage, nextPreference);
    setPreference(nextPreference);
  }

  return (
    <ThemeSelectorAppearance as="div" part="div">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ThemeSelectorAppearance
            as={Button}
            part="button"
            aria-label="테마 선택"
            type="button"
            variant="outline"
          >
            <ThemeSwatch />
          </ThemeSelectorAppearance>
        </DropdownMenuTrigger>
        <ThemeSelectorAppearance
          as={DropdownMenuContent}
          part="dropdownMenuContent"
          align="end"
          aria-label="테마 선택"
          side="top"
        >
          <ThemeSelectorAppearance
            as={DropdownMenuRadioGroup}
            part="dropdownMenuRadioGroup"
            onValueChange={selectTheme}
            value={preference}
          >
            {themeOptions.map((option) => (
              <ThemeSelectorAppearance
                as={DropdownMenuRadioItem}
                part="dropdownMenuRadioItem"
                aria-label={option.label}
                indicator={false}
                key={option.value}
                value={option.value}
              >
                {option.value === "system" ? (
                  <ThemeSelectorAppearance
                    as={Monitor}
                    part="monitor"
                    aria-hidden="true"
                  />
                ) : (
                  <ThemeSwatch palette={option.value} />
                )}
              </ThemeSelectorAppearance>
            ))}
          </ThemeSelectorAppearance>
        </ThemeSelectorAppearance>
      </DropdownMenu>
    </ThemeSelectorAppearance>
  );
}
