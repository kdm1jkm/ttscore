import type * as React from "react";
import { Alert } from "@/components/ui/alert";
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

export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "m-0 font-mono text-xs font-extrabold uppercase tracking-normal text-primary",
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
        "m-0 max-w-[820px] text-[clamp(24px,3.2vw,40px)] font-extrabold leading-[1.08] tracking-normal text-foreground [word-break:keep-all]",
        className,
      )}
      {...props}
    />
  );
}

export function Panel({
  className,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "border-t border-border/80 bg-transparent text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function PanelBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div className={cn("py-4 max-[620px]:py-3.5", className)} {...props} />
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
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="m-0 text-[17px] font-extrabold text-foreground">
        {title}
      </h2>
      {meta ? (
        <span className="font-mono text-xs font-extrabold uppercase text-muted-foreground">
          {meta}
        </span>
      ) : null}
    </div>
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
        "border-t-0 border-b border-border/80 py-4 max-[620px]:py-3",
        className,
      )}
      {...props}
    />
  );
}

export function Scoreboard() {
  return (
    <div
      className="grid min-h-52 items-stretch border-y border-border text-foreground grid-cols-[1fr_1px_1fr] max-[860px]:w-[min(100%,380px)] max-[620px]:min-h-20 max-[620px]:w-full"
      aria-hidden="true"
    >
      <span className="grid place-items-center font-mono text-[clamp(48px,8vw,84px)] font-black leading-none text-primary max-[620px]:text-[34px]">
        11
      </span>
      <i className="bg-border" />
      <span className="grid place-items-center font-mono text-[clamp(48px,8vw,84px)] font-black leading-none text-foreground max-[620px]:text-[34px]">
        07
      </span>
    </div>
  );
}
