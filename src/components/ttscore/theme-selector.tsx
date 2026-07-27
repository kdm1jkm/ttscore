"use client";

import { Monitor } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  applyThemePreference,
  parseThemePreference,
  readThemePreference,
  type ThemePreference,
  writeThemePreference,
} from "@/lib/theme-preferences";
import { cn } from "@/lib/utils";

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

const themeOptions: ReadonlyArray<{
  accentClass?: string;
  label: string;
  surfaceClass?: string;
  value: ThemePreference;
}> = [
  {
    value: "system",
    label: "시스템 설정",
  },
  {
    value: "light",
    label: "밝게",
    surfaceClass: "bg-[#f6f7f9]",
    accentClass: "bg-[#0f7f5b]",
  },
  {
    value: "dark",
    label: "어둡게",
    surfaceClass: "bg-[#0f172a]",
    accentClass: "bg-[#60a5fa]",
  },
  {
    value: "blue",
    label: "블루",
    surfaceClass: "bg-[#f6f7f9]",
    accentClass: "bg-[#2563eb]",
  },
  {
    value: "mono",
    label: "모노",
    surfaceClass: "bg-[#f6f7f9]",
    accentClass: "bg-[#334155]",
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
    <div className="fixed bottom-[max(.75rem,env(safe-area-inset-bottom))] right-[max(.75rem,env(safe-area-inset-right))] z-40">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label="테마 선택"
            className="size-11 rounded-full border-border/80 bg-card/95 p-0 shadow-[0_8px_28px_rgb(17_24_39_/_16%)] backdrop-blur-sm hover:border-primary/45"
            type="button"
            variant="outline"
          >
            <ThemeDisc />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          aria-label="테마 선택"
          className="min-w-0 p-1.5"
          side="top"
        >
          <DropdownMenuRadioGroup
            className="flex items-center gap-1"
            onValueChange={selectTheme}
            value={preference}
          >
            {themeOptions.map((option) => (
              <DropdownMenuRadioItem
                aria-label={option.label}
                className="size-10 justify-center p-0 data-[state=checked]:bg-accent data-[state=checked]:ring-2 data-[state=checked]:ring-primary/45 data-[highlighted]:bg-muted"
                indicator={false}
                key={option.value}
                value={option.value}
              >
                {option.value === "system" ? (
                  <Monitor aria-hidden="true" className="size-5" />
                ) : (
                  <ThemeDisc
                    accentClass={option.accentClass}
                    surfaceClass={option.surfaceClass}
                  />
                )}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function ThemeDisc({
  accentClass,
  surfaceClass,
}: {
  accentClass?: string;
  surfaceClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className="relative size-5 overflow-hidden rounded-full border border-foreground/25 bg-background"
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0 w-1/2 bg-background",
          surfaceClass,
        )}
      />
      <span
        className={cn(
          "absolute inset-y-0 right-0 w-1/2 bg-primary",
          accentClass,
        )}
      />
    </span>
  );
}
