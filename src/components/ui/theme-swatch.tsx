import { cn } from "@/lib/utils";

type ThemeSwatchPalette = "light" | "dark" | "blue" | "mono";

const surfaceClasses: Record<ThemeSwatchPalette, string> = {
  light: "bg-[#f6f7f9]",
  dark: "bg-[#111315]",
  blue: "bg-[#f6f7f9]",
  mono: "bg-[#f6f7f9]",
};

const accentClasses: Record<ThemeSwatchPalette, string> = {
  light: "bg-[#0f7f5b]",
  dark: "bg-[#60a5fa]",
  blue: "bg-[#2563eb]",
  mono: "bg-[#334155]",
};

export function ThemeSwatch({ palette }: { palette?: ThemeSwatchPalette }) {
  return (
    <span
      aria-hidden="true"
      className="relative size-5 overflow-hidden rounded-full border border-foreground/25 bg-background"
    >
      <span
        className={cn(
          "absolute inset-y-0 left-0 w-1/2 bg-background",
          palette ? surfaceClasses[palette] : undefined,
        )}
      />
      <span
        className={cn(
          "absolute inset-y-0 right-0 w-1/2 bg-primary",
          palette ? accentClasses[palette] : undefined,
        )}
      />
    </span>
  );
}
