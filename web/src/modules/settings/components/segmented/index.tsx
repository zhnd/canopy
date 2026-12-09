import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import type { SegmentedProps } from "./types";

const ITEM =
  "h-6 gap-1.5 rounded-md px-2.5 text-[12.5px] font-normal text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-surface-raised data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:shadow-[0_0_0_1px_var(--surface-raised-border),0_1px_2px_rgb(0_0_0/0.08)]";

/** A few choices side by side, one on. Clicking the one on keeps it (a toggle group would clear it). */
export function Segmented({ label, value, options, onChange }: SegmentedProps) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={value}
      onValueChange={(v) => v && onChange(v)}
      aria-label={label}
      className="h-7 gap-0 rounded-lg bg-chrome-active p-0.5"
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
