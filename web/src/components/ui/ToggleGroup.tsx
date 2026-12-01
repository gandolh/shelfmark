import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import type { ComponentProps } from "react";

export interface ToggleGroupProps extends Omit<
  ComponentProps<typeof BaseToggleGroup>,
  "value" | "defaultValue" | "onValueChange" | "multiple"
> {
  value: string | null;
  onChoose: (value: string | null) => void;
}

export function ToggleGroup({ value, onChoose, ...props }: ToggleGroupProps) {
  return (
    <BaseToggleGroup
      {...props}
      value={value === null ? [] : [value]}
      onValueChange={(pressed) => onChoose(pressed[0] ?? null)}
    />
  );
}

export const Toggle = BaseToggle;
