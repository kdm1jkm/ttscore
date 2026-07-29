import type * as React from "react";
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
      className={cn("bg-transparent text-foreground", className)}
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

export function Notice({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative grid w-full gap-0.5 rounded-lg border border-primary/25 bg-primary/8 px-2.5 py-2 text-left text-sm font-extrabold text-card-foreground",
        className,
      )}
      data-slot="alert"
      role="alert"
      {...props}
    />
  );
}

export function RoomHeader({
  className,
  compact = false,
  ...props
}: React.ComponentProps<typeof Panel> & { compact?: boolean }) {
  return (
    <Panel
      className={cn(
        "py-4 max-[620px]:py-3",
        compact && "pb-2 max-[620px]:pb-2",
        className,
      )}
      {...props}
    />
  );
}
