import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import type { SegmentedProps } from "./types";

const ITEM =
  "h-7 gap-1.5 px-2.5 text-[12.5px] font-normal text-muted-foreground data-[state=on]:bg-muted data-[state=on]:font-medium data-[state=on]:text-foreground";

/** A few choices side by side, one on. Clicking the one on keeps it (a toggle group would clear it). */
export function Segmented({ label, value, options, onChange }: SegmentedProps) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={0}
      value={value}
      onValueChange={(v) => v && onChange(v)}
      aria-label={label}
    >
      {options.map(({ value: v, label: text, icon: Icon }) => (
        <ToggleGroupItem key={v} value={v} className={ITEM}>
          {Icon && <Icon className="size-3.5" />}
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
