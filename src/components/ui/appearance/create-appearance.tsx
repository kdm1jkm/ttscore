import {
  type ComponentPropsWithoutRef,
  createElement,
  type ElementType,
} from "react";

import { cn } from "@/lib/utils";

type PartSelection<Part extends string> =
  | Part
  | false
  | null
  | undefined
  | ReadonlyArray<Part | false | null | undefined>;

type AppearanceProps<Component extends ElementType, Part extends string> = {
  as: Component;
  part: PartSelection<Part>;
} & Omit<ComponentPropsWithoutRef<Component>, "as" | "className" | "part">;

export function createAppearance<const Parts extends Record<string, string>>(
  parts: Parts,
) {
  type Part = keyof Parts & string;

  return function Appearance<Component extends ElementType>({
    as: Component,
    part,
    ...props
  }: AppearanceProps<Component, Part>) {
    const selectedParts = Array.isArray(part) ? part : [part];

    const componentProps = {
      ...props,
      className: cn(
        selectedParts.map((selectedPart) =>
          selectedPart ? parts[selectedPart] : undefined,
        ),
      ),
    } as ComponentPropsWithoutRef<Component>;

    return createElement(Component, componentProps);
  };
}
