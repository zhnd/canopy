import { FONT_DEFAULTS, FONT_GROUPS, fontsDiffer } from "@/lib/fonts";
import { usePreferences } from "@/lib/state/preferences";

export function useService() {
  const changed = usePreferences((s) => fontsDiffer(s, FONT_DEFAULTS, FONT_GROUPS.ui));
  const resetFonts = usePreferences((s) => s.resetFonts);
  return { changed, reset: () => resetFonts("ui") };
}
