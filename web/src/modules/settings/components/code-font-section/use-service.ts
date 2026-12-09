import { codeLineHeightPx, FONT_DEFAULTS, FONT_GROUPS, FONT_SIZE_LIMITS, fontsDiffer } from "@/lib/fonts";
import { usePreferences } from "@/lib/state/preferences";

import { CODE_LINE_HEIGHTS } from "../../constants";

export function useService() {
  const size = usePreferences((s) => s.codeFontSize);
  const lineHeight = usePreferences((s) => s.codeLineHeight);
  const ligatures = usePreferences((s) => s.codeLigatures);
  const changed = usePreferences((s) => fontsDiffer(s, FONT_DEFAULTS, FONT_GROUPS.code));
  const set = usePreferences((s) => s.set);
  const resetFonts = usePreferences((s) => s.resetFonts);
  const { min, max } = FONT_SIZE_LIMITS.codeFontSize;
  const lineHeights = CODE_LINE_HEIGHTS.map((v) => ({
    value: String(v),
    label: v.toFixed(1),
    px: codeLineHeightPx({ codeFontSize: size, codeLineHeight: v }),
  }));
  return {
    size,
    sizeMin: min,
    sizeMax: max,
    lineHeight: String(lineHeight),
    lineHeights,
    ligatures,
    changed,
    reset: () => resetFonts("code"),
    setSize: (v: number) => set("codeFontSize", Math.min(max, Math.max(min, v))),
    setLineHeight: (v: string) => set("codeLineHeight", Number(v)),
    setLigatures: (v: boolean) => set("codeLigatures", v),
  };
}
