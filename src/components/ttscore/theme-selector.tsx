"use client";

import { Monitor, Moon, Sun } from "lucide-react";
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

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

const themeOptions: ReadonlyArray<{
  description: string;
  icon: "system" | "light" | "dark" | "blue" | "mono";
  label: string;
  value: ThemePreference;
}> = [
  {
    value: "system",
    label: "시스템 설정",
    description: "기기의 밝기 설정을 따라갑니다",
    icon: "system",
  },
  {
    value: "light",
    label: "밝게",
    description: "초록색 탁구대 색상의 밝은 화면",
    icon: "light",
  },
  {
    value: "dark",
    label: "어둡게",
    description: "눈부심을 줄인 어두운 화면",
    icon: "dark",
  },
  {
    value: "blue",
    label: "블루",
    description: "파란색 탁구대 포인트",
    icon: "blue",
  },
  {
    value: "mono",
    label: "모노",
    description: "차분한 무채색 포인트",
    icon: "mono",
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
            className="h-11 rounded-full border-border/80 bg-card/95 px-3 shadow-[0_8px_28px_rgb(17_24_39_/_16%)] backdrop-blur-sm hover:border-primary/45"
            title="테마 선택"
            type="button"
            variant="outline"
          >
            <RacketMark />
            <span>테마</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64" side="top">
          <div className="px-2.5 pb-1.5 pt-2">
            <p className="m-0 text-xs font-black text-foreground">화면 테마</p>
            <p className="m-0 mt-0.5 text-[11px] font-semibold text-muted-foreground">
              이 브라우저에 선택을 저장합니다
            </p>
          </div>
          <DropdownMenuRadioGroup
            onValueChange={selectTheme}
            value={preference}
          >
            {themeOptions.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                <ThemeOptionIcon icon={option.icon} />
                <span className="grid min-w-0 gap-0.5">
                  <span>{option.label}</span>
                  <span className="text-[11px] font-semibold leading-tight text-muted-foreground">
                    {option.description}
                  </span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function RacketMark() {
  return (
    <span
      aria-hidden="true"
      className="relative size-4 overflow-hidden rounded-full border border-foreground/20 bg-foreground"
    >
      <span className="absolute inset-y-0 left-0 w-1/2 bg-destructive" />
      <span className="absolute inset-y-0 right-0 w-1/2 bg-night" />
    </span>
  );
}

function ThemeOptionIcon({
  icon,
}: {
  icon: (typeof themeOptions)[number]["icon"];
}) {
  if (icon === "system") return <Monitor aria-hidden="true" />;
  if (icon === "light") return <Sun aria-hidden="true" />;
  if (icon === "dark") return <Moon aria-hidden="true" />;

  return (
    <span
      aria-hidden="true"
      className={`size-4 rounded-full border border-foreground/15 ${
        icon === "blue" ? "bg-[#2563eb]" : "bg-[#334155]"
      }`}
    />
  );
}
