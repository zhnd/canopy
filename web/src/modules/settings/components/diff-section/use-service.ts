import { DIFF_CONTEXTS, type DiffOptions } from "@/lib/diff-options";
import { type Preferences, usePreferences } from "@/lib/state/preferences";

export function useService() {
  const diffStyle = usePreferences((s) => s.diffStyle);
  const fileView = usePreferences((s) => s.fileView);
  const ignoreWhitespace = usePreferences((s) => s.diffIgnoreWhitespace);
  const context = usePreferences((s) => s.diffContext);
  const inline = usePreferences((s) => s.diffInline);
  const set = usePreferences((s) => s.set);
  return {
    diffStyle,
    fileView,
    ignoreWhitespace,
    context: String(context),
    contexts: DIFF_CONTEXTS.map((n) => ({ value: String(n), label: `${n} 行` })),
    inline,
    setDiffStyle: (v: string) => set("diffStyle", v as Preferences["diffStyle"]),
    setFileView: (v: string) => set("fileView", v as Preferences["fileView"]),
    setIgnoreWhitespace: (v: boolean) => set("diffIgnoreWhitespace", v),
    setContext: (v: string) => set("diffContext", Number(v)),
    setInline: (v: string) => set("diffInline", v as DiffOptions["diffInline"]),
  };
}
