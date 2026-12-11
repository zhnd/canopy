import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import type { SegmentedProps } from "./types";

export type { SegmentedOption, SegmentedProps } from "./types";

/**
 * The chosen one is marked by `aria-checked`, not only `data-state`: a tooltip
 * around a choice sets `data-state` on it to its own open / closed state. The
 * same look is given for `data-state=on` too, overriding the base toggle's own
 * grey background for it (which comes later in the stylesheet).
 */
// written out in full: Tailwind only builds the classes it finds in the source
const CHOSEN = [
  "aria-checked:bg-surface-raised aria-checked:font-medium aria-checked:text-foreground",
  "aria-checked:shadow-[0_0_0_0.5px_var(--surface-raised-border),0_1px_2px_rgb(0_0_0/0.07)]",
  "data-[state=on]:bg-surface-raised data-[state=on]:font-medium data-[state=on]:text-foreground",
  "data-[state=on]:shadow-[0_0_0_0.5px_var(--surface-raised-border),0_1px_2px_rgb(0_0_0/0.07)]",
].join(" ");

const GROUP = { md: "h-7 rounded-lg", sm: "h-7 rounded-lg", icon: "h-6.5 rounded-md" } as const satisfies Record<
  string,
  string
>;
const ITEM = {
  md: "h-6 gap-1.5 rounded-md px-2.5 text-[13px]",
  sm: "h-6 gap-1.5 rounded-md px-2.5 text-[13px]",
  icon: "h-5.5 rounded px-1.5",
} as const;

/**
 * A few choices side by side, one on (every view switch and the settings'
 * choices). Clicking the one on keeps it: a toggle group alone would clear it.
 */
export function Segmented({ label, value, options, onChange, size = "md", iconOnly, className }: SegmentedProps) {
  const variant = iconOnly ? "icon" : size;
  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={value}
      onValueChange={(v) => v && onChange(v)}
      aria-label={label}
      className={cn("gap-0 bg-chrome-hover p-0.5", GROUP[variant], className)}
    >
      {options.map(({ value: v, label: text, icon: Icon, hint }) => {
        const item = (
          <ToggleGroupItem
            key={v}
            value={v}
            aria-label={iconOnly ? text : undefined}
            className={cn(
              "font-normal text-muted-foreground hover:bg-transparent hover:text-foreground",
              ITEM[variant],
              CHOSEN,
            )}
          >
            {Icon && <Icon className="size-3.5" />}
            {!iconOnly && text}
          </ToggleGroupItem>
        );
        return iconOnly ? (
          <Tooltip key={v}>
            <TooltipTrigger asChild>{item}</TooltipTrigger>
            <TooltipContent>{hint ?? text}</TooltipContent>
          </Tooltip>
        ) : (
          item
        );
      })}
    </ToggleGroup>
  );
}
