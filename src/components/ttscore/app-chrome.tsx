import Link from "next/link";
import type * as React from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function Shell({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      className={cn(
        "mx-auto w-[min(1240px,calc(100%_-_32px))] max-[620px]:w-[min(calc(100%_-_20px),1240px)]",
        className,
      )}
      {...props}
    />
  );
}

export function Brand() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-2 font-mono text-[15px] font-black text-primary before:h-2.5 before:w-2.5 before:rounded-full before:bg-primary before:ring-4 before:ring-primary/10"
    >
      TTScore
    </Link>
  );
}

export function Topbar({ className, ...props }: React.ComponentProps<"nav">) {
  return (
    <nav
      className={cn(
        "flex items-center justify-between gap-4 border-b border-border/70 py-5",
        className,
      )}
      {...props}
    />
  );
}

export function Actions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2.5", className)}
      {...props}
    />
  );
}

export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "m-0 font-mono text-[11px] font-black uppercase tracking-normal text-primary",
        className,
      )}
      {...props}
    />
  );
}

export function PageTitle({ className, ...props }: React.ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "m-0 max-w-[760px] text-[clamp(30px,4.4vw,54px)] font-black leading-[0.98] tracking-normal text-foreground [word-break:keep-all]",
        className,
      )}
      {...props}
    />
  );
}

export function HeroTitle({ className, ...props }: React.ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "m-0 max-w-[720px] text-[clamp(42px,7vw,82px)] font-black leading-[0.94] tracking-normal text-foreground [word-break:keep-all] max-[620px]:text-[clamp(34px,12vw,52px)]",
        className,
      )}
      {...props}
    />
  );
}

export function RoomTitle({ className, ...props }: React.ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "m-0 max-w-[820px] text-[clamp(30px,4.8vw,64px)] font-black leading-[0.96] tracking-normal text-foreground [word-break:keep-all]",
        className,
      )}
      {...props}
    />
  );
}

export function Panel({
  className,
  ...props
}: React.ComponentProps<typeof Card>) {
  return (
    <Card
      className={cn(
        "border-border/80 bg-card shadow-[0_10px_28px_rgba(15,23,42,0.06)]",
        className,
      )}
      {...props}
    />
  );
}

export function PanelBody({
  className,
  ...props
}: React.ComponentProps<typeof CardContent>) {
  return (
    <CardContent
      className={cn("p-4 max-[620px]:p-3.5", className)}
      {...props}
    />
  );
}

export function SectionHeading({
  title,
  meta,
}: {
  title: string;
  meta?: React.ReactNode;
}) {
  return (
    <div className="mb-3.5 flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
      <h2 className="m-0 text-base font-black text-foreground">{title}</h2>
      {meta ? (
        <span className="font-mono text-[11px] font-black uppercase text-muted-foreground">
          {meta}
        </span>
      ) : null}
    </div>
  );
}

export function StatusBadge({
  className,
  ...props
}: React.ComponentProps<typeof Badge>) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-6 bg-card px-2.5 py-1 text-[11px] font-black",
        className,
      )}
      {...props}
    />
  );
}

export function Notice({
  className,
  ...props
}: React.ComponentProps<typeof Alert>) {
  return (
    <Alert
      className={cn("border-primary/25 bg-primary/8 font-extrabold", className)}
      {...props}
    />
  );
}

export function RoomHeader({
  className,
  ...props
}: React.ComponentProps<typeof Panel>) {
  return (
    <Panel
      className={cn(
        "grid items-end gap-6 border-l-4 border-l-primary bg-card p-5 grid-cols-[minmax(0,1fr)_auto] max-[860px]:grid-cols-1 max-[860px]:items-start max-[620px]:p-4",
        className,
      )}
      {...props}
    />
  );
}

export function FocusPanel({
  className,
  ...props
}: React.ComponentProps<typeof Panel>) {
  return (
    <Panel
      className={cn(
        "relative overflow-hidden border-l-4 border-l-primary bg-card",
        className,
      )}
      {...props}
    />
  );
}

export function SurfaceHeading({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("grid gap-1", className)} {...props} />;
}

export function Scoreboard() {
  return (
    <div
      className="grid min-h-52 items-stretch rounded-lg border border-border bg-card text-foreground shadow-[0_16px_36px_rgba(15,23,42,0.08)] grid-cols-[1fr_1px_1fr] max-[860px]:w-[min(100%,380px)] max-[620px]:min-h-20 max-[620px]:w-full max-[620px]:shadow-[0_8px_18px_rgba(15,23,42,0.05)]"
      aria-hidden="true"
    >
      <span className="grid place-items-center font-mono text-[clamp(60px,9vw,104px)] font-black leading-none text-primary max-[620px]:text-[40px]">
        11
      </span>
      <i className="bg-border" />
      <span className="grid place-items-center font-mono text-[clamp(60px,9vw,104px)] font-black leading-none text-foreground max-[620px]:text-[40px]">
        07
      </span>
    </div>
  );
}

export { CardHeader, CardTitle };
