import { codeOptions, useCodeThemeType } from "@/lib/highlight";
import { useCodeLineHeight } from "@/lib/state/preferences";

export function useService() {
  const lineHeight = useCodeLineHeight();
  const themeType = useCodeThemeType();
  // a document is read, not scanned sideways: long lines wrap, whatever the source view's ⌥Z setting
  const options = {
    ...codeOptions,
    themeType,
    itemMetrics: { lineHeight },
    disableFileHeader: true,
    disableLineNumbers: true,
    overflow: "wrap",
  } as const;
  return { options };
}
