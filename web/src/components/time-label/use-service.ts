import { usePreferences } from "@/lib/state/preferences";
import { absTime, formatTime, relTime } from "@/lib/time";

import type { TimeLabelProps } from "./types";

export function useService({ sec }: TimeLabelProps) {
  const format = usePreferences((s) => s.timeFormat);
  return {
    text: formatTime(sec, format),
    // the other way of saying it: the exact time behind "3 天前", how long ago behind a date
    title: format === "relative" ? absTime(sec) : relTime(sec),
    iso: new Date(sec * 1000).toISOString(),
  };
}
