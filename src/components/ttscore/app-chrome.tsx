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
        "mx-auto w-[min(1180px,calc(100%_-_32px))] max-[620px]:w-[min(calc(100%_-_20px),1180px)]",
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
      className="inline-flex items-center gap-2 font-mono text-[15px] font-black text-table before:h-3 before:w-3 before:rounded-full before:bg-rubber before:shadow-[0_0_0_4px_rgba(199,57,46,0.12)]"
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
        "m-0 font-mono text-xs font-extrabold uppercase tracking-normal text-rubber",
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
        "m-0 max-w-[760px] text-[clamp(36px,5vw,64px)] font-black leading-[0.98] tracking-normal text-night [word-break:keep-all]",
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
        "m-0 max-w-[720px] text-[clamp(42px,7vw,82px)] font-black leading-[0.94] tracking-normal text-night [word-break:keep-all] max-[620px]:text-[clamp(34px,12vw,52px)]",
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
        "m-0 max-w-[760px] text-[clamp(34px,5vw,68px)] font-black leading-[0.96] tracking-normal text-night [word-break:keep-all]",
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
        "border-border/80 bg-card/95 shadow-[0_18px_40px_rgba(17,23,21,0.08)]",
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
    <div className="mb-3.5 flex items-center justify-between gap-3">
      <h2 className="m-0 font-semibold">{title}</h2>
      {meta ? (
        <span className="font-mono text-xs font-extrabold text-muted-foreground">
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
      className={cn("bg-card px-3 py-2 text-xs font-extrabold", className)}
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
      className={cn("border-score/45 bg-score/15 font-extrabold", className)}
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
        "grid items-end gap-6 border-t-4 border-t-table bg-[linear-gradient(90deg,rgba(11,118,83,0.16),transparent_50%),linear-gradient(180deg,rgba(255,253,245,0.96),rgba(255,253,245,0.88))] p-5 grid-cols-[minmax(0,1fr)_auto] max-[860px]:grid-cols-1 max-[860px]:items-start",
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
        "relative overflow-hidden border-t-4 border-t-rubber bg-surface-strong bg-[linear-gradient(135deg,rgba(11,118,83,0.2),transparent_52%)] after:absolute after:right-4 after:bottom-3 after:font-mono after:text-[54px] after:font-black after:leading-none after:text-table/15 after:content-['NEXT']",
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
      className="grid min-h-52 items-stretch rounded-lg border-[10px] border-night bg-[radial-gradient(circle_at_78%_24%,var(--chalk)_0_5px,transparent_6px),linear-gradient(90deg,rgba(255,255,255,0.13)_1px,transparent_1px),linear-gradient(180deg,var(--table),var(--table-dark))] bg-[length:auto,24px_24px,auto] text-[#fff7ef] shadow-[0_26px_70px_rgba(17,23,21,0.24)] grid-cols-[1fr_8px_1fr] max-[860px]:w-[min(100%,360px)]"
      aria-hidden="true"
    >
      <span className="grid place-items-center font-mono text-[clamp(62px,9vw,104px)] font-black leading-none">
        11
      </span>
      <i className="bg-[repeating-linear-gradient(0deg,rgba(248,251,242,0.82)_0_3px,rgba(248,251,242,0.2)_3px_8px),rgba(17,23,21,0.72)]" />
      <span className="grid place-items-center font-mono text-[clamp(62px,9vw,104px)] font-black leading-none">
        07
      </span>
    </div>
  );
}

export { CardHeader, CardTitle };
