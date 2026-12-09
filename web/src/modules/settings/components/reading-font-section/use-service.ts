import { FONT_DEFAULTS, FONT_GROUPS, FONT_SIZE_LIMITS, fontsDiffer } from "@/lib/fonts";
import { usePreferences } from "@/lib/state/preferences";

import { READING_LINE_HEIGHTS } from "../../constants";

export function useService() {
  const size = usePreferences((s) => s.readingFontSize);
  const lineHeight = usePreferences((s) => s.readingLineHeight);
  const changed = usePreferences((s) => fontsDiffer(s, FONT_DEFAULTS, FONT_GROUPS.reading));
  const set = usePreferences((s) => s.set);
  const resetFonts = usePreferences((s) => s.resetFonts);
  const { min, max } = FONT_SIZE_LIMITS.readingFontSize;
  return {
    size,
    sizeMin: min,
    sizeMax: max,
    lineHeight: String(lineHeight),
    lineHeights: READING_LINE_HEIGHTS.map((v) => ({ value: String(v), label: String(v) })),
    changed,
    reset: () => resetFonts("reading"),
    setSize: (v: number) => set("readingFontSize", Math.min(max, Math.max(min, v))),
    setLineHeight: (v: string) => set("readingLineHeight", Number(v)),
  };
}
