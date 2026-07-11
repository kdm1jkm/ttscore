"use client";

import type * as React from "react";
import { useEffect } from "react";

import { cn } from "@/lib/utils";

export function Dialog({
  children,
  closeLabel,
  onClose,
}: {
  children: React.ReactNode;
  closeLabel: string;
  onClose: () => void;
}) {
  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        aria-label={closeLabel}
        className="absolute inset-0 bg-overlay"
        onClick={onClose}
        type="button"
      />
      {children}
    </div>
  );
}

export function DialogPanel({
  className,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      aria-modal="true"
      className={cn(
        "relative z-10 grid w-full max-w-sm gap-4 rounded-xl border border-border bg-card p-4 text-foreground shadow-[var(--ui-shadow-modal)]",
        className,
      )}
      role="dialog"
      {...props}
    />
  );
}

export function DialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("grid gap-1", className)} {...props} />;
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2 className={cn("m-0 text-lg font-extrabold", className)} {...props} />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "m-0 text-sm font-semibold leading-6 text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function DialogActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("grid grid-cols-2 gap-2", className)} {...props} />;
}
