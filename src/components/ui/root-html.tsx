import type * as React from "react";

import { cn } from "@/lib/utils";

export function RootHtml({
  fontClassName,
  ...props
}: Omit<React.ComponentProps<"html">, "className"> & {
  fontClassName: string;
}) {
  return (
    <html
      className={cn(fontClassName, "h-full antialiased")}
      suppressHydrationWarning
      {...props}
    />
  );
}
