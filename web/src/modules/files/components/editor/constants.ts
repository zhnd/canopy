import type { Mode } from "./types";

export const MODE_LABEL: Record<Mode, string> = { preview: "预览", source: "源码", diff: "改动" };

export const SEGMENT =
  "h-6 rounded-md px-2.5 text-[12px] text-muted-foreground hover:bg-transparent hover:text-foreground data-[state=on]:bg-surface-raised data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:shadow-[0_0_0_1px_var(--surface-raised-border),0_1px_2px_rgb(0_0_0/0.08)]";
