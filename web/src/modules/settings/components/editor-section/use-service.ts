import { EDITORS, type EditorId } from "@/lib/editor-links";
import { usePreferences } from "@/lib/state/preferences";

export function useService() {
  const wrap = usePreferences((s) => s.wrap);
  const blame = usePreferences((s) => s.blame);
  const tabSize = usePreferences((s) => s.tabSize);
  const editor = usePreferences((s) => s.editor);
  const set = usePreferences((s) => s.set);
  return {
    wrap,
    blame,
    tabSize: String(tabSize),
    editor,
    editors: [
      ...Object.entries(EDITORS).map(([value, e]) => ({ value, label: e.label })),
      { value: "none", label: "不显示" },
    ],
    setWrap: (v: boolean) => set("wrap", v),
    setBlame: (v: boolean) => set("blame", v),
    setTabSize: (v: string) => set("tabSize", Number(v)),
    setEditor: (v: string) => set("editor", v as EditorId),
  };
}
