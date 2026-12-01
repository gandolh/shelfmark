import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import type { ComponentProps } from "react";

export interface RadioGroupProps<Value extends string> extends Omit<
  ComponentProps<typeof BaseRadioGroup>,
  "value" | "defaultValue" | "onValueChange"
> {
  value: Value;
  onChoose: (value: Value) => void;
}

export function RadioGroup<Value extends string>({ value, onChoose, ...props }: RadioGroupProps<Value>) {
  return <BaseRadioGroup<Value> {...props} value={value} onValueChange={(next) => onChoose(next)} />;
}

export const Radio = BaseRadio.Root;
