"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

const segmentedButtonClass =
  "h-7 px-3 text-[13px] aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90";

function inactiveClass(active: boolean) {
  return active
    ? ""
    : "bg-transparent text-muted-foreground shadow-none hover:bg-accent hover:text-primary";
}

export function SegmentedButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-pressed={active}
      className={`${segmentedButtonClass} ${inactiveClass(active)}`}
      onClick={onClick}
      size="sm"
      type="button"
      variant={active ? "default" : "ghost"}
    >
      {label}
    </Button>
  );
}

export function SegmentedLink({
  active,
  href,
  label,
}: {
  active: boolean;
  href: string;
  label: string;
}) {
  return (
    <Button
      asChild
      aria-pressed={active}
      className={`${segmentedButtonClass} ${inactiveClass(active)}`}
      size="sm"
      variant={active ? "default" : "ghost"}
    >
      <Link href={href}>{label}</Link>
    </Button>
  );
}
