import { useTheme } from "next-themes";

import { usePreferences } from "@/lib/state/preferences";
import { THEMES, type ThemeSetting } from "@/lib/theme";
import { formatTime, type TimeFormat } from "@/lib/time";

import { TIME_OPTIONS } from "../../constants";

export function useService() {
  const { theme, setTheme } = useTheme();
  const timeFormat = usePreferences((s) => s.timeFormat);
  const set = usePreferences((s) => s.set);
  // an example per format, three days back
  const sample = Math.floor(Date.now() / 1000) - 3 * 86400 - 3600;
  return {
    theme: THEMES.includes(theme as ThemeSetting) ? (theme as ThemeSetting) : "system",
    onTheme: (v: string) => setTheme(v),
    timeFormat,
    timeOptions: TIME_OPTIONS,
    timeExample: formatTime(sample, timeFormat),
    onTimeFormat: (v: string) => set("timeFormat", v as TimeFormat),
  };
}
