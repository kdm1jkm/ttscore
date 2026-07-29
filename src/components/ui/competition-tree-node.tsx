import type * as React from "react";

import { cn } from "@/lib/utils";

const depthClasses = [
  "competition-node-depth-0",
  "competition-node-depth-1",
  "competition-node-depth-2",
  "competition-node-depth-3",
  "competition-node-depth-4",
  "competition-node-depth-5",
  "competition-node-depth-6",
] as const;

export function CompetitionTreeNode({
  depth,
  ...props
}: Omit<React.ComponentProps<"li">, "className"> & { depth: number }) {
  const depthIndex = Math.min(Math.max(depth - 1, 0), 6);
  return (
    <li
      className={cn("competition-node", depthClasses[depthIndex])}
      {...props}
    />
  );
}
