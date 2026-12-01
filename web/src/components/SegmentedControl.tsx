import { Radio, RadioGroup } from "./ui/RadioGroup";
import { segmentedItem, segmentedTrack } from "./segmented";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "regular" | "small";
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "regular",
  className,
}: SegmentedControlProps<T>) {
  return (
    <RadioGroup<T>
      aria-label={label}
      className={segmentedTrack(size, className)}
      value={value}
      onChoose={(next) => {
        if (next !== value) onChange(next);
      }}
    >
      {options.map((option) => (
        <Radio key={option.value} value={option.value} className={segmentedItem(size)} data-label={option.label}>
          {option.label}
        </Radio>
      ))}
    </RadioGroup>
  );
}
