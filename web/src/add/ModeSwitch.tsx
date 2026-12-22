import { cn } from "../lib/cn";
import { segmentedItem, segmentedTrack } from "../components/segmented";
import { Tab, TabsList } from "../components/ui/Tabs";
import type { Mode } from "./types";

export const MODES: readonly { value: Mode; label: string }[] = [
  { value: "scan", label: "Scan" },
  { value: "isbn", label: "Type ISBN" },
  { value: "manual", label: "By hand" },
];

export interface ModeSwitchProps {
  overCamera?: boolean;
  disabled?: boolean;
}

export function ModeSwitch({ overCamera, disabled }: ModeSwitchProps) {
  return (
    <TabsList aria-label="How to add the book" className={cn(segmentedTrack(), overCamera && "bg-ground/92")}>
      {MODES.map((mode) => (
        <Tab
          key={mode.value}
          value={mode.value}
          disabled={disabled}
          className={cn(segmentedItem(), overCamera && "hover:bg-surface/60")}
          data-label={mode.label}
        >
          {mode.label}
        </Tab>
      ))}
    </TabsList>
  );
}
